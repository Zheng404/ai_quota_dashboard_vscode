import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
	extractDomain,
	buildTimeRangeQuery,
	daysToRange,
	sanitizeTimestamp,
	parseLimits,
	parseSubscription,
	parseResetCards,
	parseCreditsPackBalance,
	parseCreditsPackOrders,
	parseSubscriptionInfo,
	parseModelUsage,
	glmDetailProvider,
	glmProvider,
} from './provider';
import { getJson } from '../../core/fetch';
import { settingsStore } from '../../test/mocks/vscode';
import { GlmServiceData, ModelUsageData, ToolUsageData } from './types';

// mock HTTP 客户端，验证四个独立请求的编排（不发真实请求）
vi.mock('../../core/fetch', () => ({
	getJson: vi.fn(),
}));

describe('sanitizeTimestamp', () => {
	it('converts seconds to milliseconds', () => {
		expect(sanitizeTimestamp(1789701300)).toBe(1789701300000);
	});

	it('keeps milliseconds as-is', () => {
		expect(sanitizeTimestamp(1789701300000)).toBe(1789701300000);
	});

	it('returns undefined for invalid values', () => {
		expect(sanitizeTimestamp(0)).toBeUndefined();
		expect(sanitizeTimestamp(-1)).toBeUndefined();
		expect(sanitizeTimestamp(NaN)).toBeUndefined();
		expect(sanitizeTimestamp(null)).toBeUndefined();
		expect(sanitizeTimestamp(undefined)).toBeUndefined();
	});
});

describe('extractDomain', () => {
	it('extracts domain from full URL with path', () => {
		expect(extractDomain('https://open.bigmodel.cn/api/anthropic'))
			.toBe('https://open.bigmodel.cn');
	});

	it('extracts domain from URL with port', () => {
		expect(extractDomain('https://example.com:8080/path'))
			.toBe('https://example.com:8080');
	});

	it('handles URL without path', () => {
		expect(extractDomain('https://api.example.com'))
			.toBe('https://api.example.com');
	});
});

describe('daysToRange', () => {
	it('returns day for 1 day', () => {
		expect(daysToRange(1)).toBe('day');
	});

	it('returns week for 7 days', () => {
		expect(daysToRange(7)).toBe('week');
	});

	it('returns month for 30 days', () => {
		expect(daysToRange(30)).toBe('month');
	});

	it('returns day for 0 days', () => {
		expect(daysToRange(0)).toBe('day');
	});
});

describe('buildTimeRangeQuery', () => {
	it('returns query string with start and end time', () => {
		const qs = buildTimeRangeQuery(1);
		expect(qs).toMatch(/^\?startTime=/);
		expect(qs).toContain('&endTime=');
	});

	it('returns different query for different days', () => {
		const qs1 = buildTimeRangeQuery(1);
		const qs7 = buildTimeRangeQuery(7);
		expect(qs1).not.toBe(qs7);
	});

	it('builds day boundaries in fixed Asia/Shanghai timezone', () => {
		// 2026-12-22 16:00:00Z = 2026-12-23 00:00:00 +08:00
		const now = Date.UTC(2026, 11, 22, 16, 0, 0);
		const qs = buildTimeRangeQuery(1, now);
		expect(qs).toContain(`startTime=${encodeURIComponent('2026-12-23 00:00:00')}`);
		expect(qs).toContain(`endTime=${encodeURIComponent('2026-12-23 23:59:59')}`);
	});

	it('builds week boundaries in fixed Asia/Shanghai timezone', () => {
		const now = Date.UTC(2026, 11, 22, 16, 0, 0);
		const qs = buildTimeRangeQuery(7, now);
		expect(qs).toContain(`startTime=${encodeURIComponent('2026-12-17 00:00:00')}`);
		expect(qs).toContain(`endTime=${encodeURIComponent('2026-12-23 23:59:59')}`);
	});
});

