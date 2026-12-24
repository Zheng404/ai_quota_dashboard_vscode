import { describe, it, expect, vi, beforeEach } from 'vitest';
import { minimaxProvider, parsePercentText, parseRemains, resolveMinimaxApiBase } from './provider';
import {
	MINIMAX_API_BASE,
	MINIMAX_API_BASE_GLOBAL,
	MINIMAX_REMAINS_PATH,
	MINIMAX_SLOT_LABELS,
} from './constants';
import { MinimaxModelRemains, MinimaxRemainsResponse } from './types';
import { getJson } from '../../core/fetch';

// mock HTTP 客户端，验证解析与错误分支（不发真实请求，不使用真实 Key）
vi.mock('../../core/fetch', () => ({
	getJson: vi.fn(),
}));

const FIVE_HOUR_END = 1796731215319;
const WEEKLY_END = 1797274352477;

/** 官方文档示例形态的 general 额度池 */
function generalPool(overrides: Partial<MinimaxModelRemains> = {}): MinimaxModelRemains {
	return {
		model_name: 'general',
		current_interval_used_percent: '8%',
		current_interval_total_percent: '100%',
		current_interval_status: 1,
		end_time: FIVE_HOUR_END,
		remains_time: 1553506,
		current_weekly_used_percent: '19%',
		current_weekly_total_percent: '100%',
		current_weekly_status: 1,
		weekly_end_time: WEEKLY_END,
		weekly_remains_time: 544690664,
		...overrides,
	};
}

function okResponse(pools: (MinimaxModelRemains | null)[] = [generalPool()]): MinimaxRemainsResponse {
	return { model_remains: pools, base_resp: { status_code: 0, status_msg: 'success' } };
}

beforeEach(() => {
	vi.clearAllMocks();
});

describe('MiniMax 常量', () => {
	it('使用官方现行域名与公开查询路径', () => {
		expect(MINIMAX_API_BASE).toBe('https://api.minimax.cn');
		expect(MINIMAX_API_BASE_GLOBAL).toBe('https://api.minimax.io');
		expect(MINIMAX_REMAINS_PATH).toBe('/backend/account/token_plan/remains_percent');
	});
});

describe('resolveMinimaxApiBase', () => {
	it('缺省与官方站点原样返回', () => {
		expect(resolveMinimaxApiBase(undefined)).toBe(MINIMAX_API_BASE);
		expect(resolveMinimaxApiBase(MINIMAX_API_BASE)).toBe(MINIMAX_API_BASE);
		expect(resolveMinimaxApiBase(MINIMAX_API_BASE_GLOBAL)).toBe(MINIMAX_API_BASE_GLOBAL);
	});

	it('忽略官方 origin 上的路径与查询串', () => {
		expect(resolveMinimaxApiBase('https://api.minimax.cn/anything?x=1')).toBe(MINIMAX_API_BASE);
	});

	it('非官方 origin 一律回退国内默认站，绝不外发 Key', () => {
		expect(resolveMinimaxApiBase('http://api.minimax.cn')).toBe(MINIMAX_API_BASE);
		expect(resolveMinimaxApiBase('https://api.minimax.cn:8443')).toBe(MINIMAX_API_BASE);
		expect(resolveMinimaxApiBase('https://api.minimax.cn.evil.com')).toBe(MINIMAX_API_BASE);
		expect(resolveMinimaxApiBase('https://www.minimaxi.com')).toBe(MINIMAX_API_BASE);
		expect(resolveMinimaxApiBase('https://api.minimax.io.evil.com')).toBe(MINIMAX_API_BASE);
		expect(resolveMinimaxApiBase('not-a-url')).toBe(MINIMAX_API_BASE);
		expect(resolveMinimaxApiBase('')).toBe(MINIMAX_API_BASE);
	});
});

describe('parsePercentText', () => {
	it('解析官方带百分号的字符串', () => {
		expect(parsePercentText('8%')).toBe(8);
		expect(parsePercentText('19%')).toBe(19);
		expect(parsePercentText('8.5%')).toBe(8.5);
		expect(parsePercentText(' 12 % ')).toBe(12);
	});

	it('兼容纯数字并 clamp 到 0–100', () => {
		expect(parsePercentText(8)).toBe(8);
		expect(parsePercentText(0)).toBe(0);
		expect(parsePercentText(150)).toBe(100);
		expect(parsePercentText(-5)).toBe(0);
	});

	it('非法值返回 undefined，不伪造 0%', () => {
		expect(parsePercentText('')).toBeUndefined();
		expect(parsePercentText('   ')).toBeUndefined();
		expect(parsePercentText('%')).toBeUndefined();
		expect(parsePercentText('abc')).toBeUndefined();
		expect(parsePercentText('8%%')).toBeUndefined();
		expect(parsePercentText(Number.NaN)).toBeUndefined();
		expect(parsePercentText(Number.POSITIVE_INFINITY)).toBeUndefined();
		expect(parsePercentText(null)).toBeUndefined();
		expect(parsePercentText(undefined)).toBeUndefined();
		expect(parsePercentText({})).toBeUndefined();
	});
});

