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
				resetCards: { fiveHourAvailable: 1, weekAvailable: 2, fiveHourNearestExpiry: '2026-12-27 23:59:59' },
				creditsPacks: { remaining: 8400, total: 60000, packs: 1, unusedPacks: 1 },
			},
		} as unknown as Parameters<typeof shared.renderService>[0]);

		expect(html).toContain('计费时段');
		expect(html).toContain('Cache 命中率 66.6%');
		expect(html).toContain('周额度预计可用');
		expect(html).toContain('5小时重置卡');
		expect(html).toContain('每周重置卡');
		expect(html).toContain('加油包');
		expect(html).toContain('quota-list');
	});

	it('无详情时标记 day 自动懒加载，并渲染可用重置卡按钮', () => {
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
					fiveHourCards: [{ recordId: 9, expireTime: '2026-12-27 23:59:59', grantType: 'DIRECT' }],
				},
			},
		} as unknown as Parameters<typeof shared.renderService>[0]);

		expect(html).toContain('data-glm-autoload-day="1"');
		expect(html).toContain('glm-use-reset-card');
		expect(html).toContain('data-record-id="9"');
		expect(html).toContain('data-grant-type="DIRECT"');
	});
});
