import { URL } from 'url';
import { createHash } from 'crypto';
import { workspace } from 'vscode';
import { DetailProvider, ProviderLogger, QuotaProvider, safeErrorMessage } from '../types';
import { QuotaSlot, UsagePoint } from '../../core/types';
import { getJson } from '../../core/fetch';
import type { HttpError } from '../../core/fetch';
import { ServiceData } from '../../core/types';
import { GLM_SLOT_LABELS } from './constants';
import { GlmCreditsPackInfo, GlmCreditsPackOrderInfo, GlmMcpUsageDetail, GlmResetCardInfo, GlmResetCardItemInfo, GlmServiceData, GlmSubscriptionInfo, ModelUsageData, ToolUsageData, TimeRange } from './types';

// ========== 原始数据接口定义 ==========

/** 用量统计 - 限额项；新版积分制套餐会返回 CREDIT_LIMIT，未知类型只允许跳过单条，不允许拖垮整体解析。 */
interface RawLimit {
	type: 'TOKENS_LIMIT' | 'CREDIT_LIMIT' | 'TIME_LIMIT' | (string & {});
	unit: number;
	number: number;
	percentage?: number;
	nextResetTime: number;
	// TIME_LIMIT / CREDIT_LIMIT 可能带绝对计数；注意 usage 是上限，currentValue 是已用。
	usage?: number;
	currentValue?: number;
	remaining?: number;
	usageDetails?: { modelCode: string; usage: number }[];
}

/** 用量统计 data 层；套餐名在新旧响应里可能落在不同字段。 */
interface RawQuotaData {
	limits?: RawLimit[];
	level?: string;
	planName?: string;
	plan?: string;
	plan_type?: string;
	packageName?: string;
}

/** 用量统计 - 根响应 */
interface QuotaLimitResponse {
	code: number;
	msg: string;
	data?: RawQuotaData;
	success: boolean;
}

/** 模型用量 - 根响应 */
interface ModelUsageResponse {
	code: number;
	msg: string;
	data?: {
		x_time: string[];
		modelCallCount: (number | null)[];
		tokensUsage: (number | null)[];
		totalUsage: {
			totalModelCallCount: number;
			totalTokensUsage: number;
			modelSummaryList: { modelName: string; totalTokens: number; sortOrder: number }[];
		};
		modelDataList: {
			modelName: string;
			sortOrder: number;
			tokensUsage: (number | null)[];
			totalTokens: number;
		}[];
		granularity: string;
	};
	success: boolean;
}

/** 工具用量 - 根响应 */
interface ToolUsageResponse {
	code: number;
	msg: string;
	data?: {
		x_time: string[];
		networkSearchCount: (number | null)[];
		webReadMcpCount: (number | null)[];
		zreadMcpCount: (number | null)[];
		totalUsage: {
			totalNetworkSearchCount: number;
			totalWebReadMcpCount: number;
			totalZreadMcpCount: number;
			totalSearchMcpCount: number;
			toolDetails: { modelName: string; totalUsageCount: number }[];
			toolSummaryList: { toolCode: string; toolName: string; totalUsageCount: number; sortOrder: number }[];
		};
		toolDataList: {
			toolCode: string;
			toolName: string;
			sortOrder: number;
			usageCount: (number | null)[];
			totalUsageCount: number;
		}[];
		granularity: string;
	};
	success: boolean;
}

/** 套餐订阅 - 单项 */
interface SubscriptionItem {
	id: string;
	productName: string;
	status: string;
	inCurrentPeriod: boolean;
	nextRenewTime: string;
}

/** 套餐订阅 - 根响应 */
interface SubscriptionResponse {
	code: number;
	msg: string;
	data?: SubscriptionItem[];
	success: boolean;
}

/** 重置卡 - 单项；available=false 表示已用或过期。 */
interface ResetCardItem {
	expireTime?: string;
	available?: boolean;
}

/** 重置卡 - 根响应；customerId 可能超出 JS 安全整数，这里不读取。 */
interface ResetCardsResponse {
	code: number;
	msg: string;
	data?: {
		targetType?: string;
		lastFiveHourResetTime?: string;
		lastWeekResetTime?: string;
		fiveHourResets?: ResetCardItem[];
		weekResets?: ResetCardItem[];
	};
	success: boolean;
}

/** 加油包余额 - 根响应。 */
interface CreditsPackRemainingResponse {
	code: number;
	msg: string;
	data?: {
		remainingPercent?: unknown;
		totalBalance?: unknown;
		totalMagnitude?: unknown;
		packageCount?: unknown;
		unusedPackCount?: unknown;
		nearestExpireTime?: unknown;
	};
	success: boolean;
}

/** 加油包订单 - 单项。 */
interface CreditsPackOrderItem {
	orderId?: string;
	productName?: string;
	totalQuota?: unknown;
	usedQuota?: unknown;
	effectiveTime?: string;
	expireTime?: string;
	inUse?: boolean;
	displayStatus?: string | null;
	refundable?: boolean;
}

/** 加油包订单 - 根响应；ACTIVE/HISTORY 均按数组容错解析。 */
interface CreditsPackOrdersResponse {
	code: number;
	msg: string;
	data?: unknown;
	success: boolean;
}

/** 数值序列：真实接口常返回字符串数字或 null。 */
type CreditNumericArray = (number | string | null)[];

interface CreditMetricValue {
	value?: unknown;
	trend?: unknown;
}

interface CreditModelEntry {
	modelName?: string;
	modelCode?: string;
	sortOrder?: number;
	totalTokens?: unknown;
	totalCredits?: unknown;
	tokensUsage?: CreditNumericArray;
	creditsUsage?: CreditNumericArray;
	totalCreditsUsage?: CreditNumericArray;
	totalTokensUsage?: CreditNumericArray;
	inputCreditsUsage?: CreditNumericArray;
	cachedInputCreditsUsage?: CreditNumericArray;
	uncachedInputCreditsUsage?: CreditNumericArray;
	outputCreditsUsage?: CreditNumericArray;
	inputTokensUsage?: CreditNumericArray;
	cachedInputTokensUsage?: CreditNumericArray;
	uncachedInputTokensUsage?: CreditNumericArray;
	outputTokensUsage?: CreditNumericArray;
}

interface CreditModelContainer {
	xTime?: string[];
	x_time?: string[];
	periodTypes?: string[];
	totalUsage?: { totalTokens?: unknown; totalCredits?: unknown; totalModelCallCount?: unknown };
	modelDataList?: CreditModelEntry[];
	modelSummaryList?: { modelName?: string; modelCode?: string; sortOrder?: number; totalTokens?: unknown; totalCredits?: unknown }[];
}