describe('parseRemains', () => {
	it('解析 5 小时与周两个窗口，不填接口未提供的 used/limit', () => {
		const { slots } = parseRemains(okResponse());

		expect(slots).toStrictEqual([
			{ label: MINIMAX_SLOT_LABELS.FIVE_HOUR, percent: 8, unit: 'percent', resetsAt: FIVE_HOUR_END },
			{ label: MINIMAX_SLOT_LABELS.WEEKLY, percent: 19, unit: 'percent', resetsAt: WEEKLY_END },
		]);
		expect(slots[0]?.used).toBeUndefined();
		expect(slots[0]?.limit).toBeUndefined();
	});

	it('status=3（无此限制）的窗口跳过而不是显示 0%', () => {
		const { slots } = parseRemains(okResponse([generalPool({ current_interval_status: 3 })]));

		expect(slots).toHaveLength(1);
		expect(slots[0]?.label).toBe(MINIMAX_SLOT_LABELS.WEEKLY);
	});

	it('两个窗口都无此限制时返回空槽位与可读空态原因', () => {
		const result = parseRemains(okResponse([generalPool({
			current_interval_status: 3,
			current_weekly_status: 3,
		})]));

		expect(result.slots).toStrictEqual([]);
		expect(result.emptyReason).toContain('无此限制');
	});

	it('status=2（已用尽）保留槽位且不把接口百分比改写成 100%', () => {
		const { slots } = parseRemains(okResponse([generalPool({
			current_interval_status: 2,
			current_interval_used_percent: '99%',
		})]));

		expect(slots[0]?.percent).toBe(99);
	});

	it('单窗口百分比非法时只跳过该窗口，保留另一有效窗口', () => {
		const { slots } = parseRemains(okResponse([generalPool({ current_interval_used_percent: 'invalid' })]));

		expect(slots).toHaveLength(1);
		expect(slots[0]?.label).toBe(MINIMAX_SLOT_LABELS.WEEKLY);
	});

	it('全部窗口不可解析且存在非法数据时报错，不伪装成空态', () => {
		expect(() => parseRemains(okResponse([generalPool({
			current_interval_used_percent: 'invalid',
			current_weekly_status: 3,
		})]))).toThrow('未返回可解析的使用率数据');
	});

	it('缺少 general 额度池时按结构异常报错', () => {
		expect(() => parseRemains(okResponse([generalPool({ model_name: 'video' })])))
			.toThrow('未找到 general 额度池');
		expect(() => parseRemains(okResponse([null]))).toThrow('未找到 general 额度池');
		expect(() => parseRemains(okResponse([]))).toThrow('未找到 general 额度池');
		expect(() => parseRemains({})).toThrow('未找到 general 额度池');
		expect(() => parseRemains(undefined)).toThrow('未找到 general 额度池');
	});

	it('秒级时间戳换算为毫秒，非法或缺失时间省略 resetsAt', () => {
		const seconds = parseRemains(okResponse([generalPool({ end_time: 1796731215 })]));
		expect(seconds.slots[0]?.resetsAt).toBe(1796731215000);

		const missing = parseRemains(okResponse([generalPool({ end_time: undefined, weekly_end_time: undefined })]));
		expect(missing.slots[0]?.resetsAt).toBeUndefined();
		expect(missing.slots[1]?.resetsAt).toBeUndefined();

		const invalid = parseRemains(okResponse([generalPool({
			end_time: -1,
			weekly_end_time: '1797274352477' as unknown as number,
		})]));
		expect(invalid.slots[0]?.resetsAt).toBeUndefined();
		expect(invalid.slots[1]?.resetsAt).toBeUndefined();
	});
});

