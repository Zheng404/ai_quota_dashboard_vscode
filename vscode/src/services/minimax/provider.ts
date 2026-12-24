import { URL } from 'url';
import { ProviderLogger, QuotaProvider, QuotaSlot } from '../types';
import { ServiceData } from '../../core/types';
import { getJson } from '../../core/fetch';
import type { HttpError } from '../../core/fetch';
import {
	MINIMAX_API_BASE,
	MINIMAX_API_BASE_GLOBAL,
	MINIMAX_GENERAL_POOL,
	MINIMAX_REMAINS_PATH,
	MINIMAX_SLOT_LABELS,
} from './constants';
import { MinimaxRemainsResponse } from './types';

// MiniMax（M Plan，原 Coding Plan / Token Plan）数据提供者，仅支持用户手动填写的订阅 Key：
// - 接口: GET {origin}/backend/account/token_plan/remains_percent（官方公开文档，Bearer 订阅 Key）
// - 产出: 「每5小时额度」+「每周额度」两个百分比槽位；接口不提供 used/limit 绝对值，因此不填
// - 语义: current_*_used_percent 是「已用」百分比。社区旧接口（/v1/token_plan/remains 等）的
//         remaining_percent / usage_count 是「剩余」语义，本实现不兼容，避免把已用显示成剩余
// - 域名: 仅接受官方 api.minimax.cn / api.minimax.io，其他 origin 一律回退国内默认站，
//         绝不把订阅 Key 发往自定义第三方主机

/** base_resp.status_code：成功 */
const STATUS_CODE_OK = 0;
/** base_resp.status_code：API Key 无效 */
const STATUS_CODE_INVALID_KEY = 1016;
/** base_resp.status_code：Key 无权限或 GroupId 不匹配（常见于国内/国际 Key 与站点不匹配） */
const STATUS_CODE_NO_PERMISSION = 1003;

/** 窗口状态「无此限制」：如 Scale 档没有 5 小时窗口，该窗口不生成槽位 */
const WINDOW_STATUS_UNLIMITED = 3;

const EMPTY_KEY_ERROR = 'MiniMax 订阅 Key 为空：请在服务设置中填写 M Plan 订阅 Key';
const INVALID_KEY_ERROR =
	'MiniMax 订阅 Key 无效或与所选站点不匹配：请使用 M Plan 订阅 Key（套餐管理页获取，按量计费 API Key 无法查询套餐额度），并确认国内 Key 使用 api.minimax.cn、国际 Key 使用 api.minimax.io';
const NO_PERMISSION_ERROR =
	'MiniMax Key 无权限或与所选站点不匹配：请确认订阅 Key 与所选站点同区（国内 api.minimax.cn / 国际 api.minimax.io）';
const RATE_LIMIT_ERROR = 'MiniMax 接口触发速率限制（额度与速率限制分开计算，套餐额度未必用尽），请稍后重试';
const MISSING_STATUS_ERROR = 'MiniMax 额度接口响应结构异常：缺少 base_resp.status_code';
const MISSING_POOL_ERROR = 'MiniMax 额度接口响应结构异常：未找到 general 额度池';
const UNPARSABLE_ERROR = 'MiniMax 额度接口未返回可解析的使用率数据，请稍后重试';
const NO_WINDOW_REASON = '当前套餐未返回额度窗口（接口标记为无此限制）';

/** 仅接受 MiniMax 官方 HTTPS origin；路径、非法 URL 与其他站点统一回退国内默认站 */
export function resolveMinimaxApiBase(endpoint?: string): string {
	try {
		const origin = new URL(endpoint ?? MINIMAX_API_BASE).origin;
		return origin === MINIMAX_API_BASE || origin === MINIMAX_API_BASE_GLOBAL
			? origin
			: MINIMAX_API_BASE;
	} catch {
		return MINIMAX_API_BASE;
	}
}

function clampPercent(value: number): number {
	return Math.min(100, Math.max(0, value));
}

/**
 * 解析官方百分比字段：接受形如 "8%" 的字符串或纯数字，非法返回 undefined。
 * 契约固定为 0–100 的已用百分比，不猜测 0–1 量纲，也不回退到剩余语义。
 */
export function parsePercentText(value: unknown): number | undefined {
	if (typeof value === 'number') {
		return Number.isFinite(value) ? clampPercent(value) : undefined;
	}
	if (typeof value !== 'string') { return undefined; }
	const text = value.trim().replace(/%$/, '').trim();
	if (text === '') { return undefined; }
	const parsed = Number(text);
	return Number.isFinite(parsed) ? clampPercent(parsed) : undefined;
}

/** 窗口重置时间：官方为 Unix 毫秒；小于 1e12 视为秒级时间戳统一换算，非法或非正数返回 undefined */
function toResetTimestamp(value: unknown): number | undefined {
	if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) { return undefined; }
	return value < 1e12 ? value * 1000 : value;
}

type WindowParseResult =
	| { kind: 'slot'; slot: QuotaSlot }
	/** status=3：当前套餐不设该窗口，合法缺席 */
	| { kind: 'unlimited' }
	/** 百分比字段缺失或非法：数据异常，不得伪装成 0% 或空态 */
	| { kind: 'invalid' };

