import { URL } from 'url';
import { createHash } from 'crypto';
import { ProviderLogger, QuotaProvider, QuotaSlot, safeErrorMessage } from '../types';
import { KimiExtraUsageInfo, KimiServiceData } from './types';
import { getJson } from '../../core/fetch';
import type { HttpError } from '../../core/fetch';
import { KIMI_CODE_API_BASE, KIMI_CODE_API_BASE_GLOBAL, KIMI_CODE_KEY_PREFIX, KIMI_SLOT_LABELS } from './constants';

/** 非 sk- 凭证（如网页 JWT Token）统一抛出的引导错误：kimi-auth 网页鉴权已被 Kimi 废弃，不发起任何请求 */
const KIMI_WEB_CREDENTIAL_ERROR =
	'Kimi 网页登录凭证已不可用（Kimi 已废弃 kimi-auth 机制）。请粘贴 Kimi Code API Key（sk- 开头，Kimi Code 控制台获取）';

// Kimi (Moonshot AI) 平台数据提供者，仅支持 Kimi Code API Key（sk- 前缀静态 Key）一种数据源：
// - Key 来源: Kimi Code 控制台签发，永不过期
// - 接口: GET {KIMI_CODE_API_BASE}/coding/v1/usages（国内站 api.kimi.com；国际站为 https://api.kimi.ai）
// - 产出: 「频率限制明细 (5h)」+「本月总使用量」；旧 usage 与 limit_7d 周字段已取消，不再展示
// - 其他任意凭证（如网页 JWT Token）：kimi-auth 网页鉴权已被 Kimi 废弃，直接抛引导错误

// ========== Kimi Code API 原始数据接口 ==========

/** Code API 窗口元数据（新版 limits[].window 嵌套结构） */
interface KimiCodeWindowMetadata {
	/** 窗口时长，如 300（配合 timeUnit 解释） */
	duration?: number;
	/** 时间单位，如 'TIME_UNIT_MINUTE' */
	timeUnit?: string;
}

/** Code API 用量窗口（limits 子窗口结构，字段以实际响应为准，解析时做防御性兜底） */
interface KimiCodeUsageWindow extends KimiCodeWindowMetadata {
	/** 已使用百分比（0-100），缺失时回退 used/limit 或 (limit-remaining)/limit */
	usedPercent?: number;
	/** 显式 used=0 优先于 remaining 反推 */
	used?: number | string;
	limit?: number | string;
	/** 剩余额；未使用窗口可能省略 used 但保留 remaining */
	remaining?: number | string;
	/** 窗口重置时间（ISO 字符串或 Unix 时间戳） */
	resetAt?: string | number;
	/** 实际响应使用的重置时间字段 */
	resetTime?: string | number;
	/** 新版 limits[] 将窗口元数据与用量计数分别嵌套 */
	window?: KimiCodeWindowMetadata;
	detail?: KimiCodeUsageWindow;
}

interface KimiCodeRatioWindow {
	/** 已使用比例（0-1，数字或数字字符串） */
	used_ratio?: number | string;
	/** 窗口重置时间；兼容常见别名 */
	reset_time?: string | number;
	resetTime?: string | number;
	resetAt?: string | number;
	reset_at?: string | number;
}

interface KimiCodeRatioPools {
	limit_5h?: KimiCodeRatioWindow;
	limit_month_total?: KimiCodeRatioWindow;
	limit_month_code?: KimiCodeRatioWindow;
}

/** 金额字段：Kimi 不同子结构分别使用 fixed-point 或 cents。 */
interface KimiMoneyAmount {
	currency?: string;
	priceInCents?: number | string;
}

/** booster balance 旧/新字段；真实响应可能只给 combinedMoneyLeft/Total。 */
interface KimiBoosterBalance {
	type?: string;
	amount?: number | string;
	amountLeft?: number | string;
}

/** Extra Usage / 加油包钱包；真实响应使用 booster_wallet，兼容官方 CLI 的 boosterWallet。 */
interface KimiBoosterWallet {
	status?: string;
	allowTopup?: boolean;
	balance?: KimiBoosterBalance;
	monthlyChargeLimit?: KimiMoneyAmount;
	monthlyUsed?: KimiMoneyAmount;
	combinedMoneyLeft?: KimiMoneyAmount;
	combinedMoneyTotal?: KimiMoneyAmount;
	topupLimit?: KimiMoneyAmount;
}

