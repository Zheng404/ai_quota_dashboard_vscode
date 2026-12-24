import {
	StatusBarRenderer,
	StatusBarSegment,
	TooltipMeta,
	TooltipQuotaLine,
	compactCountdown,
	formatStatusPercent,
} from '../../ui/statusBarRenderer';
import { MINIMAX_CREDITS_NOTE, MINIMAX_EXHAUSTED_NOTE } from './constants';

/** 状态栏保留 5 小时与周两个窗口；接口只给百分比，完整重置时间在 tooltip 展示 */
export const minimaxStatusBarRenderer: StatusBarRenderer = {
	filterSlots(data): StatusBarSegment[] {
		return data.slots.map(s => ({
			percentText: formatStatusPercent(s.percent),
			countdownText: compactCountdown(s.resetsAt),
			percent: s.percent,
		}));
	},

	buildTooltipMeta(data): TooltipMeta {
		// 积分包与重置卡只能登录后查看，这里只做只读说明，避免把 100% 误读为完全不可用。
		const lines = [MINIMAX_CREDITS_NOTE];
		if (data.slots.some(s => s.percent >= 100)) {
			lines.unshift(MINIMAX_EXHAUSTED_NOTE);
		}
		return {
			serviceDisplayName: 'MiniMax M Plan',
			extraLines: lines,
		};
	},

	buildTooltipQuotas(data): TooltipQuotaLine[] {
		return data.slots.map(s => ({
			label: s.label,
			percent: s.percent,
			unit: s.unit,
			resetsAt: s.resetsAt,
		}));
	},
};