interface MinimaxWindowInput {
	label: string;
	usedPercent: unknown;
	status: unknown;
	endTime: unknown;
}

/** 单窗口解析：status=3 合法缺席；百分比非法视为数据异常；两者都不伪造 0% */
function parseWindow(input: MinimaxWindowInput): WindowParseResult {
	if (input.status === WINDOW_STATUS_UNLIMITED) { return { kind: 'unlimited' }; }
	const percent = parsePercentText(input.usedPercent);
	if (percent === undefined) { return { kind: 'invalid' }; }
	const slot: QuotaSlot = { label: input.label, percent, unit: 'percent' };
	const resetsAt = toResetTimestamp(input.endTime);
	if (resetsAt !== undefined) { slot.resetsAt = resetsAt; }
	return { kind: 'slot', slot };
}

/** 校验业务状态码；HTTP 200 也可能携带业务错误，必须显式抛错而非当作配额数据 */
function assertBusinessOk(body: MinimaxRemainsResponse | undefined): void {
	const code = body?.base_resp?.status_code;
	if (typeof code !== 'number') { throw new Error(MISSING_STATUS_ERROR); }
	if (code === STATUS_CODE_OK) { return; }
	if (code === STATUS_CODE_INVALID_KEY) { throw new Error(INVALID_KEY_ERROR); }
	if (code === STATUS_CODE_NO_PERMISSION) { throw new Error(NO_PERMISSION_ERROR); }
	// 只透出状态码数值，不回显响应正文或 status_msg，避免把上游内容写进日志与提示
	throw new Error(`MiniMax 额度查询失败（status_code=${code}），请稍后重试`);
}

export interface MinimaxParseResult {
	slots: QuotaSlot[];
	emptyReason?: string;
}

/** 解析 remains_percent 响应；只取 general 额度池，结构不符直接抛错 */
export function parseRemains(body: MinimaxRemainsResponse | undefined): MinimaxParseResult {
	const pools = Array.isArray(body?.model_remains) ? body.model_remains : [];
	const general = pools.find(pool => pool?.model_name === MINIMAX_GENERAL_POOL);
	if (!general) { throw new Error(MISSING_POOL_ERROR); }

	const results = [
		parseWindow({
			label: MINIMAX_SLOT_LABELS.FIVE_HOUR,
			usedPercent: general.current_interval_used_percent,
			status: general.current_interval_status,
			endTime: general.end_time,
		}),
		parseWindow({
			label: MINIMAX_SLOT_LABELS.WEEKLY,
			usedPercent: general.current_weekly_used_percent,
			status: general.current_weekly_status,
			endTime: general.weekly_end_time,
		}),
	];

	const slots = results.flatMap(result => result.kind === 'slot' ? [result.slot] : []);
	if (slots.length > 0) { return { slots }; }
	// 全部窗口不可解析时，存在非法数据就按结构异常报错，避免把字段异常伪装成「无额度窗口」空态
	if (results.some(result => result.kind === 'invalid')) { throw new Error(UNPARSABLE_ERROR); }
	return { slots: [], emptyReason: NO_WINDOW_REASON };
}

/**
 * M Plan 配额拉取（用户手动填写的订阅 Key）
 * 鉴权: 仅 Bearer 订阅 Key；不做前缀校验（官方未承诺固定前缀），误填由状态码分支给出引导
 * 产出: 5 小时窗口 + 周窗口的已用百分比与重置时间；无窗口时返回 emptyReason 空态
 */
async function fetchMinimaxRemains(
	apiKey: string,
	endpoint?: string,
	logger?: ProviderLogger,
): Promise<MinimaxParseResult> {
	const base = resolveMinimaxApiBase(endpoint);
	const headers = { 'Authorization': `Bearer ${apiKey}` };

	let body: MinimaxRemainsResponse;
	try {
		body = await getJson<MinimaxRemainsResponse>(
			`${base}${MINIMAX_REMAINS_PATH}`,
			headers,
			15000,
			undefined,
			logger,
		);
	} catch (err) {
		const statusCode = err instanceof Error ? (err as HttpError).statusCode : undefined;
		// 401/403 多为 Key 类型或区域不匹配；429 是速率限制，与套餐额度无关
		if (statusCode === 401 || statusCode === 403) { throw new Error(INVALID_KEY_ERROR); }
		if (statusCode === 429) { throw new Error(RATE_LIMIT_ERROR); }
		throw err;
	}

	assertBusinessOk(body);
	return parseRemains(body);
}

// ========== Provider 实现 ==========

export const minimaxProvider: QuotaProvider = {
	kind: 'minimax',
	async fetch(apiKey, endpoint, logger): Promise<ServiceData> {
		const normalizedApiKey = typeof apiKey === 'string' ? apiKey.trim() : '';
		if (normalizedApiKey === '') { throw new Error(EMPTY_KEY_ERROR); }

		const { slots, emptyReason } = await fetchMinimaxRemains(normalizedApiKey, endpoint, logger);

		return {
			id: 'minimax',
			name: 'MiniMax',
			kind: 'minimax',
			slots,
			updatedAt: Date.now(),
			...(emptyReason === undefined ? {} : { emptyReason }),
		};
	},
};