/** Code API GET /coding/v1/usages 响应体 */
interface KimiCodeUsagesResponse {
	/** 频率限制窗口列表（含 5h/300min 窗口） */
	limits?: KimiCodeUsageWindow[];
	/** 新版比例配额池，月度字段为可选 */
	usages?: KimiCodeRatioPools;
	/** 实际 /usages 返回 snake_case；部分官方客户端历史版本使用 camelCase。 */
	booster_wallet?: KimiBoosterWallet;
	boosterWallet?: KimiBoosterWallet;
}

/** Code API GET /coding/v1/me 响应体（仅读取会员等级名称） */
interface KimiCodeMeResponse {
	user_level_name?: string;
}

// ========== 数据解析 ==========

/** 判断凭证是否为 Kimi Code API Key（sk- 前缀静态 Key，如 sk-kimi-xxx） */
export function isKimiCodeApiKey(key: string): boolean {
	return typeof key === 'string' && key.trim().startsWith(KIMI_CODE_KEY_PREFIX);
}

// 会员等级是低频信息，独立于 60s 配额缓存；按 origin + key 哈希缓存 10 分钟。
const MEMBERSHIP_CACHE_TTL_MS = 10 * 60 * 1000;
const membershipCache = new Map<string, { level?: string; at: number }>();

function membershipCacheKey(base: string, apiKey: string): string {
	return createHash('sha256').update(`${base}\n${apiKey}`).digest('hex');
}

/** 重置数据/移除服务时清理 Kimi 会员等级缓存；不写磁盘、Secret 或日志。 */
export function clearKimiMembershipCache(): void {
	membershipCache.clear();
}

/** 仅供测试清理进程内会员缓存。 */
export function clearKimiMembershipCacheForTest(): void {
	clearKimiMembershipCache();
}

/** 仅接受 Kimi 官方 HTTPS origin；路径、非法 URL 与其他站点统一回退国内默认站 */
function resolveKimiCodeApiBase(endpoint?: string): string {
	try {
		const origin = new URL(endpoint ?? KIMI_CODE_API_BASE).origin;
		return origin === KIMI_CODE_API_BASE || origin === KIMI_CODE_API_BASE_GLOBAL
			? origin
			: KIMI_CODE_API_BASE;
	} catch {
		return KIMI_CODE_API_BASE;
	}
}

/** 仅保留有效非空会员等级名称，并维持接口返回的官方大小写 */
function parseMembershipLevel(body: KimiCodeMeResponse): string | undefined {
	const level = body?.user_level_name;
	if (typeof level !== 'string') return undefined;
	const trimmed = level.trim();
	return trimmed === '' ? undefined : trimmed;
}

function moneyFromCents(amount?: KimiMoneyAmount): { value?: number; currency?: string } {
	const cents = toFiniteNumber(amount?.priceInCents);
	return {
		value: cents === undefined ? undefined : cents / 100,
		currency: typeof amount?.currency === 'string' && amount.currency.trim() !== '' ? amount.currency.trim() : undefined,
	};
}

/** balance.amount/amountLeft 是 1e6 fixed-point 表示的分；combinedMoney* 已是 cents。 */
function fixedPointAmountToMajor(value: number | string | undefined): number | undefined {
	const n = toFiniteNumber(value);
	return n === undefined ? undefined : n / 1_000_000 / 100;
}

/** 解析 Extra Usage/加油包；只读取余额和月度限额，不读取 /me 个人资料。 */
function parseBoosterWallet(body: KimiCodeUsagesResponse | undefined): KimiExtraUsageInfo | undefined {
	const wallet = body?.boosterWallet ?? body?.booster_wallet;
	if (!wallet || wallet.balance?.type !== 'BOOSTER') { return undefined; }

	const fixedTotal = fixedPointAmountToMajor(wallet.balance.amount);
	const fixedLeft = fixedPointAmountToMajor(wallet.balance.amountLeft);
	const combinedTotal = moneyFromCents(wallet.combinedMoneyTotal);
	const combinedLeft = moneyFromCents(wallet.combinedMoneyLeft);
	const monthlyLimit = moneyFromCents(wallet.monthlyChargeLimit);
	const monthlyUsed = moneyFromCents(wallet.monthlyUsed);

	const total = fixedTotal ?? combinedTotal.value ?? 0;
	const remaining = fixedLeft ?? combinedLeft.value ?? 0;
	const currency = monthlyLimit.currency ?? monthlyUsed.currency ?? combinedLeft.currency ?? combinedTotal.currency ?? 'CNY';
	const enabled = wallet.status === 'STATUS_ENABLED'
		? true
		: wallet.status === 'STATUS_DISABLED'
			? false
			: total > 0 || remaining > 0;

	return {
		remaining,
		total,
		currency,
		enabled,
		allowTopup: wallet.allowTopup === true,
		monthlyLimit: monthlyLimit.value,
		monthlyUsed: monthlyUsed.value,
	};
}

