import { ServiceData } from '../../core/types';

// ========== MiniMax 原始响应类型 ==========

/** 单个额度池（model_remains 数组项）；字段以官方文档为准，解析时做防御性兜底 */
export interface MinimaxModelRemains {
	/** 额度池名称，M Plan / Token Plan 固定为 general */
	model_name?: string;
	/** 5 小时窗口已用百分比，形如 "8%"（string） */
	current_interval_used_percent?: string | number;
	/** 5 小时窗口总额度百分比，形如 "100%"；本实现不使用 */
	current_interval_total_percent?: string | number;
	/** 5 小时窗口状态：1 正常、2 已用尽、3 无此限制 */
	current_interval_status?: number;
	/** 5 小时窗口重置时间，Unix 毫秒 */
	end_time?: number;
	/** 距离 5 小时窗口重置的剩余毫秒；本实现不使用 */
	remains_time?: number;
	/** 周窗口已用百分比，形如 "19%"（string） */
	current_weekly_used_percent?: string | number;
	/** 周窗口总额度百分比；本实现不使用 */
	current_weekly_total_percent?: string | number;
	/** 周窗口状态：1 正常、2 已用尽、3 无此限制 */
	current_weekly_status?: number;
	/** 周窗口重置时间，Unix 毫秒 */
	weekly_end_time?: number;
	/** 距离周窗口重置的剩余毫秒；本实现不使用 */
	weekly_remains_time?: number;
}

/** GET /backend/account/token_plan/remains_percent 响应体 */
export interface MinimaxRemainsResponse {
	model_remains?: (MinimaxModelRemains | null)[];
	base_resp?: {
		/** 0 成功、1016 API Key 无效、1003 Key 无权限或 GroupId 不匹配 */
		status_code?: number;
		status_msg?: string;
	};
}

// ========== MiniMax 服务数据 ==========

/**
 * MiniMax 服务专用数据；官方接口只提供百分比与重置时间，
 * 没有套餐等级、订阅摘要或加油包余额，因此不扩展额外字段。
 */
export type MinimaxServiceData = ServiceData;

/** 判断 ServiceData 是否为 MiniMax 服务数据 */
export function isMinimaxServiceData(data: ServiceData): data is MinimaxServiceData {
	return data.kind === 'minimax';
}