interface CreditMcpEntry {
	toolCode?: string;
	toolName?: string;
	sortOrder?: number;
	totalUsageCount?: unknown;
	totalCredits?: unknown;
	creditsUsage?: CreditNumericArray;
	mcpCallCount?: CreditNumericArray;
	usageCount?: CreditNumericArray;
}

interface CreditMcpContainer {
	xTime?: string[];
	x_time?: string[];
	periodTypes?: string[];
	creditsUsage?: CreditNumericArray;
	mcpCallCount?: CreditNumericArray;
	totalUsage?: { totalCredits?: unknown; totalMcpCalls?: unknown; totalMcpCallCount?: unknown };
	mcpDataList?: CreditMcpEntry[];
	mcpSummaryList?: { toolCode?: string; toolName?: string; sortOrder?: number; totalUsageCount?: unknown; totalCredits?: unknown }[];
}

/** 新 credit-usage 用量详情 - 宽容结构；字段缺失时回落旧 model/tool 接口。 */
interface CreditUsageDetailResponse {
	code: number;
	msg: string;
	data?: {
		/** 兼容早期探测到的扁平结构；现行线上返回优先使用 modelUsage/mcpUsage 嵌套。 */
		x_time?: string[];
		tokensUsage?: CreditNumericArray;
		creditsUsage?: CreditNumericArray;
		modelCallCount?: CreditNumericArray;
		mcpCallCount?: CreditNumericArray;
		modelSummaryList?: CreditModelContainer['modelSummaryList'];
		toolSummaryList?: CreditMcpContainer['mcpSummaryList'];
		modelDataList?: CreditModelEntry[];
		toolDataList?: CreditMcpEntry[];
		totalUsage?: { totalTokensUsage?: unknown; totalCreditsUsage?: unknown; totalModelCallCount?: unknown; totalMcpCallCount?: unknown; cacheHitRate?: unknown; avgCredits?: unknown };
		modelUsage?: CreditModelContainer;
		mcpUsage?: CreditMcpContainer;
		summary?: Record<string, CreditMetricValue | unknown>;
		granularity?: string;
		timezone?: string;
	};
	success: boolean;
}

// ========== 工具函数（导出供外部使用）==========

/** 从 URL 提取域名 */
export function extractDomain(url: string): string {
	try {
		const u = new URL(url);
		return `${u.protocol}//${u.host}`;
	} catch {
		return GLM_DEFAULT_ENDPOINT;
	}
}

const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;

function pad2(n: number): string {
	return String(n).padStart(2, '0');
}

