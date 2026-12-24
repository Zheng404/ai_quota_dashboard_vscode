import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

let shared: typeof import('../shared');
let glmCard: typeof import('./glm');

beforeAll(async () => {
	vi.stubGlobal('acquireVsCodeApi', vi.fn(() => ({ postMessage: vi.fn() })));
	vi.stubGlobal('document', { addEventListener: vi.fn() });
	shared = await import('../shared');
	glmCard = await import('./glm');
	glmCard.registerGlmCard();
});

afterAll(() => {
	vi.unstubAllGlobals();
});

describe('GLM 卡片渲染', () => {
	it('渲染峰谷提示、credits KPI、附加权益与单列配额', () => {
		const html = shared.renderService({
			id: 'glm-1',
			name: 'GLM',
			kind: 'glm',
			updatedAt: Date.now(),
			peakHintEligible: true,
			slots: [
				{ label: '每5小时积分', percent: 42, used: 5040, limit: 12000, unit: 'credits', resetsAt: Date.now() + 60_000 },
				{ label: '每周积分', percent: 31, used: 18600, limit: 60000, unit: 'credits', resetsAt: Date.now() + 86_400_000 },
			],
			level: 'pro',
			modelUsage: {
				unit: 'credits',
				totalTokens: 100,
				totalCredits: 100,
				cacheHitRate: 66.6,
				avgCredits: 1000,
				totalCalls: 2,
				modelSummary: [],
				history: [],
				modelSeries: [],
				xTime: [],
			},
			toolUsage: {
				unit: 'credits',
				totalCredits: 20,
				totalNetworkSearch: 0,
				totalWebRead: 0,
				totalZread: 0,
				toolSummary: [],
				history: [],
				toolSeries: [],
				xTime: [],
			},
			modelUsageByRange: {},
			toolUsageByRange: {},
			extras: {
				resetCards: {
					fiveHourAvailable: 1,
					weekAvailable: 2,
					fiveHourCards: [{ expireTime: '2026-12-27 23:59:59' }],
					weekCards: [
						{ expireTime: '2026-12-27 23:59:59' },
						{ expireTime: '2027-01-03 23:59:59' },
					],
					fiveHourNearestExpiry: '2026-12-27 23:59:59',
					weekNearestExpiry: '2026-12-27 23:59:59',
				},
				creditsPacks: { remaining: 8400, total: 60000, packs: 1, unusedPacks: 1 },
			},
		} as unknown as Parameters<typeof shared.renderService>[0]);

		expect(html).toContain('计费时段');
		expect(html).toContain('Cache 命中率 66.60%');
		expect(html).toContain('周额度预计可用');
		expect(html).toContain('5h重置');
		expect(html).toContain('周重置');
		expect(html).toContain('2027-01-03 23:59:59');
		expect(html).not.toContain('5小时重置卡');
		expect(html).not.toContain('每周重置卡');
		expect(html).not.toContain('无加油包');
		expect(html).toContain('加油包');
		expect(html).toContain('quota-list');
	});

	it('Token 套餐不显示积分峰谷提示', () => {
		const html = shared.renderService({
			id: 'glm-token',
			name: 'GLM',
			kind: 'glm',
			updatedAt: Date.now(),
			peakHintEligible: false,
			slots: [{ label: '每5小时额度', percent: 10, used: 1000, limit: 10000, unit: 'tokens' }],
		} as unknown as Parameters<typeof shared.renderService>[0]);

		expect(html).not.toContain('计费时段');
		expect(html).not.toContain('0.5x 积分');
	});

	it('无详情时标记 day 自动懒加载，并逐张渲染可用重置卡', () => {
		const html = shared.renderService({
			id: 'glm-lazy',
			name: 'GLM',
			kind: 'glm',
			updatedAt: Date.now(),
			slots: [{ label: '每5小时积分', percent: 10, used: 1200, limit: 12000, unit: 'credits' }],
			modelUsageByRange: {},
			toolUsageByRange: {},
			extras: {
				resetCards: {
					fiveHourAvailable: 1,
					weekAvailable: 0,
					fiveHourCards: [{ expireTime: '2026-12-27 23:59:59' }],
				},
			},
		} as unknown as Parameters<typeof shared.renderService>[0]);

		expect(html).toContain('data-glm-autoload-day="1"');
		expect(html).not.toContain('glm-use-reset-card');
		expect(html).toContain('5h重置');
		expect(html).not.toContain('周重置');
		expect(html).toContain('2026-12-27 23:59:59');
	});

	it('无重置卡且无加油包余额时隐藏附加权益区', () => {
		const html = shared.renderService({
			id: 'glm-no-extras',
			name: 'GLM',
			kind: 'glm',
			updatedAt: Date.now(),
			slots: [{ label: '每5小时积分', percent: 10, used: 1200, limit: 12000, unit: 'credits' }],
			extras: {
				resetCards: { fiveHourAvailable: 0, weekAvailable: 0, fiveHourCards: [], weekCards: [] },
				creditsPacks: { remaining: 0, total: 0, packs: 0, unusedPacks: 0 },
			},
		} as unknown as Parameters<typeof shared.renderService>[0]);

		expect(html).not.toContain('附加权益');
		expect(html).not.toContain('加油包');
		expect(html).not.toContain('5h重置');
	});

	it('旧 tool-usage 为空时用 quota 的 MCP 明细补位', () => {
		glmCard.glmStates['glm-mcp'] = { mainTab: 'tool', subTab: 'day', data: null };
		const html = shared.renderService({
			id: 'glm-mcp',
			name: 'GLM',
			kind: 'glm',
			updatedAt: Date.now(),
			nextRenewTime: '2999-01-01',
			slots: [{ label: 'MCP 每月额度', percent: 1, used: 4, limit: 1000, unit: 'calls' }],
			mcpUsageDetails: [
				{ toolCode: 'search-prime', usage: 4 },
				{ toolCode: 'web-reader', usage: 0 },
			],
			toolUsage: {
				totalNetworkSearch: 0,
				totalWebRead: 0,
				totalZread: 0,
				toolSummary: [],
				history: [],
				toolSeries: [],
				xTime: [],
			},
			toolUsageByRange: { day: { totalNetworkSearch: 0, totalWebRead: 0, totalZread: 0, toolSummary: [], history: [], toolSeries: [], xTime: [] } },
		} as unknown as Parameters<typeof shared.renderService>[0]);

		expect(html).not.toContain('当前范围暂无可绘制的用量数据');
		expect(html).toContain('glm-mcp-inline');
		expect(html).toContain('search-prime');
		expect(html).toContain('4 次');
		expect(html).toContain('会员有效期至');
		expect(html).toContain('约');
	});
});
