import {
	StatusBarRenderer,
	StatusBarSegment,
	TooltipQuotaLine,
	TooltipMeta,
	compactCountdown,
	formatDateTime,
} from '../../ui/statusBarRenderer';
import { fmtNum } from '../../core/format';
import { GlmCreditsPackInfo, GlmResetCardInfo, GlmServiceData } from './types';
import { GLM_SLOT_LABELS } from './constants';
import { getGlmPeakState } from './time';

function formatResetCard(count: number, expiry?: string): string {
	const base = `${count} 张`;
	return expiry ? `${base} · 有效至 ${expiry}` : base;
}

function formatCreditsPacks(info: GlmCreditsPackInfo): string {
	const hasBalance = (info.remaining ?? 0) > 0 || (info.packs ?? 0) > 0;
	if (!hasBalance) return '无加油包';
	const balance = info.remaining != null && info.total != null
		? `${fmtNum(info.remaining)} / ${fmtNum(info.total)} 积分`
		: info.remaining != null
			? `${fmtNum(info.remaining)} 积分剩余`
			: '余额暂不可用';
	const packs = info.packs != null ? ` · ${info.packs} 个包` : '';
	const expiry = info.nearestExpireTime ? ` · 最近到期 ${formatDateTime(info.nearestExpireTime)}` : '';
	return balance + packs + expiry;
}

function isWithinDays(time: number | undefined, days: number): boolean {
	if (time == null || !Number.isFinite(time)) { return false; }
	const diff = time - Date.now();
	return diff > 0 && diff <= days * 24 * 60 * 60 * 1000;
}

function parseExpiryTime(expiry?: string): number | undefined {
	if (!expiry) { return undefined; }
	const parsed = Date.parse(expiry.replace(' ', 'T'));
	return Number.isFinite(parsed) ? parsed : undefined;
}

function buildExtrasLines(data: GlmServiceData): string[] | undefined {
	const lines: string[] = [];
	lines.push(`计费时段: ${getGlmPeakState().text}`);
	const resetCards: GlmResetCardInfo | undefined = data.extras?.resetCards;
	if (resetCards) {
		lines.push(`5小时重置卡: ${formatResetCard(resetCards.fiveHourAvailable, resetCards.fiveHourNearestExpiry)}`);
		lines.push(`每周重置卡: ${formatResetCard(resetCards.weekAvailable, resetCards.weekNearestExpiry)}`);
		if (isWithinDays(parseExpiryTime(resetCards.fiveHourNearestExpiry), 7)) {
			lines.push(`临期提醒: 5小时重置卡 ${resetCards.fiveHourNearestExpiry} 到期`);
		}
		if (isWithinDays(parseExpiryTime(resetCards.weekNearestExpiry), 7)) {
			lines.push(`临期提醒: 每周重置卡 ${resetCards.weekNearestExpiry} 到期`);
		}
	}
	const creditsPacks = data.extras?.creditsPacks;
	if (creditsPacks) {
		lines.push(`加油包: ${formatCreditsPacks(creditsPacks)}`);
		if (isWithinDays(creditsPacks.nearestExpireTime, 7)) {
			lines.push(`临期提醒: 加油包 ${formatDateTime(creditsPacks.nearestExpireTime)} 到期`);
		}
	}
	const avgCredits = data.modelUsage?.unit === 'credits' ? data.modelUsage.avgCredits : undefined;
	const weeklySlot = data.slots.find(slot => slot.unit === 'credits' && slot.label.includes('每周'));
	const weeklyRemaining = weeklySlot?.used != null && weeklySlot.limit != null
		? Math.max(0, weeklySlot.limit - weeklySlot.used)
		: undefined;
	if (avgCredits !== undefined && avgCredits > 0 && weeklyRemaining !== undefined) {
		const days = weeklyRemaining / avgCredits;
		lines.push(`周额度预计可用 ${days < 1 ? '<1' : days.toFixed(1)} 天`);
	}
	return lines.length > 0 ? lines : undefined;
}

export const glmStatusBarRenderer: StatusBarRenderer<GlmServiceData> = {
	filterSlots(data): StatusBarSegment[] {
		return data.slots
			.filter(s => s.label !== GLM_SLOT_LABELS.MCP_MONTHLY)
			.map(s => ({
				percentText: `${Math.round(s.percent)}%`,
				countdownText: compactCountdown(s.resetsAt),
				percent: s.percent,
			}));
	},

	buildTooltipMeta(data): TooltipMeta {
		return {
			serviceDisplayName: 'GLM Coding Plan (CN)',
			levelBadge: data.level?.toUpperCase(),
			membershipExpiry: data.nextRenewTime
				? `会员有效期至: ${data.nextRenewTime}`
				: undefined,
			extraLines: buildExtrasLines(data),
		};
	},

	buildTooltipQuotas(data): TooltipQuotaLine[] {
		const lines: TooltipQuotaLine[] = [];

		// 非 MCP 配额
		const nonMcp = data.slots.filter(s => s.label !== GLM_SLOT_LABELS.MCP_MONTHLY);
		for (const s of nonMcp) {
			lines.push({
				label: s.label,
				percent: s.percent,
				used: s.used,
				limit: s.limit,
				unit: s.unit,
				resetsAt: s.resetsAt,
			});
		}

		// MCP 每月额度 —— 单独分区
		const mcp = data.slots.find(s => s.label === GLM_SLOT_LABELS.MCP_MONTHLY);
		if (mcp) {
			lines.push({
				label: mcp.label,
				percent: mcp.percent,
				used: mcp.used,
				limit: mcp.limit,
				unit: mcp.unit,
				resetsAt: mcp.resetsAt,
				dividerBefore: true,
			});
		}

		return lines;
	},
};