describe('parseLimits', () => {
	it('maps 5-hour, weekly and MCP limits with their counters and reset timestamps', () => {
		const result = parseLimits({
			level: 'pro',
			limits: [
				{
					type: 'TOKENS_LIMIT', unit: 3, number: 5, percentage: 40,
					nextResetTime: 1789701300,
				},
				{
					type: 'TOKENS_LIMIT', unit: 6, number: 1, percentage: 60,
					nextResetTime: 1789701400000,
				},
				{
					type: 'TIME_LIMIT', unit: 5, number: 1, percentage: 25,
					nextResetTime: 1789701500000, currentValue: 30, usage: 120,
				},
			],
		});

		expect(result).toStrictEqual({
			level: 'pro',
			slots: [
				{
					label: '每5小时额度', percent: 40, used: undefined, limit: undefined, unit: 'tokens',
					resetsAt: 1789701300000,
				},
				{
					label: '每周额度', percent: 60, used: undefined, limit: undefined, unit: 'tokens',
					resetsAt: 1789701400000,
				},
				{
					label: 'MCP 每月额度', percent: 25, used: 30, limit: 120, unit: 'calls',
					resetsAt: 1789701500000,
				},
			],
		});
	});

	it('clamps finite percentages and skips non-finite values without counters', () => {
		const result = parseLimits({
			limits: [
				{ type: 'TOKENS_LIMIT', unit: 3, number: 5, percentage: 150, nextResetTime: 1789701300000 },
				{ type: 'TOKENS_LIMIT', unit: 6, number: 1, percentage: -5, nextResetTime: 1789701300000 },
				{ type: 'TOKENS_LIMIT', unit: 3, number: 1, percentage: NaN, nextResetTime: 1789701300000 },
				{ type: 'TOKENS_LIMIT', unit: 3, number: 2, percentage: Infinity, nextResetTime: 1789701300000 },
			],
		});

		expect(result.slots.map(slot => slot.percent)).toStrictEqual([100, 0]);
	});
	it('parses current credit limits with absolute counters and planName fallback', () => {
		const result = parseLimits({
			planName: 'GLM Coding Pro',
			limits: [
				{
					type: 'CREDIT_LIMIT', unit: 3, number: 5, percentage: 42,
					currentValue: 5040, usage: 12000, remaining: 6960,
					nextResetTime: 1758000000000,
				},
				{
					type: 'CREDIT_LIMIT', unit: 6, number: 1, percentage: 13,
					currentValue: 7800, usage: 60000, remaining: 52200,
					nextResetTime: 1758400000000,
				},
				{
					type: 'TIME_LIMIT', unit: 5, number: 1, percentage: 5,
					currentValue: 25, usage: 500, remaining: 475,
					nextResetTime: 1758600000000,
				},
			],
		});

		expect(result).toStrictEqual({
			level: 'GLM Coding Pro',
			slots: [
				{
					label: '每5小时积分', percent: 42, used: 5040, limit: 12000, unit: 'credits',
					resetsAt: 1758000000000,
				},
				{
					label: '每周积分', percent: 13, used: 7800, limit: 60000, unit: 'credits',
					resetsAt: 1758400000000,
				},
				{
					label: 'MCP 每月额度', percent: 5, used: 25, limit: 500, unit: 'calls',
					resetsAt: 1758600000000,
				},
			],
		});
	});

	it('keeps level authoritative and only falls back to alternate plan fields', () => {
		expect(parseLimits({ level: 'pro', planName: 'GLM Coding Pro', limits: [] }).level).toBe('pro');
		expect(parseLimits({ plan: 'GLM Coding Max', limits: [] }).level).toBe('GLM Coding Max');
		expect(parseLimits({ plan_type: 'lite', limits: [] }).level).toBe('lite');
		expect(parseLimits({ packageName: 'GLM Coding Lite', limits: [] }).level).toBe('GLM Coding Lite');
	});

	it('computes missing percentage from counters and clamps overflow', () => {
		const result = parseLimits({
			limits: [
				{
					type: 'CREDIT_LIMIT', unit: 3, number: 5,
					currentValue: 1, usage: 4, nextResetTime: 1758000000000,
				},
				{
					type: 'CREDIT_LIMIT', unit: 6, number: 1, percentage: 120,
					currentValue: 700, usage: 600, nextResetTime: 1758400000000,
				},
			],
		});

		expect(result.slots.map(slot => slot.percent)).toStrictEqual([25, 100]);
		expect(result.slots[0]).toMatchObject({ used: 1, limit: 4 });
		expect(result.slots[1]).toMatchObject({ used: 700, limit: 600 });
	});

	it('skips slots whose percentage cannot be determined instead of fabricating zero', () => {
		const missing = { type: 'CREDIT_LIMIT', unit: 3, number: 5, nextResetTime: 1758000000000 };
		const result = parseLimits({
			limits: [missing, { type: 'TOKENS_LIMIT', unit: 3, number: 5, percentage: 12, nextResetTime: 1758000000000 }],
		});

		expect(result.slots).toHaveLength(1);
		expect(result.slots[0]).toMatchObject({ label: '每5小时额度', percent: 12 });
		expect(parseLimits({ limits: [missing] }).slots).toStrictEqual([]);
	});

	it('skips unknown limit types without discarding recognized credit windows', () => {
		const result = parseLimits({
			limits: [
				{
					type: 'UNKNOWN_LIMIT', unit: 3, number: 5, percentage: 99,
					nextResetTime: 1758000000000,
				},
				{
					type: 'CREDIT_LIMIT', unit: 3, number: 5, percentage: 10,
					nextResetTime: 1758100000000,
				},
			],
		});

		expect(result.slots).toHaveLength(1);
		expect(result.slots[0]).toMatchObject({ label: '每5小时积分', percent: 10 });
	});

	it('keeps unknown credit window units visible with a generic label', () => {
		const result = parseLimits({
			limits: [
				{
					type: 'CREDIT_LIMIT', unit: 4, number: 2, percentage: 5,
					currentValue: 1, usage: 20, nextResetTime: 1758000000000,
				},
			],
		});

		expect(result.slots[0]).toMatchObject({ label: '积分额度', percent: 5, used: 1, limit: 20 });
	});
});