/** 防御性数值转换（number 直接用，字符串尝试解析，无效返回 undefined） */
function toFiniteNumber(value: number | string | null | undefined): number | undefined {
	if (value == null || (typeof value === 'string' && value.trim() === '')) return undefined;
	const n = Number(value);
	return Number.isFinite(n) ? n : undefined;
}

/** 把 resetAt（ISO 字符串 / Unix 时间戳，秒或毫秒）防御性转换为毫秒时间戳，无效返回 undefined */
function toResetTimestamp(value: string | number | undefined): number | undefined {
	if (value === undefined || value === null) return undefined;
	if (typeof value === 'number') {
		// 小于 1e12 视为秒级时间戳，统一转换为毫秒
		return Number.isFinite(value) ? (value < 1e12 ? value * 1000 : value) : undefined;
	}
	if (/^\d+$/.test(value)) return toResetTimestamp(Number(value));
	const parsed = Date.parse(value);
	return Number.isNaN(parsed) ? undefined : parsed;
}

/** 计算有效已用数：显式 used 优先；used 缺失时用 limit-remaining 反推。 */
function getDerivedCodeUsed(win: KimiCodeUsageWindow): number | undefined {
	const explicitUsed = toFiniteNumber(win.used);
	if (explicitUsed !== undefined) { return explicitUsed; }
	const limit = toFiniteNumber(win.limit);
	const remaining = toFiniteNumber(win.remaining);
	if (limit !== undefined && remaining !== undefined && limit >= 0 && remaining >= 0 && remaining <= limit) {
		return limit - remaining;
	}
	return undefined;
}

/** 计算有效窗口使用百分比：usedPercent 优先，其次 used/limit，最后 (limit-remaining)/limit。 */
function getCodePercent(win: KimiCodeUsageWindow): number | undefined {
	if (typeof win.usedPercent === 'number' && Number.isFinite(win.usedPercent)) {
		return Math.min(Math.max(win.usedPercent, 0), 100);
	}
	const limit = toFiniteNumber(win.limit);
	const used = getDerivedCodeUsed(win);
	if (limit !== undefined && used !== undefined && limit > 0) {
		return Math.min((used / limit) * 100, 100);
	}
	return undefined;
}

/** 保留直接解析旧窗口时的兜底行为；响应装配会用 getCodePercent 排除无效窗口 */
function calcCodePercent(win: KimiCodeUsageWindow): number {
	return getCodePercent(win) ?? 0;
}

/** ratio 池 reset 字段别名统一转换。 */
function ratioResetTimestamp(win: KimiCodeRatioWindow | undefined): number | undefined {
	if (!win) return undefined;
	return toResetTimestamp(win.reset_time ?? win.resetTime ?? win.resetAt ?? win.reset_at);
}

/** 把窗口时长统一换算为分钟（时间单位未知时返回 Infinity，排序时靠后） */
function codeWindowMinutes(win: KimiCodeUsageWindow): number {
	const d = typeof win.duration === 'number' && Number.isFinite(win.duration) ? win.duration : Infinity;
	if (!Number.isFinite(d)) return Infinity;
	switch (win.timeUnit) {
		case 'TIME_UNIT_MINUTE':
		case 'MINUTE':
			return d;
		case 'TIME_UNIT_HOUR':
		case 'HOUR':
			return d * 60;
		case 'TIME_UNIT_DAY':
		case 'DAY':
			return d * 60 * 24;
		default:
			return Infinity;
	}
}

/** 生成窗口标签后缀（如 300min → '5hour'），分钟转小时显示（向下取整避免误导） */
function formatCodeWindowLabel(win: KimiCodeUsageWindow): string {
	const duration = typeof win.duration === 'number' ? win.duration : 0;
	const timeUnit = win.timeUnit ?? '';
	if (timeUnit === 'TIME_UNIT_MINUTE' || timeUnit === 'MINUTE') {
		return `${Math.floor(duration / 60)}hour`;
	}
	if (timeUnit === 'TIME_UNIT_HOUR' || timeUnit === 'HOUR') {
		return `${duration}hour`;
	}
	if (timeUnit === 'TIME_UNIT_DAY' || timeUnit === 'DAY') {
		return `${duration}day`;
	}
	return duration > 0 ? `${duration}` : 'unknown';
}

/**
 * 按官网口径合并月度额度：limit_month_total 是总额，limit_month_code 只是其中 Code 分项。
 * 不把 Code 渲染成独立额度；仅在 total 有效时作为 Kimi/Code 构成说明。
 */
