import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

let shared: typeof import('../shared');
let kimiCard: typeof import('./kimi');

beforeAll(async () => {
	vi.stubGlobal('acquireVsCodeApi', vi.fn(() => ({ postMessage: vi.fn() })));
	shared = await import('../shared');
	kimiCard = await import('./kimi');
	kimiCard.registerKimiCard();
});

afterAll(() => {
	vi.unstubAllGlobals();
});

describe('Kimi 卡片渲染', () => {
	it('渲染会员等级、可选月度槽和加油包未开启文案', () => {
		const html = shared.renderService({
			id: 'kimi-1',
			name: 'Kimi',
			kind: 'kimi',
			updatedAt: Date.now(),
			level: 'Allegretto',
			slots: [
				{ label: '频率限制明细 (5hour)', percent: 7, used: 7, limit: 100, resetsAt: Date.now() + 60_000 },
				{ label: '本周用量', percent: 10, used: 10, limit: 100, resetsAt: Date.now() + 86_400_000 },
				{ label: '本月总使用量', percent: 4, breakdown: [{ label: 'Kimi', percent: 0.1 }, { label: 'Code', percent: 3.9 }], resetsAt: Date.now() + 86_400_000 * 28 },
			],
			extraUsage: {
				remaining: 1,
				total: 2,
				currency: 'CNY',
				enabled: true,
				allowTopup: false,
				monthlyLimit: 100,
				monthlyUsed: 0,
			},
		} as unknown as Parameters<typeof shared.renderService>[0]);

		expect(html).toContain('会员 · Allegretto');
		expect(html).toContain('本月总使用量');
		expect(html).toContain('Kimi 0.1% · Code 3.9%');
		expect(html).toContain('aria-valuetext="已使用 4%（Kimi 0.1% / Code 3.9%）"');
		expect(html).toContain('progress-stack');
		expect(html).toContain('segment-code');
		expect(html).toContain('segment-kimi');
		expect(html).toContain('kimi-extras-section');
		expect(html).not.toContain('未开启 · 可充值');
	});

	it('disabled 且无余额时即使配置了月度限额也不显示加油包区块', () => {
		const html = shared.renderService({
			id: 'kimi-empty-booster',
			name: 'Kimi',
			kind: 'kimi',
			updatedAt: Date.now(),
			level: 'Allegretto',
			slots: [{ label: '频率限制明细 (5hour)', percent: 7 }],
			extraUsage: {
				remaining: 0,
				total: 0,
				currency: 'CNY',
				enabled: false,
				allowTopup: true,
				monthlyLimit: 100,
				monthlyUsed: 0,
			},
		} as unknown as Parameters<typeof shared.renderService>[0]);

		expect(html).not.toContain('kimi-extras-section');
		expect(html).not.toContain('加油包');
	});
});