describe('parseSubscription', () => {
	it('ignores subscriptions outside the current period', () => {
		const nextRenewTime = parseSubscription({
			code: 200,
			msg: 'ok',
			success: true,
			data: [
				{
					id: 'expired', productName: 'GLM Coding Plan', status: 'ACTIVE',
					inCurrentPeriod: false, nextRenewTime: '2026-11-01T00:00:00.000Z',
				},
				{
					id: 'current', productName: 'GLM Coding Plan', status: 'ACTIVE',
					inCurrentPeriod: true, nextRenewTime: '2026-12-01T00:00:00.000Z',
				},
			],
		});

		expect(nextRenewTime).toBe('2026-12-01T00:00:00.000Z');
	});

	it('returns undefined for malformed non-array subscription data', () => {
		expect(parseSubscription({
			code: 200,
			msg: 'ok',
			success: true,
			data: {} as unknown as [],
		})).toBeUndefined();
	});
});

describe('parseSubscriptionInfo', () => {
	it('keeps productName and status for the current subscription', () => {
		expect(parseSubscriptionInfo({
			code: 200,
			msg: 'ok',
			success: true,
			data: [
				{ id: 'old', productName: 'GLM Coding Lite', status: 'EXPIRED', inCurrentPeriod: false, nextRenewTime: '2026-01-01T00:00:00.000Z' },
				{ id: 'cur', productName: 'GLM Coding Pro', status: 'VALID', inCurrentPeriod: true, nextRenewTime: '2026-12-01T00:00:00.000Z' },
			],
		})).toStrictEqual({
			productName: 'GLM Coding Pro',
			status: 'VALID',
			nextRenewTime: '2026-12-01T00:00:00.000Z',
		});
	});
});

describe('parseCreditsPackOrders', () => {
	it('maps active pack orders without requiring optional fields', () => {
		expect(parseCreditsPackOrders({
			code: 200,
			msg: 'ok',
			success: true,
			data: [
				{
					orderId: 'order-1',
					productName: '30k credits pack',
					totalQuota: 30000,
					usedQuota: 21600,
					effectiveTime: '2026-09-02 10:12:00',
					expireTime: '2026-11-02 10:12:00',
					inUse: true,
					refundable: false,
				},
			],
		})).toStrictEqual([
			{
				orderId: 'order-1',
				productName: '30k credits pack',
				totalQuota: 30000,
				usedQuota: 21600,
				effectiveTime: '2026-09-02 10:12:00',
				expireTime: '2026-11-02 10:12:00',
				inUse: true,
				refundable: false,
			},
		]);
	});
});

describe('parseResetCards', () => {
	it('counts available reset cards and keeps nearest expiry strings', () => {
		expect(parseResetCards({
			code: 200,
			msg: 'ok',
			success: true,
			data: {
				lastFiveHourResetTime: '2026-09-11 06:02:16',
				fiveHourResets: [
					{ expireTime: '2026-10-18 23:59:59', available: false },
					{ expireTime: '2026-11-07 23:59:59', available: true },
					{ expireTime: '2026-11-08 23:59:59', available: true },
				],
				weekResets: [
					{ expireTime: '2026-11-07 23:59:59', available: true },
				],
			},
		})).toStrictEqual({
			fiveHourAvailable: 2,
			weekAvailable: 1,
			fiveHourCards: [
				{ expireTime: '2026-11-07 23:59:59' },
				{ expireTime: '2026-11-08 23:59:59' },
			],
			weekCards: [
				{ expireTime: '2026-11-07 23:59:59' },
			],
			fiveHourNearestExpiry: '2026-11-07 23:59:59',
			weekNearestExpiry: '2026-11-07 23:59:59',
			lastFiveHourResetTime: '2026-09-11 06:02:16',
			lastWeekResetTime: undefined,
		});
	});

	it('returns undefined for unavailable reset-card endpoint responses', () => {
		expect(parseResetCards({ code: 500, msg: 'x', success: false, data: {} })).toBeUndefined();
		expect(parseResetCards({ code: 200, msg: 'ok', success: true })).toBeUndefined();
	});
});