function parseKimiMonthlySlot(
	total: KimiCodeRatioWindow | undefined,
	code: KimiCodeRatioWindow | undefined,
	label: string,
): QuotaSlot | undefined {
	const totalSlot = parseCodeRatioSlot(total, label);
	if (!totalSlot) return undefined;
	const codeSlot = parseCodeRatioSlot(code, label);
	if (!codeSlot) return totalSlot;

	const codePercent = Number(Math.min(Math.max(codeSlot.percent, 0), totalSlot.percent).toFixed(4));
	const kimiPercent = Number(Math.max(totalSlot.percent - codePercent, 0).toFixed(4));
	return {
		...totalSlot,
		breakdown: [
			{ label: 'Kimi', percent: kimiPercent },
			{ label: 'Code', percent: codePercent },
		],
	};
}

function parseCodeRatioSlot(win: KimiCodeRatioWindow | undefined, label: string): QuotaSlot | undefined {
	if (!win) return undefined;
	const usedRatio = win.used_ratio;
	if (typeof usedRatio !== 'number' && typeof usedRatio !== 'string') return undefined;
	if (typeof usedRatio === 'string' && usedRatio.trim() === '') return undefined;

	const ratio = Number(usedRatio);
	if (!Number.isFinite(ratio)) return undefined;
	return {
		label,
		percent: Math.min(Math.max(ratio * 100, 0), 100),
		resetsAt: ratioResetTimestamp(win),
	};
}

/** 将新版 window/detail 嵌套窗口归一化为旧扁平结构，扁平字段保持优先 */
function normalizeCodeLimitWindow(win: KimiCodeUsageWindow): KimiCodeUsageWindow {
	const detail = win.detail;
	return {
		duration: win.duration ?? win.window?.duration,
		timeUnit: win.timeUnit ?? win.window?.timeUnit,
		usedPercent: win.usedPercent ?? detail?.usedPercent,
		used: win.used ?? detail?.used,
		limit: win.limit ?? detail?.limit,
		remaining: win.remaining ?? detail?.remaining,
		resetAt: win.resetAt ?? win.resetTime ?? detail?.resetAt ?? detail?.resetTime,
	};
}

/** 解析 Code API 频率限制（body.limits）：优先精确匹配 5h 窗口（300 分钟），找不到取时长最短窗口兜底 */
export function parseCodeLimitsSlot(limits: KimiCodeUsageWindow[] | undefined): QuotaSlot | undefined {
	if (!limits || limits.length === 0) return undefined;

	const validLimits = limits.map(normalizeCodeLimitWindow).filter(w => getCodePercent(w) !== undefined);
	// 精确匹配数值有效的 5h 窗口（duration=300 + 分钟单位，兼容 TIME_UNIT_MINUTE / MINUTE 两种写法）
	const fiveHour = validLimits.find(w =>
		w.duration === 300 && (w.timeUnit === 'TIME_UNIT_MINUTE' || w.timeUnit === 'MINUTE'));
	// 兜底：按换算后的分钟数升序取最短的有效窗口
	const shortest = [...validLimits].sort((a, b) => codeWindowMinutes(a) - codeWindowMinutes(b))[0];
	const win = fiveHour ?? shortest;
	if (!win) return undefined;

	return {
		label: `${KIMI_SLOT_LABELS.WINDOW} (${formatCodeWindowLabel(win)})`,
		percent: calcCodePercent(win),
		used: getDerivedCodeUsed(win),
		limit: toFiniteNumber(win.limit),
		resetsAt: toResetTimestamp(win.resetAt),
	};
}

/**
 * Code API 路径拉取（静态 API Key，sk- 前缀）
 * 接口: 并行请求 GET {KIMI_CODE_API_BASE}/coding/v1/usages 与 /coding/v1/me
 * 鉴权: 仅 Bearer 静态 Key，Key 永不过期
 * 产出: 旧 limits 主选 + 新 usages.limit_5h 回退；月度比例池与会员等级可选；不展示旧 usage/limit_7d 周字段
 */