describe('minimaxProvider.fetch', () => {
	it('空凭证直接抛引导错误且不发请求', async () => {
		await expect(minimaxProvider.fetch('', undefined)).rejects.toThrow('订阅 Key 为空');
		await expect(minimaxProvider.fetch('  \n\t ', undefined)).rejects.toThrow('订阅 Key 为空');
		await expect(minimaxProvider.fetch(undefined as unknown as string, undefined)).rejects.toThrow('订阅 Key 为空');
		expect(getJson).not.toHaveBeenCalled();
	});

	it('不因 Key 前缀拒绝任何非空凭证（官方未承诺固定前缀）', async () => {
		vi.mocked(getJson).mockResolvedValue(okResponse());

		for (const key of ['sk-cp-test', 'sk-api-test', 'eyJhbGciOiJIUzI1NiJ9.payload.sig', 'arbitrary-credential']) {
			await expect(minimaxProvider.fetch(key, undefined)).resolves.toMatchObject({ kind: 'minimax' });
		}
		expect(getJson).toHaveBeenCalledTimes(4);
	});

	it('trim 凭证后按官方域名与路径发起单次请求', async () => {
		vi.mocked(getJson).mockResolvedValue(okResponse());
		const logger = { log: vi.fn() };

		await minimaxProvider.fetch('  sk-cp-test  ', undefined, logger);

		expect(getJson).toHaveBeenCalledTimes(1);
		expect(getJson).toHaveBeenCalledWith(
			`${MINIMAX_API_BASE}${MINIMAX_REMAINS_PATH}`,
			{ 'Authorization': 'Bearer sk-cp-test' },
			15000,
			undefined,
			logger,
		);
	});

	it('选择 Global 站点时使用国际站域名', async () => {
		vi.mocked(getJson).mockResolvedValue(okResponse());

		await minimaxProvider.fetch('sk-cp-test', MINIMAX_API_BASE_GLOBAL);

		expect(vi.mocked(getJson).mock.calls[0]?.[0]).toBe(`${MINIMAX_API_BASE_GLOBAL}${MINIMAX_REMAINS_PATH}`);
	});

	it('成功时返回服务数据并保留空态原因', async () => {
		vi.mocked(getJson).mockResolvedValue(okResponse());

		const data = await minimaxProvider.fetch('sk-cp-test', undefined);

		expect(data).toMatchObject({ id: 'minimax', name: 'MiniMax', kind: 'minimax' });
		expect(data.slots).toHaveLength(2);
		expect(data.emptyReason).toBeUndefined();
		expect(data.updatedAt).toBeGreaterThan(0);

		vi.mocked(getJson).mockResolvedValue(okResponse([generalPool({
			current_interval_status: 3,
			current_weekly_status: 3,
		})]));
		const empty = await minimaxProvider.fetch('sk-cp-test', undefined);
		expect(empty.slots).toStrictEqual([]);
		expect(empty.emptyReason).toContain('无此限制');
	});

	it('业务状态码 1016 给出订阅 Key 引导且不泄漏响应内容', async () => {
		const apiKey = 'sk-cp-secret';
		const responseBody = 'sensitive-response-body';
		vi.mocked(getJson).mockResolvedValue({
			model_remains: [generalPool()],
			base_resp: { status_code: 1016, status_msg: responseBody },
		});

		const error = await minimaxProvider.fetch(apiKey, undefined).then(() => undefined, (err: unknown) => err);

		expect(error).toBeInstanceOf(Error);
		const message = (error as Error).message;
		expect(message).toContain('按量计费 API Key 无法查询套餐额度');
		expect(message).not.toContain(apiKey);
		expect(message).not.toContain(responseBody);
	});

	it('业务状态码 1003 提示 Key 与站点同区', async () => {
		vi.mocked(getJson).mockResolvedValue({
			model_remains: [generalPool()],
			base_resp: { status_code: 1003, status_msg: 'no permission' },
		});

		await expect(minimaxProvider.fetch('sk-cp-test', undefined)).rejects.toThrow('同区');
	});

	it('未知业务状态码只透出数值', async () => {
		vi.mocked(getJson).mockResolvedValue({
			model_remains: [generalPool()],
			base_resp: { status_code: 2057, status_msg: 'key type mismatch' },
		});

		const error = await minimaxProvider.fetch('sk-cp-test', undefined).then(() => undefined, (err: unknown) => err);
		const message = (error as Error).message;
		expect(message).toContain('status_code=2057');
		expect(message).not.toContain('key type mismatch');
	});

	it('缺少 base_resp.status_code 时按结构异常报错', async () => {
		vi.mocked(getJson).mockResolvedValue({ model_remains: [generalPool()] });
		await expect(minimaxProvider.fetch('sk-cp-test', undefined)).rejects.toThrow('缺少 base_resp.status_code');

		vi.mocked(getJson).mockResolvedValue({ model_remains: [generalPool()], base_resp: {} });
		await expect(minimaxProvider.fetch('sk-cp-test', undefined)).rejects.toThrow('缺少 base_resp.status_code');
	});

	it('HTTP 401/403 映射为凭证与区域引导，不暴露原始错误与响应体', async () => {
		const apiKey = 'sk-cp-secret';
		const responseBody = 'sensitive-response-body';
		const rawMessage = 'HTTP 401 Unauthorized from upstream';

		for (const statusCode of [401, 403]) {
			vi.mocked(getJson).mockRejectedValue(Object.assign(new Error(rawMessage), { statusCode, responseBody }));

			const error = await minimaxProvider.fetch(apiKey, undefined).then(() => undefined, (err: unknown) => err);
			const message = (error as Error).message;
			expect(message).toContain('订阅 Key 无效或与所选站点不匹配');
			expect(message).not.toContain(rawMessage);
			expect(message).not.toContain(apiKey);
			expect(message).not.toContain(responseBody);
		}
	});

	it('HTTP 429 明确是速率限制而非额度用尽', async () => {
		vi.mocked(getJson).mockRejectedValue(Object.assign(new Error('HTTP 429'), { statusCode: 429 }));

		const error = await minimaxProvider.fetch('sk-cp-test', undefined).then(() => undefined, (err: unknown) => err);
		const message = (error as Error).message;
		expect(message).toContain('速率限制');
		expect(message).toContain('未必用尽');
	});

	it('其他 HTTP 或网络错误原样抛出', async () => {
		const upstream = Object.assign(new Error('HTTP 500'), { statusCode: 500 });
		vi.mocked(getJson).mockRejectedValue(upstream);

		await expect(minimaxProvider.fetch('sk-cp-test', undefined)).rejects.toBe(upstream);
	});
});
