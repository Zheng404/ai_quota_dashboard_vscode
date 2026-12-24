import { ServiceData, UsagePoint } from '../../core/types';

// ========== GLM 扩展数据类型 ==========

/** 时间范围标识 */
export type TimeRange = 'day' | 'week' | 'month';

/** 单个详情范围的加载终态；error 可通过再次请求重试。 */
export interface GlmDetailState {
	status: 'loading' | 'ok' | 'error';
	message?: string;
}

/** 单张可用重置卡（仅展示到期时间，不提供用卡操作）。 */
export interface GlmResetCardItemInfo {
	expireTime?: string;
}

/** GLM 额度重置卡汇总（customer-package-reset 接口的只读库存）。 */
export interface GlmResetCardInfo {
	/** 可用 5 小时重置卡数量。 */
	fiveHourAvailable: number;
	/** 可用每周重置卡数量。 */
	weekAvailable: number;
	/** 可用 5 小时重置卡明细（按有效期升序）。 */
	fiveHourCards?: GlmResetCardItemInfo[];
	/** 可用每周重置卡明细（按有效期升序）。 */
	weekCards?: GlmResetCardItemInfo[];
	/** 可用 5 小时重置卡中最近有效期。 */
	fiveHourNearestExpiry?: string;
	/** 可用每周重置卡中最近有效期。 */
	weekNearestExpiry?: string;
	/** 最近一次 5 小时重置时间。 */
	lastFiveHourResetTime?: string;
	/** 最近一次每周重置时间。 */
	lastWeekResetTime?: string;
}

/** GLM 加油包余额汇总（boosterPack 接口的只读余额）。 */
export interface GlmCreditsPackInfo {
	/** 剩余积分。 */
	remaining?: number;
	/** 加油包总额度。 */
	total?: number;
	/** 加油包数量。 */
	packs?: number;
	/** 未使用加油包数量。 */
	unusedPacks?: number;
	/** 最近到期时间，毫秒时间戳。 */
	nearestExpireTime?: number;
	/** 生效中订单（可选，接口不可用时保持缺席）。 */
	orders?: GlmCreditsPackOrderInfo[];
}

/** GLM 加油包生效中订单。 */
export interface GlmCreditsPackOrderInfo {
	orderId?: string;
	productName?: string;
	totalQuota?: number;
	usedQuota?: number;
	effectiveTime?: string;
	expireTime?: string;
	inUse?: boolean;
	refundable?: boolean;
}

/** GLM 当前订阅摘要（subscription/list 的只读摘要）。 */
export interface GlmSubscriptionInfo {
	productName?: string;
	status?: string;
	nextRenewTime?: string;
}

/** GLM 附加权益：只做展示，不改变主配额槽位语义。 */
export interface GlmExtras {
	resetCards?: GlmResetCardInfo;
	creditsPacks?: GlmCreditsPackInfo;
}

/** GLM MCP 月度额度在 quota 接口中自带的工具分项。 */
export interface GlmMcpUsageDetail {
	toolCode: string;
	usage: number;
}

/** GLM 服务专用数据（扩展自 ServiceData） */
export interface GlmServiceData extends ServiceData {
	/** 套餐等级，如 'pro' */
	level?: string;
	/** quota/limit 的 TIME_LIMIT.usageDetails；旧 tool-usage 为空时用于展示 MCP 分项。 */
	mcpUsageDetails?: GlmMcpUsageDetail[];
	/** 下次续费时间，如 '2026-06-28' */
	nextRenewTime?: string;
	/** 当前订阅摘要（接口不可用时保持缺席）。 */
	subscription?: GlmSubscriptionInfo;
	/** 附加权益（重置卡/加油包），接口不可用时保持缺席。 */
	extras?: GlmExtras;
	/** 是否适用中国站积分套餐的峰谷计费提示。 */
	peakHintEligible?: boolean;
	/** 模型用量数据（默认当日，兼容旧数据） */
	modelUsage?: ModelUsageData;
	/** 工具用量数据（默认当日，兼容旧数据） */
	toolUsage?: ToolUsageData;
	/** 按时间范围缓存的模型用量数据 */
	modelUsageByRange?: Partial<Record<TimeRange, ModelUsageData>>;
	/** 按时间范围缓存的工具用量数据 */
	toolUsageByRange?: Partial<Record<TimeRange, ToolUsageData>>;
	/** 各详情范围的加载状态，全局刷新时随范围缓存一并保留。 */
	detailStates?: Partial<Record<TimeRange, GlmDetailState>>;
}

/** 模型用量汇总 */
export interface ModelUsageData {
	/** 数值单位：旧接口为 tokens，新 credit-usage 为 credits。 */
	unit?: 'tokens' | 'credits';
	/** 总 Token 或积分消耗（按 unit 解释）。 */
	totalTokens: number;
	/** 总积分消耗（unit=credits 时与 totalTokens 同值，便于明确展示）。 */
	totalCredits?: number;
	/** Cache 命中率，0-100；新 credit-usage 可选返回。 */
	cacheHitRate?: number;
	/** 日均积分；新 credit-usage 可选返回。 */
	avgCredits?: number;
	/** 总调用次数 */
	totalCalls: number;
	/** 各模型汇总 */
	modelSummary: { modelName: string; totalTokens: number; sortOrder: number }[];
	/** 分时历史数据 */
	history: UsagePoint[];
	/** 各模型分时序列 */
	modelSeries: { modelName: string; tokensUsage: (number | null)[]; totalTokens: number }[];
	/** 时间标签列表（x轴） */
	xTime: string[];
}

/** 工具用量汇总 */
export interface ToolUsageData {
	/** 数值单位：旧接口为 calls，新 credit-usage 可带 credits 汇总。 */
	unit?: 'calls' | 'credits';
	/** 工具积分总消耗；新 credit-usage 可选返回。 */
	totalCredits?: number;
	/** 联网搜索总次数 */
	totalNetworkSearch: number;
	/** 网页读取总次数 */
	totalWebRead: number;
	/** zread 总次数 */
	totalZread: number;
	/** 各工具汇总 */
	toolSummary: { toolCode: string; toolName: string; totalUsageCount: number; sortOrder: number }[];
	/** 分时历史数据 */
	history: UsagePoint[];
	/** 各工具分时序列 */
	toolSeries: { toolCode: string; toolName: string; usageCount: (number | null)[]; totalUsageCount: number }[];
	/** 时间标签列表（x轴） */
	xTime: string[];
}

/** 判断 ServiceData 是否为 GlmServiceData */
export function isGlmServiceData(data: ServiceData): data is GlmServiceData {
	return data.kind === 'glm';
}
