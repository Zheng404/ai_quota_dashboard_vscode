import { describe, it, expect } from 'vitest';
import { minimaxStatusBarRenderer } from './statusBar';
import { MINIMAX_CREDITS_NOTE, MINIMAX_EXHAUSTED_NOTE } from './constants';

describe('MiniMax 状态栏渲染器', () => {
	it('两个窗口都进状态栏，百分比保留两位小数并带倒计时', () => {
		const segments = minimaxStatusBarRenderer.filterSlots({
			id: 'minimax-1',
			name: 'MiniMax',
			kind: 'minimax',
			slots: [
				{ label: '每5小时额度', percent: 8, unit: 'percent', resetsAt: Date.now() + 3_600_000 },
				{ label: '每周额度', percent: 19, unit: 'percent', resetsAt: Date.now() + 86_400_000 },
			],
			updatedAt: Date.now(),
		});

		expect(segments).toHaveLength(2);
		expect(segments[0]?.percentText).toBe('8.00%');
		// 倒计时单位随剩余时长在分钟/小时/天之间切换，这里只校验格式
		expect(segments[0]?.countdownText).toMatch(/^\d+(\.\d+)?[mhd]$/);
		expect(segments[1]?.percentText).toBe('19.00%');
	});

	it('tooltip 始终包含积分包与重置卡的只读说明', () => {
		const meta = minimaxStatusBarRenderer.buildTooltipMeta({
			id: 'minimax-1',
			name: 'MiniMax',
			kind: 'minimax',
			slots: [{ label: '每周额度', percent: 19, unit: 'percent' }],
			updatedAt: Date.now(),
		});

		expect(meta.serviceDisplayName).toBe('MiniMax M Plan');
		expect(meta.extraLines).toEqual([MINIMAX_CREDITS_NOTE]);
	});

	it('窗口额度用尽时追加用尽提示，未用尽时不追加', () => {
		const base = {
			id: 'minimax-1',
			name: 'MiniMax',
			kind: 'minimax',
			updatedAt: Date.now(),
		};

		const exhausted = minimaxStatusBarRenderer.buildTooltipMeta({
			...base,
			slots: [{ label: '每5小时额度', percent: 100, unit: 'percent' }],
		});
		expect(exhausted.extraLines).toEqual([MINIMAX_EXHAUSTED_NOTE, MINIMAX_CREDITS_NOTE]);

		const partial = minimaxStatusBarRenderer.buildTooltipMeta({
			...base,
			slots: [{ label: '每5小时额度', percent: 99.5, unit: 'percent' }],
		});
		expect(partial.extraLines).toEqual([MINIMAX_CREDITS_NOTE]);
	});

	it('tooltip 配额行透出标签、百分比、单位与重置时间', () => {
		const resetsAt = Date.now() + 3_600_000;
		const lines = minimaxStatusBarRenderer.buildTooltipQuotas({
			id: 'minimax-1',
			name: 'MiniMax',
			kind: 'minimax',
			slots: [{ label: '每5小时额度', percent: 8, unit: 'percent', resetsAt }],
			updatedAt: Date.now(),
		});

		expect(lines).toEqual([{ label: '每5小时额度', percent: 8, unit: 'percent', resetsAt }]);
	});
});