describe('parseCreditsPackBalance', () => {
	it('reads remaining pack balance and nearest expiry', () => {
		expect(parseCreditsPackBalance({
			code: 200,
			msg: 'ok',
			success: true,
			data: {
				remainingPercent: 14,
				totalBalance: 8400,
				totalMagnitude: 60000,
				packageCount: 1,
				unusedPackCount: 1,
				nearestExpireTime: 1759900000000,
			},
		})).toStrictEqual({
			remaining: 8400,
			total: 60000,
			packs: 1,
			unusedPacks: 1,
			nearestExpireTime: 1759900000000,
		});
	});

	it('treats zero packs as a valid empty balance', () => {
		expect(parseCreditsPackBalance({
			code: 200,
			msg: 'ok',
			success: true,
			data: { totalBalance: 0, packageCount: 0, unusedPackCount: 0 },
		})).toStrictEqual({ remaining: 0, total: undefined, packs: 0, unusedPacks: 0, nearestExpireTime: undefined });
	});
});

describe('parseModelUsage', () => {
	it('skips invalid timestamps and normalizes null counters to undefined', () => {
		const firstTime = '2026-11-16T00:00:00.000Z';
		const lastTime = '2026-11-16T02:00:00.000Z';
		const result = parseModelUsage({
			x_time: [firstTime, 'not-a-date', lastTime],
			modelCallCount: [1, 2, null],
			tokensUsage: [100, 200, null],
			totalUsage: {
				totalModelCallCount: 1,
				totalTokensUsage: 100,
				modelSummaryList: [],
			},
			modelDataList: [],
			granularity: 'hour',
		});

		expect(result).toStrictEqual({
			totalTokens: 100,
			totalCalls: 1,
			modelSummary: [],
			history: [
				{ at: Date.parse(firstTime), tokens: 100, calls: 1 },
				{ at: Date.parse(lastTime), tokens: undefined, calls: undefined },
			],
			modelSeries: [],
			xTime: [firstTime, 'not-a-date', lastTime],
		});
	});

	it('parses GLM yyyy-MM-dd HH:mm:ss labels as Asia/Shanghai time', () => {
		const label = '2026-12-23 00:00:00';
		const result = parseModelUsage({
			x_time: [label],
			modelCallCount: [3],
			tokensUsage: [7],
			totalUsage: { totalModelCallCount: 3, totalTokensUsage: 7, modelSummaryList: [] },
			modelDataList: [],
			granularity: 'hour',
		});

		expect(result.history[0].at).toBe(Date.UTC(2026, 11, 23, 0, 0, 0) - 8 * 60 * 60 * 1000);
	});
});

