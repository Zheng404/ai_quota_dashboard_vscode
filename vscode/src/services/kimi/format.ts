import { KimiExtraUsageInfo } from './types';

export function currencySymbol(currency: string): string {
	if (currency === 'CNY') return '¥';
	if (currency === 'USD') return '$';
	if (currency === 'EUR') return '€';
	return currency;
}

export function formatMoneyAmount(value: number, currency: string): string {
	const text = Number.isInteger(value) ? String(value) : value.toFixed(2);
	return `${currencySymbol(currency)}${text}`;
}

/** Extra Usage 是否有可展示余额；月度限额本身不是加油包，无余额时不显示。 */
export function hasKimiExtraUsage(info: KimiExtraUsageInfo | undefined): boolean {
	return !!info && ((info.remaining > 0) || (info.total > 0));
}

/** 加油包/Extra Usage 的紧凑展示文案。 */
export function formatKimiExtraUsageInfo(info: KimiExtraUsageInfo): string {
	const parts = [`${formatMoneyAmount(info.remaining, info.currency)} / ${formatMoneyAmount(info.total, info.currency)}`];
	if (info.monthlyLimit != null) {
		parts.push(`本月 ${formatMoneyAmount(info.monthlyUsed ?? 0, info.currency)} / ${formatMoneyAmount(info.monthlyLimit, info.currency)}`);
	}
	return parts.join(' · ');
}