/** GLM monitor 接口按 Asia/Shanghai 解释请求边界与 x_time；中国标准时固定 UTC+8，无夏令时。 */
function formatShanghaiDateTime(ms: number): string {
	const d = new Date(ms + SHANGHAI_OFFSET_MS);
	return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}:${pad2(d.getUTCSeconds())}`;
}

/** 把 GLM 返回的 yyyy-MM-dd[ HH:mm:ss] 字符串按东八区解析为毫秒时间戳。 */
function parseGlmDateTime(value: string): number | undefined {
	const text = String(value ?? '').trim();
	const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(text);
	if (m) {
		const wall = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] ?? 0), Number(m[5] ?? 0), Number(m[6] ?? 0));
		return wall - SHANGHAI_OFFSET_MS;
	}
	const parsed = Date.parse(text);
	return Number.isFinite(parsed) ? parsed : undefined;
}

/** 构建时间范围查询参数（固定 GLM 的 Asia/Shanghai 口径，避免本机时区错位）。 */
export function buildTimeRangeQuery(days: number, now = Date.now()): string {
	const shanghaiNow = new Date(now + SHANGHAI_OFFSET_MS);
	const startWall = Date.UTC(shanghaiNow.getUTCFullYear(), shanghaiNow.getUTCMonth(), shanghaiNow.getUTCDate() - days + 1, 0, 0, 0);
	const endWall = Date.UTC(shanghaiNow.getUTCFullYear(), shanghaiNow.getUTCMonth(), shanghaiNow.getUTCDate(), 23, 59, 59);
	const qs = `?startTime=${encodeURIComponent(formatShanghaiDateTime(startWall - SHANGHAI_OFFSET_MS))}&endTime=${encodeURIComponent(formatShanghaiDateTime(endWall - SHANGHAI_OFFSET_MS))}`;
	return qs;
}

/** 天数转换为 TimeRange */
export function daysToRange(days: number): TimeRange {
	if (days <= 1) { return 'day'; }
	if (days <= 7) { return 'week'; }
	return 'month';
}

// ========== 数据解析 ==========

/**
 * 解析用量统计限额
 * 根据 type/unit/number 字段判断配额类型，不依赖数组顺序：
 * - TOKENS_LIMIT / CREDIT_LIMIT, unit=3, number=5 → 5 小时窗口
 * - TOKENS_LIMIT / CREDIT_LIMIT, unit=6, number=1 → 每周窗口
 * - TIME_LIMIT → MCP 每月额度；新版积分制套餐使用 CREDIT_LIMIT，字段语义相同。
 */
export const GLM_DEFAULT_ENDPOINT = 'https://open.bigmodel.cn';

// 进程内运行时缓存：不落盘、不进入日志，只用于减少未文档化接口的重复探测。
const quotaPlanTypeCache = new Map<string, { planType: 1; at: number }>();
const creditUsageNegativeCache = new Map<string, number>();
const creditUsageDisabledCache = new Map<string, number>();
const QUOTA_PLAN_TYPE_TTL_MS = 24 * 60 * 60 * 1000;
const CREDIT_USAGE_NEGATIVE_TTL_MS = 10 * 60 * 1000;
const CREDIT_USAGE_DISABLED_TTL_MS = 24 * 60 * 60 * 1000;

function authCacheKey(headers: Record<string, string>, base = GLM_DEFAULT_ENDPOINT): string {
	return createHash('sha256').update(`${base}\n${headers.Authorization ?? ''}`).digest('hex');
}

/** 重置数据/移除服务时清理 GLM 进程内探测缓存；不写磁盘、不涉及 Secret。 */
export function clearGlmRuntimeCaches(): void {
	quotaPlanTypeCache.clear();
	creditUsageNegativeCache.clear();
	creditUsageDisabledCache.clear();
}

/** 可选的新组织账号上下文；只有两个 ID 都填写时才附加，避免半套组织头导致空 data。 */
function buildGlmHeaders(apiKey: string): Record<string, string> {
	const headers: Record<string, string> = { 'Authorization': `Bearer ${apiKey.trim()}` };
	const config = workspace.getConfiguration('aiQuotaDashboard');
	const organizationId = String(config.get<string>('glmOrganizationId', '') ?? '').trim();
	const projectId = String(config.get<string>('glmProjectId', '') ?? '').trim();
	if (organizationId && projectId) {
		headers['Bigmodel-Organization'] = organizationId;
		headers['Bigmodel-Project'] = projectId;
	}
	return headers;
}

function isCreditUsageDisabled(headers: Record<string, string>, base: string): boolean {
	const at = creditUsageDisabledCache.get(authCacheKey(headers, base));
	return at !== undefined && Date.now() - at < CREDIT_USAGE_DISABLED_TTL_MS;
}

type GlmLimitKind = 'tokens' | 'credits' | 'time' | 'unknown';
type GlmLimitWindow = 'five-hour' | 'weekly' | 'monthly-tools' | 'unknown';

interface GlmLimitClassification {
	kind: GlmLimitKind;
	window: GlmLimitWindow;
	tokenLike: boolean;
}

function classifyLimitKind(type: string): GlmLimitKind {
	const normalized = type.trim().toUpperCase();
	if (normalized === 'TOKENS_LIMIT') { return 'tokens'; }
	if (normalized === 'CREDIT_LIMIT') { return 'credits'; }
	if (normalized === 'TIME_LIMIT') { return 'time'; }
	return 'unknown';
}

function classifyGlmLimit(item: RawLimit): GlmLimitClassification {
	const kind = classifyLimitKind(item.type);
	if (kind === 'time') {
		return { kind, window: 'monthly-tools', tokenLike: false };
	}
	if (kind === 'tokens' || kind === 'credits') {
		const window: GlmLimitWindow =
			item.unit === 3 && item.number === 5 ? 'five-hour'
				: item.unit === 6 && item.number === 1 ? 'weekly'
					: 'unknown';
		return { kind, window, tokenLike: true };
	}
	return { kind, window: 'unknown', tokenLike: false };
}

function getGlmQuotaLabel(item: RawLimit, cls: GlmLimitClassification = classifyGlmLimit(item)): string {
	if (cls.window === 'five-hour') {
		return cls.kind === 'credits' ? GLM_SLOT_LABELS.FIVE_HOUR_CREDITS : GLM_SLOT_LABELS.FIVE_HOUR;
	}
	if (cls.window === 'weekly') {
		return cls.kind === 'credits' ? GLM_SLOT_LABELS.WEEKLY_CREDITS : GLM_SLOT_LABELS.WEEKLY;
	}
	if (cls.window === 'monthly-tools') {
		return GLM_SLOT_LABELS.MCP_MONTHLY;
	}
	if (cls.tokenLike) {
		const unitLabel = getTimeUnitLabel(item.unit);
		const prefix = cls.kind === 'credits' ? '积分额度' : '额度';
		return unitLabel ? `${prefix} (${item.number}${unitLabel})` : prefix;
	}
	return '未知额度';
}

function getTimeUnitLabel(unit: number): string {
	switch (unit) {
		case 3: return '小时';
		case 5: return '月';
		case 6: return '周';
		default: return '';
	}
}

function toFiniteNumber(value: unknown): number | undefined {
	if (typeof value === 'number') { return Number.isFinite(value) ? value : undefined; }
	if (typeof value === 'string' && value.trim() !== '') {
		const n = Number(value);
		return Number.isFinite(n) ? n : undefined;
	}
	return undefined;
}

/** 把百分比规范化为 [0,100] 的有限数，NaN/null/undefined 归 0 */
function clampPercent(value: number | undefined | null): number {
	const n = toFiniteNumber(value);
	if (n === undefined) { return 0; }
	return Math.max(0, Math.min(100, n));
}

/** percentage 缺失时，用 currentValue/usage 兜底；usage 是窗口上限，currentValue 是已用。 */
function resolveLimitPercent(item: RawLimit): number | undefined {
	const explicit = toFiniteNumber(item.percentage);
	if (explicit !== undefined) { return clampPercent(explicit); }
	const usage = toFiniteNumber(item.usage);
	const current = toFiniteNumber(item.currentValue);
	if (usage !== undefined && usage > 0 && current !== undefined) {
		return clampPercent((current / usage) * 100);
	}
	return undefined;
}

function resolveLimitCounters(item: RawLimit, cls: GlmLimitClassification): Pick<QuotaSlot, 'used' | 'limit'> {
	if (cls.kind === 'time' || cls.tokenLike) {
		const used = toFiniteNumber(item.currentValue);
		const limit = toFiniteNumber(item.usage);
		if (used !== undefined || limit !== undefined) {
			return { used, limit };
		}
	}
	return { used: undefined, limit: undefined };
}

/** 校验时间戳并防御性转换：GLM 接口 nextResetTime 单位不稳定（历史为秒，现为毫秒），
 * 小于 1e12 视为秒级时间戳统一转毫秒，非法值返回 undefined */
export function sanitizeTimestamp(value: number | undefined | null): number | undefined {
	if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) { return undefined; }
	return value < 1e12 ? value * 1000 : value;
}

function isNonEmptyString(value: unknown): value is string {
	return typeof value === 'string' && value.trim().length > 0;
}

/** 套餐档位/名称 fallback：level 优先，兼容新版 planName/plan/plan_type/packageName。 */
function pickPlanLabel(raw: RawQuotaData): string | undefined {
	const candidates = [raw.level, raw.planName, raw.plan, raw.plan_type, raw.packageName];
	const hit = candidates.find(isNonEmptyString);
	return hit?.trim();
}

export function parseLimits(raw: RawQuotaData): { slots: QuotaSlot[]; level?: string } {
	const limits = Array.isArray(raw.limits) ? raw.limits : [];
	const slots: QuotaSlot[] = [];

	for (const item of limits) {
		if (!item || typeof item !== 'object') { continue; }
		const cls = classifyGlmLimit(item);
		// 未知 limit type 只跳过该条；上游新增窗口编码时，token/credit 未知 unit 仍以通用文案保留可见。
		if (cls.kind === 'unknown') { continue; }
		const percent = resolveLimitPercent(item);
		// 使用率无法确定时跳过该槽，不能把缺失数据伪装成完全未使用的 0%。
		if (percent === undefined) { continue; }
		slots.push({
			label: getGlmQuotaLabel(item, cls),
			percent,
			...resolveLimitCounters(item, cls),
			unit: cls.kind === 'credits' ? 'credits' : cls.kind === 'time' ? 'calls' : 'tokens',
			resetsAt: sanitizeTimestamp(item.nextResetTime),
		});
	}
	return { slots, level: pickPlanLabel(raw) };
}

/** 提取 quota/limit 自带的 MCP 分项；旧 tool-usage 为空时用于卡片/状态栏补位。 */
export function parseMcpUsageDetails(raw: RawQuotaData | undefined): GlmMcpUsageDetail[] | undefined {
	const timeLimit = raw?.limits?.find(item => item && item.type === 'TIME_LIMIT');
	const details = timeLimit?.usageDetails;
	if (!Array.isArray(details) || details.length === 0) { return undefined; }
	return details
		.map(item => ({
			toolCode: isNonEmptyString(item?.modelCode) ? item.modelCode.trim() : 'unknown',
			usage: toFiniteNumber(item?.usage) ?? 0,
		}))
		.filter(item => item.usage > 0 || item.toolCode !== 'unknown');
}

/**
 * 解析套餐订阅信息
 * 从 data 数组中找 inCurrentPeriod === true 的项，返回 nextRenewTime
 */
export function parseSubscription(raw: SubscriptionResponse): string | undefined {
	const info = parseSubscriptionInfo(raw);
	return info?.nextRenewTime;
}

/** 解析当前订阅摘要；保留 productName/status，便于状态栏和卡片完善信息。 */
export function parseSubscriptionInfo(raw: SubscriptionResponse): GlmSubscriptionInfo | undefined {
	if (raw.code !== 200 || !raw.success || !Array.isArray(raw.data) || raw.data.length === 0) {
		return undefined;
	}
	const active = raw.data.find(item => item.inCurrentPeriod) ?? raw.data[0];
	if (!active) { return undefined; }
	const nextRenewTime = active.nextRenewTime && !isNaN(new Date(active.nextRenewTime).getTime())
		? active.nextRenewTime
		: undefined;
	return {
		productName: isNonEmptyString(active.productName) ? active.productName.trim() : undefined,
		status: isNonEmptyString(active.status) ? active.status.trim() : undefined,
		nextRenewTime,
	};
}

function availableResetCount(items: ResetCardItem[] | undefined): number {
	return (items ?? []).filter(item => item && item.available === true).length;
}

/** 可用重置卡按 expireTime 字典序取最近有效期；接口固定为 yyyy-MM-dd HH:mm:ss 时字典序即时间序。 */
function nearestResetExpiry(items: ResetCardItem[] | undefined): string | undefined {
	return availableResetItems(items)[0]?.expireTime;
}

function availableResetItems(items: ResetCardItem[] | undefined): GlmResetCardItemInfo[] {
	return (items ?? [])
		.filter(item => item && item.available === true)
		.map(item => ({
			expireTime: isNonEmptyString(item.expireTime) ? item.expireTime.trim() : undefined,
		}))
		.sort((a, b) => String(a.expireTime ?? '').localeCompare(String(b.expireTime ?? '')));
}

/** 解析重置卡库存；只读展示，不触发 POST use。 */
export function parseResetCards(raw: ResetCardsResponse): GlmResetCardInfo | undefined {
	if (raw.code !== 200 || !raw.success || !raw.data) { return undefined; }
	const data = raw.data;
	return {
		fiveHourAvailable: availableResetCount(data.fiveHourResets),
		weekAvailable: availableResetCount(data.weekResets),
		fiveHourCards: availableResetItems(data.fiveHourResets),
		weekCards: availableResetItems(data.weekResets),
		fiveHourNearestExpiry: nearestResetExpiry(data.fiveHourResets),
		weekNearestExpiry: nearestResetExpiry(data.weekResets),
		lastFiveHourResetTime: isNonEmptyString(data.lastFiveHourResetTime) ? data.lastFiveHourResetTime.trim() : undefined,
		lastWeekResetTime: isNonEmptyString(data.lastWeekResetTime) ? data.lastWeekResetTime.trim() : undefined,
	};
}

/** 解析加油包余额；无包时返回 0 计数而不是错误。 */
export function parseCreditsPackBalance(raw: CreditsPackRemainingResponse): GlmCreditsPackInfo | undefined {
	if (raw.code !== 200 || !raw.success || !raw.data) { return undefined; }
	const data = raw.data;
	const remaining = toFiniteNumber(data.totalBalance);
	const total = toFiniteNumber(data.totalMagnitude);
	const packs = toFiniteNumber(data.packageCount);
	const unusedPacks = toFiniteNumber(data.unusedPackCount);
	const nearestRaw = toFiniteNumber(data.nearestExpireTime);
	const nearestExpireTime = nearestRaw === undefined ? undefined : sanitizeTimestamp(nearestRaw);
	if (remaining === undefined && total === undefined && packs === undefined && unusedPacks === undefined && nearestExpireTime === undefined) {
		return undefined;
	}
	return { remaining, total, packs, unusedPacks, nearestExpireTime };
}

/** 解析加油包订单；tab=ACTIVE/HISTORY 都由调用方控制。 */
export function parseCreditsPackOrders(raw: CreditsPackOrdersResponse): GlmCreditsPackOrderInfo[] | undefined {
	if (raw.code !== 200 || !raw.success || !Array.isArray(raw.data)) { return undefined; }
	return raw.data
		.filter((item): item is CreditsPackOrderItem => Boolean(item) && typeof item === 'object')
		.map(item => ({
			orderId: isNonEmptyString(item.orderId) ? item.orderId.trim() : undefined,
			productName: isNonEmptyString(item.productName) ? item.productName.trim() : undefined,
			totalQuota: toFiniteNumber(item.totalQuota),
			usedQuota: toFiniteNumber(item.usedQuota),
			effectiveTime: isNonEmptyString(item.effectiveTime) ? item.effectiveTime.trim() : undefined,
			expireTime: isNonEmptyString(item.expireTime) ? item.expireTime.trim() : undefined,
			inUse: item.inUse === true,
			refundable: item.refundable === true,
		}));
}

/** 解析模型用量数据 */
export function parseModelUsage(raw: NonNullable<ModelUsageResponse['data']>): ModelUsageData {
	const xs = raw.x_time || [];
	const tokens = raw.tokensUsage || [];
	const calls = raw.modelCallCount || [];

	// 构建历史数据点
	const history: UsagePoint[] = [];
	for (let i = 0; i < xs.length; i++) {
		const ts = parseGlmDateTime(xs[i]);
		if (ts === undefined) {
			continue;
		}
		history.push({
			at: ts,
			tokens: tokens[i] ?? undefined,
			calls: calls[i] ?? undefined,
		});
	}

	return {
		totalTokens: raw.totalUsage?.totalTokensUsage ?? 0,
		totalCalls: raw.totalUsage?.totalModelCallCount ?? 0,
		modelSummary: raw.totalUsage?.modelSummaryList ?? [],
		history,
		modelSeries: raw.modelDataList?.map(m => ({
			modelName: m.modelName,
			tokensUsage: m.tokensUsage,
			totalTokens: m.totalTokens,
		})) ?? [],
		xTime: xs,
	};
}

/** 解析工具用量数据 */
function parseToolUsage(raw: NonNullable<ToolUsageResponse['data']>): ToolUsageData {
	const xs = raw.x_time || [];
	const network = raw.networkSearchCount || [];
	const webRead = raw.webReadMcpCount || [];
	const zread = raw.zreadMcpCount || [];

	// 构建历史数据点 - 用 calls 字段存总工具调用次数
	const history: UsagePoint[] = [];
	for (let i = 0; i < xs.length; i++) {
		const ts = parseGlmDateTime(xs[i]);
		if (ts === undefined) {
			continue;
		}
		history.push({
			at: ts,
			calls: (network[i] ?? 0) + (webRead[i] ?? 0) + (zread[i] ?? 0),
		});
	}

	return {
		totalNetworkSearch: raw.totalUsage?.totalNetworkSearchCount ?? 0,
		totalWebRead: raw.totalUsage?.totalWebReadMcpCount ?? 0,
		totalZread: raw.totalUsage?.totalZreadMcpCount ?? 0,
		toolSummary: raw.totalUsage?.toolSummaryList ?? [],
		history,
		toolSeries: raw.toolDataList?.map(t => ({
			toolCode: t.toolCode,
			toolName: t.toolName,
			usageCount: t.usageCount,
			totalUsageCount: t.totalUsageCount,
		})) ?? [],
		xTime: xs,
	};
}

// ========== credit-usage（V3 积分口径，旧接口 fallback）=========

function firstFiniteNumber(...values: unknown[]): number | undefined {
	for (const value of values) {
		const n = toFiniteNumber(value);
		if (n !== undefined) { return n; }
	}
	return undefined;
}

function sumSeries(values: CreditNumericArray | undefined): number | undefined {
	if (!values || values.length === 0) { return undefined; }
	let sum = 0;
	let seen = false;
	for (const value of values) {
		const n = toFiniteNumber(value);
		if (n !== undefined) { sum += n; seen = true; }
	}
	return seen ? sum : undefined;
}

function firstArray(...values: Array<CreditNumericArray | undefined>): CreditNumericArray | undefined {
	return values.find(value => Array.isArray(value) && value.length > 0);
}

function sumArrays(length: number, ...values: Array<CreditNumericArray | undefined>): CreditNumericArray {
	const out: CreditNumericArray = [];
	for (let i = 0; i < length; i++) {
		let sum = 0;
		let seen = false;
		for (const arr of values) {
			const n = arr ? toFiniteNumber(arr[i]) : undefined;
			if (n !== undefined) { sum += n; seen = true; }
		}
		out.push(seen ? sum : null);
	}
	return out;
}

function summaryMetric(summary: Record<string, CreditMetricValue | unknown> | undefined, key: string): number | undefined {
	const item = summary?.[key];
	if (item && typeof item === 'object' && !Array.isArray(item)) {
		return toFiniteNumber((item as CreditMetricValue).value);
	}
	return toFiniteNumber(item);
}

function normalizeSeries(values: CreditNumericArray | undefined): (number | null)[] {
	return (values ?? []).map(value => toFiniteNumber(value) ?? null);
}

function modelCreditSeries(entry: CreditModelEntry, xsLength: number): CreditNumericArray {
	return firstArray(
		entry.totalCreditsUsage,
		entry.creditsUsage,
		xsLength > 0 ? sumArrays(xsLength, entry.inputCreditsUsage, entry.outputCreditsUsage) : undefined,
		entry.totalTokensUsage,
		entry.tokensUsage,
	) ?? [];
}

/** 新积分模型详情：有 credits 口径才接管，否则返回 undefined 走旧接口。 */
function parseCreditModelUsage(raw: CreditUsageDetailResponse['data']): ModelUsageData | undefined {
	if (!raw) { return undefined; }
	const container = raw.modelUsage;
	const xs = container?.xTime ?? container?.x_time ?? raw.x_time ?? [];
	const entries = container?.modelDataList ?? raw.modelDataList ?? [];
	const summaryList = container?.modelSummaryList ?? raw.modelSummaryList ?? [];
	const totalCredits = firstFiniteNumber(
		summaryMetric(raw.summary, 'totalCredits'),
		container?.totalUsage?.totalCredits,
		raw.totalUsage?.totalCreditsUsage,
		sumSeries(raw.creditsUsage),
	);
	const totalTokens = firstFiniteNumber(
		container?.totalUsage?.totalTokens,
		raw.totalUsage?.totalTokensUsage,
		totalCredits,
		sumSeries(raw.tokensUsage),
	);
	const isCredits = container !== undefined
		|| (raw.creditsUsage?.length ?? 0) > 0
		|| totalCredits !== undefined
		|| summaryMetric(raw.summary, 'totalCredits') !== undefined;
	if (!isCredits) { return undefined; }

	const seriesList = entries.map(entry => modelCreditSeries(entry, xs.length));
	const aggregate: CreditNumericArray = xs.map((_, index) => {
		let sum = 0;
		let seen = false;
		for (const series of seriesList) {
			const n = toFiniteNumber(series[index]);
			if (n !== undefined) { sum += n; seen = true; }
		}
		if (!seen) {
			const legacy = toFiniteNumber(raw.creditsUsage?.[index]);
			if (legacy !== undefined) { return legacy; }
		}
		return seen ? sum : null;
	});

	const history: UsagePoint[] = [];
	for (let i = 0; i < xs.length; i++) {
		const at = parseGlmDateTime(xs[i]);
		if (at === undefined) { continue; }
		history.push({
			at,
			tokens: toFiniteNumber(aggregate[i]) ?? undefined,
			calls: toFiniteNumber(raw.modelCallCount?.[i]) ?? undefined,
		});
	}

	const totalValue = totalCredits ?? totalTokens ?? 0;
	return {
		unit: 'credits',
		totalTokens: totalValue,
		totalCredits: totalValue,
		cacheHitRate: summaryMetric(raw.summary, 'cacheHitRate') ?? toFiniteNumber(raw.totalUsage?.cacheHitRate),
		avgCredits: summaryMetric(raw.summary, 'averageDailyCredits') ?? summaryMetric(raw.summary, 'avgCredits') ?? toFiniteNumber(raw.totalUsage?.avgCredits),
		totalCalls: firstFiniteNumber(container?.totalUsage?.totalModelCallCount, raw.totalUsage?.totalModelCallCount) ?? 0,
		modelSummary: summaryList.map(m => {
			const value = firstFiniteNumber(m.totalCredits, m.totalTokens) ?? 0;
			return { modelName: String(m.modelName ?? m.modelCode ?? '未知模型'), totalTokens: value, sortOrder: toFiniteNumber(m.sortOrder) ?? 0 };
		}),
		history,
		modelSeries: entries.map((entry, index) => {
			const arr = seriesList[index];
			return {
				modelName: String(entry.modelName ?? entry.modelCode ?? '未知模型'),
				tokensUsage: normalizeSeries(arr),
				totalTokens: firstFiniteNumber(entry.totalCredits, entry.totalTokens, sumSeries(arr)) ?? 0,
			};
		}),
		xTime: xs,
	};
}

/** 新积分工具详情：有 credits 口径才接管，否则返回 undefined 走旧接口。 */
function parseCreditToolUsage(raw: CreditUsageDetailResponse['data']): ToolUsageData | undefined {
	if (!raw) { return undefined; }
	const data = raw;
	const container = data.mcpUsage;
	const xs = container?.xTime ?? container?.x_time ?? data.x_time ?? [];
	const entries = container?.mcpDataList ?? data.toolDataList ?? [];
	const summaryList = container?.mcpSummaryList ?? data.toolSummaryList ?? [];
	const aggregateCreditSeries = firstArray(container?.creditsUsage, data.creditsUsage) ?? [];
	const totalCredits = firstFiniteNumber(
		summaryMetric(data.summary, 'totalCredits'),
		container?.totalUsage?.totalCredits,
		data.totalUsage?.totalCreditsUsage,
		sumSeries(aggregateCreditSeries),
		entries.reduce<number | undefined>((acc, tool) => acc ?? toFiniteNumber(tool.totalCredits), undefined),
	);
	const isCredits = container !== undefined
		|| aggregateCreditSeries.length > 0
		|| totalCredits !== undefined
		|| summaryMetric(data.summary, 'totalCredits') !== undefined;
	if (!isCredits) { return undefined; }

	function toolSeriesOf(tool: CreditMcpEntry): CreditNumericArray {
		return firstArray(tool.creditsUsage, tool.mcpCallCount, tool.usageCount) ?? [];
	}

	function callAt(index: number): number {
		const direct = toFiniteNumber(container?.mcpCallCount?.[index] ?? data.mcpCallCount?.[index]);
		if (direct !== undefined) { return direct; }
		let sum = 0;
		let seen = false;
		for (const tool of entries) {
			const arr = firstArray(tool.mcpCallCount, tool.usageCount) ?? [];
			const n = toFiniteNumber(arr[index]);
			if (n !== undefined) { sum += n; seen = true; }
		}
		return seen ? sum : 0;
	}

	const history: UsagePoint[] = [];
	for (let i = 0; i < xs.length; i++) {
		const at = parseGlmDateTime(xs[i]);
		if (at === undefined) { continue; }
		history.push({ at, calls: callAt(i) });
	}

	// MCP credit 接口的聚合 creditsUsage 是积分序列；不要把它误映射成 mcpCallCount 次数序列。
	const toolSeries: ToolUsageData['toolSeries'] = aggregateCreditSeries.length > 0
		? [{
			toolCode: 'credits',
			toolName: '工具积分消耗',
			usageCount: normalizeSeries(aggregateCreditSeries),
			totalUsageCount: totalCredits ?? sumSeries(aggregateCreditSeries) ?? 0,
		}]
		: entries.map(tool => {
			const arr = toolSeriesOf(tool);
			return {
				toolCode: String(tool.toolCode ?? 'unknown'),
				toolName: String(tool.toolName ?? tool.toolCode ?? '未知工具'),
				usageCount: normalizeSeries(arr),
				totalUsageCount: firstFiniteNumber(tool.totalCredits, tool.totalUsageCount, sumSeries(arr)) ?? 0,
			};
		});

	return {
		unit: 'credits',
		totalCredits: totalCredits ?? 0,
		totalNetworkSearch: 0,
		totalWebRead: 0,
		totalZread: 0,
		toolSummary: summaryList.map(tool => ({
			toolCode: String(tool.toolCode ?? 'unknown'),
			toolName: String(tool.toolName ?? tool.toolCode ?? '未知工具'),
			totalUsageCount: firstFiniteNumber(tool.totalCredits, tool.totalUsageCount) ?? 0,
			sortOrder: toFiniteNumber(tool.sortOrder) ?? 0,
		})),
		history,
		toolSeries,
		xTime: xs,
	};
}

// ========== 独立拉取函数（供 extension.ts 按需调用）==========

/** 拉取指定时间范围的模型用量 */
export async function fetchGlmModelUsage(
	base: string,
	headers: Record<string, string>,
	days: number,
	logger?: ProviderLogger,
): Promise<ModelUsageData | undefined> {
	try {
		const qs = buildTimeRangeQuery(days);
		const raw = await getJson<ModelUsageResponse>(
			`${base}/api/monitor/usage/model-usage${qs}`, headers, 15000, undefined, logger
		);
		if (raw.code === 200 && raw.success && raw.data) {
			return parseModelUsage(raw.data);
		}
	} catch (err) {
		logger?.log(`[glm] fetch model usage failed: ${safeErrorMessage(err)}`);
	}
	return undefined;
}

/** 拉取指定时间范围的工具用量 */
export async function fetchGlmToolUsage(
	base: string,
	headers: Record<string, string>,
	days: number,
	logger?: ProviderLogger,
): Promise<ToolUsageData | undefined> {
	try {
		const qs = buildTimeRangeQuery(days);
		const raw = await getJson<ToolUsageResponse>(
			`${base}/api/monitor/usage/tool-usage${qs}`, headers, 15000, undefined, logger
		);
		if (raw.code === 200 && raw.success && raw.data) {
			return parseToolUsage(raw.data);
		}
	} catch (err) {
		logger?.log(`[glm] fetch tool usage failed: ${safeErrorMessage(err)}`);
	}
	return undefined;
}

/** 拉取重置卡库存；失败仅降级，不影响配额卡。 */
export async function fetchGlmResetCards(
	base: string,
	headers: Record<string, string>,
	logger?: ProviderLogger,
): Promise<GlmResetCardInfo | undefined> {
	try {
		const raw = await getJson<ResetCardsResponse>(
			`${base}/api/biz/customer-package-reset/list?targetType=PERSONAL`, headers, 5000, undefined, logger
		);
		return parseResetCards(raw);
	} catch (err) {
		logger?.log(`[glm] fetch reset cards failed: ${safeErrorMessage(err)}`);
		return undefined;
	}
}

/** 拉取加油包余额；失败仅降级，不影响配额卡。 */
export async function fetchGlmCreditsPackBalance(
	base: string,
	headers: Record<string, string>,
	logger?: ProviderLogger,
): Promise<GlmCreditsPackInfo | undefined> {
	try {
		const raw = await getJson<CreditsPackRemainingResponse>(
			`${base}/api/biz/boosterPack/usage/remaining`, headers, 5000, undefined, logger
		);
		return parseCreditsPackBalance(raw);
	} catch (err) {
		logger?.log(`[glm] fetch credits packs failed: ${safeErrorMessage(err)}`);
		return undefined;
	}
}

/** 拉取生效中加油包订单；失败仅降级。 */
export async function fetchGlmCreditsPackOrders(
	base: string,
	headers: Record<string, string>,
	logger?: ProviderLogger,
): Promise<GlmCreditsPackOrderInfo[] | undefined> {
	try {
		const raw = await getJson<CreditsPackOrdersResponse>(
			`${base}/api/biz/boosterPack/orders?tab=ACTIVE`, headers, 5000, undefined, logger
		);
		return parseCreditsPackOrders(raw);
	} catch (err) {
		logger?.log(`[glm] fetch credits pack orders failed: ${safeErrorMessage(err)}`);
		return undefined;
	}
}

/** 拉取 GLM 配额；planType 用于新组织/个人账号兼容回退。 */
async function fetchGlmQuotaLimit(
	base: string,
	headers: Record<string, string>,
	logger: ProviderLogger | undefined,
	planType?: 1 | 2,
): Promise<QuotaLimitResponse> {
	const suffix = planType ? `?type=${planType}` : '';
	return getJson<QuotaLimitResponse>(
		`${base}/api/monitor/usage/quota/limit${suffix}`, headers, 15000, undefined, logger,
	).catch((err: unknown) => {
		const statusCode = err instanceof Error ? (err as HttpError).statusCode : undefined;
		if (statusCode === 401 || statusCode === 403) {
			throw new Error('GLM 配额查询失败，请检查 API Key 是否有效');
		}
		throw err;
	});
}

function hasGlmQuotaLimits(raw: QuotaLimitResponse): boolean {
	return raw.code === 200 && raw.success === true && !!raw.data && Array.isArray(raw.data.limits) && raw.data.limits.length > 0;
}

function normalizeGlmQuotaError(raw: QuotaLimitResponse): string {
	const msg = raw.msg || '';
	if (raw.code === 1302 || raw.code === 1303 || /频率|并发|rate limit/i.test(msg)) {
		return 'GLM 请求频率过高，请稍后重试';
	}
	return msg || '配额查询失败，请检查 API Key 是否有效';
}

/** 新 credit-usage 详情；任一接口可用即接管，否则返回空对象走旧 fallback。 */
async function fetchGlmCreditUsageDetails(
	base: string,
	headers: Record<string, string>,
	days: number,
	logger?: ProviderLogger,
): Promise<{ modelUsage?: ModelUsageData; toolUsage?: ToolUsageData }> {
	const cacheKey = authCacheKey(headers, base);
	const negativeAt = creditUsageNegativeCache.get(cacheKey);
	if (negativeAt !== undefined && Date.now() - negativeAt < CREDIT_USAGE_NEGATIVE_TTL_MS) {
		return {};
	}
	const qs = buildTimeRangeQuery(days);
	try {
		const [modelRaw, toolRaw] = await Promise.all([
			getJson<CreditUsageDetailResponse>(`${base}/api/monitor/credit-usage/usage-detail${qs}&usageType=MODEL`, headers, 15000, undefined, logger)
				.catch(() => undefined),
			getJson<CreditUsageDetailResponse>(`${base}/api/monitor/credit-usage/usage-detail${qs}&usageType=MCP`, headers, 15000, undefined, logger)
				.catch(() => undefined),
		]);
		const modelUsage = modelRaw?.code === 200 && modelRaw.success ? parseCreditModelUsage(modelRaw.data) : undefined;
		const toolUsage = toolRaw?.code === 200 && toolRaw.success ? parseCreditToolUsage(toolRaw.data) : undefined;
		if (modelUsage ?? toolUsage) {
			creditUsageNegativeCache.delete(cacheKey);
			return { modelUsage, toolUsage };
		}
		creditUsageNegativeCache.set(cacheKey, Date.now());
	} catch (err) {
		logger?.log(`[glm] fetch credit usage failed: ${safeErrorMessage(err)}`);
	}
	return {};
}

/** 汇总模型/工具详情：新 credit-usage 优先，旧 model/tool usage 兜底。 */
async function fetchGlmUsageBundle(
	base: string,
	headers: Record<string, string>,
	days: number,
	logger?: ProviderLogger,
): Promise<{ modelUsage?: ModelUsageData; toolUsage?: ToolUsageData }> {
	const credit = isCreditUsageDisabled(headers, base)
		? {}
		: await fetchGlmCreditUsageDetails(base, headers, days, logger);
	if (credit.modelUsage && credit.toolUsage) {
		return credit;
	}
	const [oldModelUsage, oldToolUsage] = await Promise.all([
		credit.modelUsage ? Promise.resolve(undefined) : fetchGlmModelUsage(base, headers, days, logger),
		credit.toolUsage ? Promise.resolve(undefined) : fetchGlmToolUsage(base, headers, days, logger),
	]);
	return { modelUsage: credit.modelUsage ?? oldModelUsage, toolUsage: credit.toolUsage ?? oldToolUsage };
}

// ========== DetailProvider 实现 ==========

export const glmDetailProvider: DetailProvider = {
	async fetchDetail(range, apiKey, endpoint, logger) {
		const days = range === 'day' ? 1 : range === 'week' ? 7 : 30;
		const base = extractDomain(endpoint ?? GLM_DEFAULT_ENDPOINT);
		const headers = buildGlmHeaders(apiKey);
		return fetchGlmUsageBundle(base, headers, days, logger);
	},
};

export function mergeGlmDetailData(existing: ServiceData, detail: unknown, range: string): void {
	if (!detail || typeof detail !== 'object') { return; }
	const d = detail as Record<string, unknown>;
	const glm = existing as GlmServiceData;
	if (d.modelUsage && typeof d.modelUsage === 'object') {
		glm.modelUsageByRange = { ...glm.modelUsageByRange, [range]: d.modelUsage as ModelUsageData };
	}
	if (d.toolUsage && typeof d.toolUsage === 'object') {
		glm.toolUsageByRange = { ...glm.toolUsageByRange, [range]: d.toolUsage as ToolUsageData };
	}
}

// ========== Provider 实现 ==========

export const glmProvider: QuotaProvider = {
	kind: 'glm',
	async fetch(apiKey, endpoint, logger): Promise<GlmServiceData> {
		const base = extractDomain(endpoint ?? GLM_DEFAULT_ENDPOINT);
		const normalizedApiKey = apiKey.trim();
		const headers = buildGlmHeaders(normalizedApiKey);

		// 先拿核心配额；新组织/个人账号在默认路径无 limits 时自动回退 type=1，不改变既有个人路径。
		// type=1 命中后进程内记忆，避免同一 Key 每次刷新都打两次 quota。
		let quotaRaw: QuotaLimitResponse;
		const quotaCacheKey = authCacheKey(headers, base);
		const cachedPlanType = quotaPlanTypeCache.get(quotaCacheKey);
		const hasFreshPlanTypeCache = cachedPlanType !== undefined && Date.now() - cachedPlanType.at < QUOTA_PLAN_TYPE_TTL_MS;
		if (hasFreshPlanTypeCache && cachedPlanType) {
			quotaRaw = await fetchGlmQuotaLimit(base, headers, logger, 1);
			if (!hasGlmQuotaLimits(quotaRaw)) {
				quotaPlanTypeCache.delete(quotaCacheKey);
				quotaRaw = await fetchGlmQuotaLimit(base, headers, logger);
			}
		} else {
			quotaRaw = await fetchGlmQuotaLimit(base, headers, logger);
			if (!hasGlmQuotaLimits(quotaRaw)) {
				try {
					const typedQuotaRaw = await fetchGlmQuotaLimit(base, headers, logger, 1);
					if (hasGlmQuotaLimits(typedQuotaRaw)) {
						quotaRaw = typedQuotaRaw;
						quotaPlanTypeCache.set(quotaCacheKey, { planType: 1, at: Date.now() });
					}
				} catch (err) {
					logger?.log(`[glm] fetch quota with type=1 failed: ${safeErrorMessage(err)}`);
				}
			}
		}

		const hasLimits = hasGlmQuotaLimits(quotaRaw);
		const parsedQuota = parseLimits(quotaRaw.data ?? { limits: [] });
		if (hasLimits && parsedQuota.slots.length === 0) {
			throw new Error('GLM 配额接口未返回可解析的使用率或用量数据，请稍后重试');
		}
		// 只有明确的“无套餐”业务消息才进入空态；普通 500 必须保留为刷新错误。
		const noPlanLike = /不存在\s*coding\s*plan/i.test(quotaRaw.msg ?? '');
		const emptyReason = !hasLimits
			? noPlanLike
				? '未检测到 Coding Plan 额度，请确认使用的是个人/团队编程套餐 Key，而不是标准 API Key'
				: quotaRaw.code === 200 && quotaRaw.success
					? '套餐暂未返回额度窗口，请稍后刷新'
					: quotaRaw.msg || '配额查询失败，请检查 API Key 是否有效'
			: undefined;

		if ((quotaRaw.code !== 200 || !quotaRaw.success) && !noPlanLike) {
			throw new Error(normalizeGlmQuotaError(quotaRaw));
		}

		const usageCacheKey = quotaCacheKey;
		if (parsedQuota.slots.some(slot => slot.unit === 'credits')) {
			creditUsageNegativeCache.delete(usageCacheKey);
		} else if (parsedQuota.slots.some(slot => slot.unit === 'tokens')) {
			// 旧 Token 套餐不需要 credit-usage；短时禁用，避免每次详情都先探测再回落。
			creditUsageDisabledCache.set(usageCacheKey, Date.now());
		}

		// 订阅、详情与附加权益失败仍按各自逻辑降级；附加权益使用短超时，避免拖慢主刷新。
		// 首屏只拉配额/订阅/附加权益；当日与范围详情交给 DetailProvider 懒加载，避免详情接口拖慢首屏。
		const [subRaw, resetCards, creditsPacks] = await Promise.all([
			getJson<SubscriptionResponse>(`${base}/api/biz/subscription/list`, headers, 15000, undefined, logger)
				.catch((err: unknown) => {
					logger?.log(`[glm] fetch subscription failed: ${safeErrorMessage(err)}`);
					return undefined;
				}),
			fetchGlmResetCards(base, headers, logger),
			fetchGlmCreditsPackBalance(base, headers, logger),
		]);

		// 只有检测到加油包时才拉订单，避免无包账号每次刷新多打一个上游接口。
		const shouldFetchOrders = !!creditsPacks && ((creditsPacks.packs ?? 0) > 0 || (creditsPacks.remaining ?? 0) > 0);
		const creditsOrders = shouldFetchOrders
			? await fetchGlmCreditsPackOrders(base, headers, logger)
			: undefined;

		const { slots, level } = parsedQuota;
		const subscription = subRaw ? parseSubscriptionInfo(subRaw) : undefined;
		const nextRenewTime = subscription?.nextRenewTime;
		const creditsPackInfo = creditsPacks
			? { ...creditsPacks, orders: creditsOrders && creditsOrders.length > 0 ? creditsOrders : undefined }
			: undefined;
		const hasExtras = resetCards !== undefined || creditsPackInfo !== undefined;
		const extras = hasExtras ? { resetCards, creditsPacks: creditsPackInfo } : undefined;

		return {
			id: 'glm',
			name: 'GLM',
			kind: 'glm',
			slots,
			updatedAt: Date.now(),
			// 峰谷积分口径只对中国站积分套餐展示；Token/Global 不做未经确认的推断。
			peakHintEligible: base === GLM_DEFAULT_ENDPOINT && slots.some(slot => slot.unit === 'credits'),
			level,
			nextRenewTime,
			subscription,
			extras,
			emptyReason,
			mcpUsageDetails: parseMcpUsageDetails(quotaRaw.data),
			modelUsageByRange: {},
			toolUsageByRange: {},
		};
	},
};