describe('glmProvider.fetch', () => {
	beforeEach(() => {
		vi.resetAllMocks();
		delete settingsStore['glmOrganizationId'];
		delete settingsStore['glmProjectId'];
	});

	it('trims surrounding whitespace from the API key before every authorized request', async () => {
		vi.mocked(getJson).mockImplementation(url => {
			if (url.includes('/quota/limit')) {
				return Promise.resolve({
					code: 200,
					msg: 'ok',
					success: true,
					data: { limits: [{ type: 'CREDIT_LIMIT', unit: 3, number: 5, percentage: 0, currentValue: 0, usage: 12000, nextResetTime: 1758000000000 }], level: 'pro' },
				});
			}
			if (url.includes('/credit-usage/usage-detail')) {
				return Promise.resolve({
					code: 200,
					msg: 'ok',
					success: true,
					data: { x_time: [], creditsUsage: [], totalUsage: { totalCreditsUsage: 0 }, summary: { totalCredits: 0 } },
				});
			}
			return Promise.reject(new Error('unavailable'));
		});

		await glmProvider.fetch(' \n\tglm-secret-key \r\n', undefined);

		const calls = vi.mocked(getJson).mock.calls;
		expect(calls).toHaveLength(4);
		for (const call of calls) {
			expect(call[1]).toStrictEqual({ 'Authorization': 'Bearer glm-secret-key' });
		}
	});

	it.each([401, 403])('returns a friendly credential error for quota HTTP %i without logging secrets', async (statusCode) => {
		const logger = { log: vi.fn() };
		const responseBody = 'quota-secret-response';
		vi.mocked(getJson).mockImplementation(url => {
			if (url.includes('/quota/limit')) {
				return Promise.reject(Object.assign(new Error(`HTTP ${statusCode}`), { statusCode, responseBody }));
			}
			return Promise.reject(new Error('unavailable'));
		});

		await expect(glmProvider.fetch('glm-secret-key', undefined, logger))
			.rejects.toThrow('GLM 配额查询失败，请检查 API Key 是否有效');
		const messages = logger.log.mock.calls.map(call => call[0]).join('\n');
		expect(messages).not.toContain(responseBody);
		expect(messages).not.toContain('glm-secret-key');
	});

	it('preserves the API business error when quotaRaw.code is not 200', async () => {
		vi.mocked(getJson).mockResolvedValue({ code: 503, msg: 'GLM 配额业务错误', success: false });

		await expect(glmProvider.fetch('glm-secret-key', undefined))
			.rejects.toThrow('GLM 配额业务错误');
	});

	it('preserves generic business 500 errors instead of misclassifying them as no plan', async () => {
		vi.mocked(getJson).mockResolvedValue({ code: 500, msg: 'GLM 服务端暂时不可用', success: false });

		await expect(glmProvider.fetch('glm-secret-key', undefined))
			.rejects.toThrow('GLM 服务端暂时不可用');
	});

	it('rejects a quota response when every recognized slot lacks usable metrics', async () => {
		vi.mocked(getJson).mockResolvedValue({
			code: 200,
			msg: 'ok',
			success: true,
			data: { limits: [{ type: 'CREDIT_LIMIT', unit: 3, number: 5 }] },
		});

		await expect(glmProvider.fetch('glm-secret-key', undefined))
			.rejects.toThrow('未返回可解析的使用率或用量数据');
	});

	it('returns an actionable emptyReason for no Coding Plan instead of a hard error', async () => {
		vi.mocked(getJson).mockImplementation(url => {
			if (url.includes('/quota/limit')) {
				return Promise.resolve({ code: 500, msg: '当前用户不存在coding plan', success: false });
			}
			return Promise.reject(new Error('unavailable'));
		});

		const result = await glmProvider.fetch('glm-secret-key', undefined) as GlmServiceData;
		expect(result.slots).toStrictEqual([]);
		expect(result.emptyReason).toContain('请确认使用的是个人/团队编程套餐 Key');
	});

	it('normalizes monitor rate-limit envelopes to a friendly retry message', async () => {
		vi.mocked(getJson).mockImplementation(url => {
			if (url.includes('/quota/limit')) {
				return Promise.resolve({ code: 1303, msg: '频率过高', success: false });
			}
			return Promise.reject(new Error('unavailable'));
		});

		await expect(glmProvider.fetch('rate-limit-key', undefined))
			.rejects.toThrow('GLM 请求频率过高，请稍后重试');
	});

	it('attaches optional BigModel organization/project headers only when both are configured', async () => {
		settingsStore['glmOrganizationId'] = 'org-1';
		settingsStore['glmProjectId'] = 'proj-1';
		vi.mocked(getJson).mockImplementation(url => {
			if (url.includes('/quota/limit')) {
				return Promise.resolve({
					code: 200,
					msg: 'ok',
					success: true,
					data: { limits: [{ type: 'CREDIT_LIMIT', unit: 3, number: 5, percentage: 1, currentValue: 120, usage: 12000, nextResetTime: 1758000000000 }], level: 'pro' },
				});
			}
			if (url.includes('/credit-usage/usage-detail')) {
				return Promise.resolve({ code: 200, msg: 'ok', success: true, data: { x_time: [], creditsUsage: [], totalUsage: { totalCreditsUsage: 0 }, summary: { totalCredits: 0 } } });
			}
			return Promise.reject(new Error('unavailable'));
		});

		await glmProvider.fetch('org-key', undefined);
		const firstHeaders = vi.mocked(getJson).mock.calls[0][1];
		expect(firstHeaders).toStrictEqual({
			'Authorization': 'Bearer org-key',
			'Bigmodel-Organization': 'org-1',
			'Bigmodel-Project': 'proj-1',
		});
	});

	it('skips credit-usage probing for legacy token plans', async () => {
		vi.mocked(getJson).mockImplementation(url => {
			if (url.includes('/quota/limit')) {
				return Promise.resolve({
					code: 200,
					msg: 'ok',
					success: true,
					data: { limits: [{ type: 'TOKENS_LIMIT', unit: 3, number: 5, percentage: 1, nextResetTime: 1758000000000 }], level: 'pro' },
				});
			}
			if (url.includes('/credit-usage/usage-detail')) {
				return Promise.reject(new Error('credit usage should not be requested'));
			}
			if (url.includes('/model-usage')) {
				return Promise.resolve({ code: 200, msg: 'ok', success: true, data: { x_time: [], modelCallCount: [], tokensUsage: [], totalUsage: { totalModelCallCount: 0, totalTokensUsage: 0, modelSummaryList: [] }, modelDataList: [], granularity: 'hour' } });
			}
			if (url.includes('/tool-usage')) {
				return Promise.resolve({ code: 200, msg: 'ok', success: true, data: { x_time: [], networkSearchCount: [], webReadMcpCount: [], zreadMcpCount: [], totalUsage: { totalNetworkSearchCount: 0, totalWebReadMcpCount: 0, totalZreadMcpCount: 0, totalSearchMcpCount: 0, toolDetails: [], toolSummaryList: [] }, toolDataList: [], granularity: 'hour' } });
			}
			return Promise.reject(new Error('unavailable'));
		});

		const result = await glmProvider.fetch('legacy-token-key', undefined) as GlmServiceData;
		const pathnames = vi.mocked(getJson).mock.calls.map(call => new URL(call[0]).pathname);
		expect(pathnames).not.toContain('/api/monitor/credit-usage/usage-detail');
		expect(result.modelUsage?.unit).toBeUndefined();
		expect(result.peakHintEligible).toBe(false);
	});

	it('enables the peak hint only for CN credit plans', async () => {
		vi.mocked(getJson).mockImplementation(url => {
			if (url.includes('/quota/limit')) {
				return Promise.resolve({
					code: 200,
					msg: 'ok',
					success: true,
					data: { limits: [{ type: 'CREDIT_LIMIT', unit: 3, number: 5, percentage: 10 }] },
				});
			}
			return Promise.reject(new Error('optional endpoint unavailable'));
		});

		const cn = await glmProvider.fetch('shared-peak-key', 'https://open.bigmodel.cn') as GlmServiceData;
		const global = await glmProvider.fetch('shared-peak-key', 'https://api.z.ai') as GlmServiceData;
		expect(cn.peakHintEligible).toBe(true);
		expect(global.peakHintEligible).toBe(false);
	});

	it('retries quota with type=1 when the default personal path returns no limits', async () => {
		vi.mocked(getJson).mockImplementation(url => {
			if (url.includes('/quota/limit?type=1')) {
				return Promise.resolve({
					code: 200,
					msg: 'ok',
					success: true,
					data: { limits: [{ type: 'CREDIT_LIMIT', unit: 3, number: 5, percentage: 10, currentValue: 1200, usage: 12000, nextResetTime: 1758000000000 }], level: 'pro' },
				});
			}
			if (url.includes('/quota/limit')) {
				return Promise.resolve({ code: 500, msg: '当前用户不存在coding plan', success: false });
			}
			if (url.includes('/credit-usage/usage-detail')) {
				return Promise.resolve({ code: 200, msg: 'ok', success: true, data: { x_time: [], creditsUsage: [], totalUsage: { totalCreditsUsage: 0 }, summary: { totalCredits: 0 } } });
			}
			return Promise.reject(new Error('unavailable'));
		});

		const result = await glmProvider.fetch('glm-secret-key', undefined) as GlmServiceData;
		expect(result.level).toBe('pro');
		expect(result.slots[0]).toMatchObject({ label: '每5小时积分', percent: 10, used: 1200, limit: 12000, unit: 'credits' });
	});

	it('fetches quota first, then optional subscription and extras batch while details stay lazy', async () => {
		vi.mocked(getJson).mockImplementation(url => {
			if (url.includes('/quota/limit')) {
				return Promise.resolve({
					code: 200,
					msg: 'ok',
					success: true,
					data: { limits: [{ type: 'CREDIT_LIMIT', unit: 3, number: 5, percentage: 42, currentValue: 5040, usage: 12000, nextResetTime: 1758000000000 }], level: 'pro' },
				});
			}
			if (url.includes('/subscription/list')) {
				return Promise.resolve({
					code: 200,
					msg: 'ok',
					success: true,
					data: [{ id: 'cur', productName: 'GLM Coding Pro', status: 'VALID', inCurrentPeriod: true, nextRenewTime: '2026-12-01T00:00:00.000Z' }],
				});
			}
			if (url.includes('/credit-usage/usage-detail')) {
				return Promise.resolve({
					code: 200,
					msg: 'ok',
					success: true,
					data: {
						x_time: ['2026-12-23 00:00:00'],
						creditsUsage: [100],
						mcpCallCount: [2],
						totalUsage: { totalCreditsUsage: 100, totalModelCallCount: 2, cacheHitRate: 66.6 },
						summary: { totalCredits: 100, avgCredits: 50 },
					},
				});
			}
			if (url.includes('/customer-package-reset')) {
				return Promise.resolve({
					code: 200,
					msg: 'ok',
					success: true,
					data: { fiveHourResets: [{ expireTime: '2026-11-07 23:59:59', available: true }], weekResets: [] },
				});
			}
			if (url.includes('/boosterPack/usage/remaining')) {
				return Promise.resolve({
					code: 200,
					msg: 'ok',
					success: true,
					data: { totalBalance: 8400, totalMagnitude: 60000, packageCount: 1, unusedPackCount: 1, nearestExpireTime: 1759900000000 },
				});
			}
			if (url.includes('/boosterPack/orders')) {
				return Promise.resolve({
					code: 200,
					msg: 'ok',
					success: true,
					data: [{ orderId: 'order-1', productName: '30k credits pack', totalQuota: 30000, usedQuota: 21600, expireTime: '2026-11-02 10:12:00', inUse: true }],
				});
			}
			return Promise.reject(new Error('unavailable'));
		});

		const logger = { log: vi.fn() };
		const result = await glmProvider.fetch('test-key', undefined, logger) as GlmServiceData;

		const calls = vi.mocked(getJson).mock.calls;
		expect(calls.map(call => new URL(call[0]).pathname)).toStrictEqual([
			'/api/monitor/usage/quota/limit',
			'/api/biz/subscription/list',
			'/api/biz/customer-package-reset/list',
			'/api/biz/boosterPack/usage/remaining',
			'/api/biz/boosterPack/orders',
		]);
		expect(calls.every(call => call[3] === undefined && call[4] === logger)).toBe(true);
		expect(result.level).toBe('pro');
		expect(result.subscription).toStrictEqual({ productName: 'GLM Coding Pro', status: 'VALID', nextRenewTime: '2026-12-01T00:00:00.000Z' });
		expect(result.modelUsage).toBeUndefined();
		expect(result.toolUsage).toBeUndefined();
		expect(result.modelUsageByRange).toStrictEqual({});
		expect(result.toolUsageByRange).toStrictEqual({});
		expect(result.nextRenewTime).toBe('2026-12-01T00:00:00.000Z');
		expect(result.extras).toMatchObject({
			resetCards: { fiveHourAvailable: 1, weekAvailable: 0, fiveHourNearestExpiry: '2026-11-07 23:59:59' },
			creditsPacks: {
				remaining: 8400,
				total: 60000,
				packs: 1,
				unusedPacks: 1,
				nearestExpireTime: 1759900000000,
				orders: [{ orderId: 'order-1', productName: '30k credits pack', totalQuota: 30000, usedQuota: 21600, expireTime: '2026-11-02 10:12:00', inUse: true, refundable: false }],
			},
		});
	});

	it('logs safe messages when optional GLM requests degrade', async () => {
		const logger = { log: vi.fn() };
		vi.mocked(getJson).mockImplementation(url => {
			if (url.includes('/quota/limit')) {
				return Promise.resolve({ code: 200, msg: 'ok', success: true, data: { limits: [], level: 'pro' } });
			}
			if (url.includes('/subscription/list')) {
				return Promise.reject(Object.assign(new Error('subscription unavailable'), {
					responseBody: 'subscriber-personal-profile',
				}));
			}
			if (url.includes('/model-usage')) {
				return Promise.reject(Object.assign(new Error('model unavailable'), { responseBody: 'model-secret' }));
			}
			if (url.includes('/customer-package-reset')) {
				return Promise.reject(Object.assign(new Error('reset cards unavailable'), { responseBody: 'reset-secret' }));
			}
			if (url.includes('/boosterPack')) {
				return Promise.reject(Object.assign(new Error('credits packs unavailable'), { responseBody: 'pack-secret' }));
			}
			return Promise.reject(Object.assign(new Error('tool unavailable'), { responseBody: 'tool-secret' }));
		});

		const result = await glmProvider.fetch('glm-secret-key', undefined, logger) as GlmServiceData;

		expect(result.level).toBe('pro');
		expect(result.nextRenewTime).toBeUndefined();
		expect(result.modelUsage).toBeUndefined();
		expect(result.toolUsage).toBeUndefined();
		expect(result.extras).toBeUndefined();
		expect(logger.log).toHaveBeenCalledWith('[glm] fetch subscription failed: subscription unavailable');
		expect(logger.log).toHaveBeenCalledWith('[glm] fetch reset cards failed: reset cards unavailable');
		expect(logger.log).toHaveBeenCalledWith('[glm] fetch credits packs failed: credits packs unavailable');
		const messages = logger.log.mock.calls.map(call => call[0]).join('\n');
		expect(messages).not.toContain('glm-secret-key');
		expect(messages).not.toContain('Authorization');
		expect(messages).not.toContain('subscriber-personal-profile');
		expect(messages).not.toContain('reset-secret');
		expect(messages).not.toContain('pack-secret');
	});

	it('parses the real nested credit-usage schema for MODEL and MCP', async () => {
		const logger = { log: vi.fn() };
		vi.mocked(getJson).mockImplementation(url => {
			if (url.includes('usageType=MODEL')) {
				return Promise.resolve({
					code: 200,
					msg: 'ok',
					success: true,
					data: {
						granularity: 'HOUR',
						timezone: 'Asia/Shanghai',
						summary: {
							totalCredits: { value: '12.5000', trend: '0.0000' },
							cacheHitRate: { value: '66.6', trend: '1.0' },
							averageDailyCredits: { value: '3.2', trend: '0.1' },
						},
						modelUsage: {
							xTime: ['2026-12-23 00:00:00'],
							periodTypes: ['OFF_PEAK'],
							totalUsage: { totalTokens: 100, totalCredits: '12.5000', totalModelCallCount: 2 },
							modelDataList: [{
								modelName: 'GLM-5.4',
								inputCreditsUsage: ['10'],
								outputCreditsUsage: ['2.5'],
								totalCreditsUsage: ['12.5'],
								inputTokensUsage: [10],
								outputTokensUsage: [90],
								totalTokensUsage: [100],
							}],
							modelSummaryList: [{ modelName: 'GLM-5.4', totalCredits: 12.5, totalTokens: 100, sortOrder: 1 }],
						},
					},
				});
			}
			if (url.includes('usageType=MCP')) {
				return Promise.resolve({
					code: 200,
					msg: 'ok',
					success: true,
					data: {
						summary: { totalCredits: { value: '2.0000', trend: '0.0000' } },
						mcpUsage: {
							xTime: ['2026-12-23 00:00:00'],
							totalUsage: { totalCredits: '2.0000', totalMcpCalls: 3 },
							mcpDataList: [{
								toolCode: 'search-prime',
								toolName: '联网搜索',
								creditsUsage: ['2'],
								mcpCallCount: ['3'],
								totalCredits: '2',
								totalUsageCount: 3,
							}],
						},
					},
				});
			}
			return Promise.reject(new Error('legacy fallback should not run'));
		});

		const result = await glmDetailProvider.fetchDetail('day', 'credit-schema-key', undefined, logger) as { modelUsage?: ModelUsageData; toolUsage?: ToolUsageData };
		expect(result.modelUsage?.unit).toBe('credits');
		expect(result.modelUsage?.totalCredits).toBe(12.5);
		expect(result.modelUsage?.cacheHitRate).toBe(66.6);
		expect(result.modelUsage?.avgCredits).toBe(3.2);
		expect(result.modelUsage?.modelSeries[0]?.tokensUsage).toStrictEqual([12.5]);
		expect(result.toolUsage?.unit).toBe('credits');
		expect(result.toolUsage?.toolSeries[0]).toMatchObject({ toolCode: 'search-prime', usageCount: [2], totalUsageCount: 2 });
		expect(result.toolUsage?.history[0]?.calls).toBe(3);
	});

	it('extracts TIME_LIMIT usageDetails from quota into mcpUsageDetails', async () => {
		vi.mocked(getJson).mockImplementation(url => {
			if (url.includes('/quota/limit')) {
				return Promise.resolve({
					code: 200,
					msg: 'ok',
					success: true,
					data: {
						limits: [{
							type: 'TIME_LIMIT', unit: 5, number: 1, percentage: 1, usage: 1000, currentValue: 4, nextResetTime: 1758000000000,
							usageDetails: [
								{ modelCode: 'search-prime', usage: 4 },
								{ modelCode: 'web-reader', usage: 0 },
								{ modelCode: 'zread', usage: 0 },
							],
						}],
						level: 'pro',
					},
				});
			}
			return Promise.reject(new Error('unavailable'));
		});

		const result = await glmProvider.fetch('mcp-details-key', undefined) as GlmServiceData;
		expect(result.mcpUsageDetails).toStrictEqual([
			{ toolCode: 'search-prime', usage: 4 },
			{ toolCode: 'web-reader', usage: 0 },
			{ toolCode: 'zread', usage: 0 },
		]);
	});

	it('passes the logger to lazy detail requests and preserves partial failure results', async () => {
		const logger = { log: vi.fn() };
		vi.mocked(getJson).mockImplementation(url => Promise.reject(
			new Error(url.includes('/model-usage') ? 'lazy model unavailable' : 'lazy tool unavailable'),
		));

		const result = await glmDetailProvider.fetchDetail('week', 'detail-secret-key', undefined, logger);

		expect(result).toStrictEqual({ modelUsage: undefined, toolUsage: undefined });
		expect(vi.mocked(getJson).mock.calls.every(call => call[4] === logger)).toBe(true);
		expect(logger.log).toHaveBeenCalledWith('[glm] fetch model usage failed: lazy model unavailable');
		expect(logger.log).toHaveBeenCalledWith('[glm] fetch tool usage failed: lazy tool unavailable');
	});
});
