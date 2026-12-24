import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

let shared: typeof import('../shared');
let minimaxCard: typeof import('./minimax');

beforeAll(async () => {
	vi.stubGlobal('acquireVsCodeApi', vi.fn(() => ({ postMessage: vi.fn() })));
	shared = await import('../shared');
	minimaxCard = await import('./minimax');
	minimaxCard.registerMinimaxCard();
});

afterAll(() => {
	vi.unstubAllGlobals();
});

function render(data: Record<string, unknown>): string {
	return shared.renderService({
		id: 'minimax-1',
		name: 'MiniMax',
		kind: 'minimax',
		updatedAt: Date.now(),
		...data,
	} as unknown as Parameters<typeof shared.renderService>[0]);
}

describe('MiniMax 卡片渲染', () => {
	it('渲染 5 小时与周两个窗口及重置时间', () => {
		const html = render({
			slots: [
				{ label: '每5小时额度', percent: 8, unit: 'percent', resetsAt: Date.now() + 3_600_000 },
				{ label: '每周额度', percent: 19, unit: 'percent', resetsAt: Date.now() + 86_400_000 },
			],
		});

		expect(html).toContain('MiniMax M Plan');
		expect(html).toContain('每5小时额度');
		expect(html).toContain('每周额度');
		expect(html).toContain('aria-valuetext="已使用 8%"');
		expect(html).toContain('aria-valuetext="已使用 19%"');
		expect(html).toContain('重置于');
		expect(html).toContain('minimax-card-minimax-1');
	});

	it('无额度窗口时展示可读空态而不是 0% 进度条', () => {
		const html = render({ slots: [], emptyReason: '当前套餐未返回额度窗口（接口标记为无此限制）' });

		expect(html).toContain('当前套餐未返回额度窗口');
		expect(html).not.toContain('progress-track');
		expect(html).not.toContain('quota-percent');
	});

	it('刷新失败时保留配额并展示过期提示', () => {
		const html = render({
			slots: [{ label: '每周额度', percent: 19, unit: 'percent' }],
			staleError: 'MiniMax 接口触发速率限制（额度与速率限制分开计算，套餐额度未必用尽），请稍后重试',
		});

		expect(html).toContain('数据过期 · 刷新失败');
		expect(html).toContain('每周额度');
		expect(html).toContain('速率限制');
	});

	it('不渲染接口未提供的套餐等级徽章', () => {
		const html = render({ slots: [{ label: '每周额度', percent: 19, unit: 'percent' }] });

		expect(html).not.toContain('badge-minimax');
		expect(html).not.toContain('会员 · ');
	});

	it('始终展示积分包与重置卡的只读说明', () => {
		const html = render({ slots: [{ label: '每周额度', percent: 19, unit: 'percent' }] });

		expect(html).toContain('minimax-note');
		expect(html).toContain('额度用尽后由积分包承接');
		expect(html).toContain('积分余额与重置卡需在 MiniMax Code 或控制台查看');
		expect(html).toContain('class="minimax-note"');
	});

	it('窗口额度用尽时提示改用醒目样式', () => {
		const html = render({
			slots: [
				{ label: '每5小时额度', percent: 100, unit: 'percent' },
				{ label: '每周额度', percent: 19, unit: 'percent' },
			],
		});

		expect(html).toContain('minimax-note is-exhausted');
	});
});