async function fetchViaCodeApi(apiKey: string, endpoint?: string, logger?: ProviderLogger): Promise<KimiServiceData> {
	let body: KimiCodeUsagesResponse;
	let level: string | undefined;
	const base = resolveKimiCodeApiBase(endpoint);
	const headers = { 'Authorization': `Bearer ${apiKey}` };
	try {
		// getJson 自带 Accept: application/json 头，此处仅需补 Authorization；会员请求失败不阻断配额展示
		const usagesRequest = getJson<KimiCodeUsagesResponse>(
			`${base}/coding/v1/usages`,
			headers,
			15000,
			undefined,
			logger,
		);
		const cacheKey = membershipCacheKey(base, apiKey);
		const cached = membershipCache.get(cacheKey);
		const cacheFresh = cached !== undefined && Date.now() - cached.at < MEMBERSHIP_CACHE_TTL_MS;
		const levelRequest = cacheFresh
			? Promise.resolve(cached?.level)
			: getJson<KimiCodeMeResponse>(
				`${base}/coding/v1/me`,
				headers,
				15000,
				undefined,
				logger,
			).then(value => {
				const level = parseMembershipLevel(value);
				membershipCache.set(cacheKey, { level, at: Date.now() });
				return level;
			}).catch((err: unknown) => {
				logger?.log(`[kimi] fetch membership level failed: ${safeErrorMessage(err)}`);
				return undefined;
			});
		[body, level] = await Promise.all([usagesRequest, levelRequest]);
	} catch (err) {
		if (err instanceof Error && (err as HttpError).statusCode === 401) {
			throw new Error('Kimi Code API Key 无效：请检查 Kimi Code 控制台中的 Key 是否正确');
		}
		throw err;
	}

	// 旧计数窗口保持主选，避免同一响应中 ratio 精度差异改变既有显示口径
	const ratioPools = body?.usages;
	const legacyWindowSlot = parseCodeLimitsSlot(body?.limits);
	const windowSlot = legacyWindowSlot
		?? parseCodeRatioSlot(ratioPools?.limit_5h, `${KIMI_SLOT_LABELS.WINDOW} (5hour)`);
	// Kimi 当前只保留 5h 与月度额度；旧 usage 与 limit_7d 周字段不再用于展示。
	const monthTotalSlot = parseKimiMonthlySlot(
		ratioPools?.limit_month_total,
		ratioPools?.limit_month_code,
		KIMI_SLOT_LABELS.MONTH_TOTAL,
	);
	const slots: QuotaSlot[] = [];
	if (windowSlot) slots.push(windowSlot);
	if (monthTotalSlot) slots.push(monthTotalSlot);

	// 全部窗口均缺失或无效说明响应结构异常，抛错让 UI 显式提示而非展示空卡片
	if (slots.length === 0) {
		throw new Error('Kimi Code 接口响应结构异常：未包含 usage/limits/usages 配额数据');
	}

	return {
		id: 'kimi',
		name: 'Kimi',
		kind: 'kimi',
		slots,
		level,
		extraUsage: parseBoosterWallet(body),
		quotaConflictHint: detectKimiQuotaConflict(body, legacyWindowSlot),
		updatedAt: Date.now(),
	};
}

/** 判断旧计数与 ratio 是否描述同一重置周期且百分比差异明显；仅做弱提示，不改变旧计数优先口径。 */
function detectKimiQuotaConflict(
	body: KimiCodeUsagesResponse | undefined,
	legacyWindow: QuotaSlot | undefined,
): string | undefined {
	const conflicts: string[] = [];
	const ratioPools = body?.usages;
	const sameReset = (a: number | undefined, b: number | undefined): boolean => {
		if (a === undefined || b === undefined) return true;
		return Math.abs(a - b) <= 2000;
	};
	const isConflict = (counted: QuotaSlot | undefined, ratio: QuotaSlot | undefined): boolean => {
		if (!counted || !ratio) return false;
		if (!sameReset(counted.resetsAt, ratio.resetsAt)) return false;
		return Math.abs(counted.percent - ratio.percent) >= 10;
	};

	if (isConflict(legacyWindow, parseCodeRatioSlot(ratioPools?.limit_5h, 'ratio'))) {
		conflicts.push('5 小时');
	}
	if (conflicts.length === 0) return undefined;
	return `计数窗口与比例池在 ${conflicts.join('、')} 窗口差异较大；当前仍显示旧计数口径。`;
}

// ========== Provider 实现 ==========

export const kimiProvider: QuotaProvider = {
	kind: 'kimi',
	async fetch(apiKey, endpoint, logger): Promise<KimiServiceData> {
		const normalizedApiKey = typeof apiKey === 'string' ? apiKey.trim() : '';
		// 单路径路由：仅接受 Kimi Code API Key（sk- 前缀）；
		// 其他任意凭证（如网页 JWT Token）均为已废弃的 kimi-auth 网页鉴权，直接抛引导错误，不发起请求
		if (!isKimiCodeApiKey(normalizedApiKey)) {
			throw new Error(KIMI_WEB_CREDENTIAL_ERROR);
		}
		return fetchViaCodeApi(normalizedApiKey, endpoint, logger);
	},
};
