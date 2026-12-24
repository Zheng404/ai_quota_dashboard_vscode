import {
	StatusBarRenderer,
	StatusBarSegment,
	TooltipQuotaLine,
	TooltipMeta,
	compactCountdown,
	formatStatusPercent,
} from '../../ui/statusBarRenderer';
import { KimiServiceData } from './types';
import { formatKimiExtraUsageInfo, hasKimiExtraUsage } from './format';
import { KIMI_SLOT_LABELS } from './constants';

/** 状态栏保留核心窗口（5h、月度总使用量）；完整窗口/构成在 tooltip 展示。 */
function coreStatusSlots<T extends { label: string }>(slots: T[]): T[] {
	const windowSlot = slots.find(slot => slot.label.startsWith(KIMI_SLOT_LABELS.WINDOW));
	const monthTotalSlot = slots.find(slot => slot.label === KIMI_SLOT_LABELS.MONTH_TOTAL);
	return [windowSlot, monthTotalSlot].filter((slot): slot is T => Boolean(slot));
}


export const kimiStatusBarRenderer: StatusBarRenderer<KimiServiceData> = {
	filterSlots(data): StatusBarSegment[] {
		return coreStatusSlots(data.slots).map(s => ({
			percentText: formatStatusPercent(s.percent),
			countdownText: compactCountdown(s.resetsAt),
			percent: s.percent,
		}));
	},

	buildTooltipMeta(data): TooltipMeta {
		const extraLines = [
			data.quotaConflictHint,
			hasKimiExtraUsage(data.extraUsage) && data.extraUsage
				? `加油包: ${formatKimiExtraUsageInfo(data.extraUsage)}`
				: undefined,
		].filter((line): line is string => Boolean(line));
		return {
			serviceDisplayName: 'Kimi Membership',
			levelBadge: data.level,
			extraLines: extraLines.length > 0 ? extraLines : undefined,
		};
	},

	buildTooltipQuotas(data): TooltipQuotaLine[] {
		return data.slots.map(s => ({
			label: s.label,
			percent: s.percent,
			used: s.used,
			limit: s.limit,
			unit: s.unit,
			breakdown: s.breakdown,
			resetsAt: s.resetsAt,
		}));
	},
};
