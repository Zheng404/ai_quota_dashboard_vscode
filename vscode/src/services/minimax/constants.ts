/** MiniMax 配额标签常量（M Plan 的 5 小时窗口与周窗口） */
export const MINIMAX_SLOT_LABELS = {
	FIVE_HOUR: '每5小时额度',
	WEEKLY: '每周额度',
} as const;

/** MiniMax 开放平台基础地址（国内站，官方文档现行域名） */
export const MINIMAX_API_BASE = 'https://api.minimax.cn';

/** MiniMax 开放平台基础地址（国际站） */
export const MINIMAX_API_BASE_GLOBAL = 'https://api.minimax.io';

/** M Plan 额度查询路径（官方公开接口，返回窗口已用百分比与重置时间） */
export const MINIMAX_REMAINS_PATH = '/backend/account/token_plan/remains_percent';

/** M Plan 额度池名称；接口固定为 general，其他池（如 video）不属于编程套餐 */
export const MINIMAX_GENERAL_POOL = 'general';

/**
 * 积分包与重置卡仅在 MiniMax Code / 控制台可见：
 * 账户域接口只认登录态凭证，订阅 Key 不可达，因此只给出只读提示，不请求任何额外接口。
 */
export const MINIMAX_CREDITS_NOTE = '额度用尽后由积分包承接；积分余额与重置卡需在 MiniMax Code 或控制台查看';

/** 窗口额度已用尽时的额外提示 */
export const MINIMAX_EXHAUSTED_NOTE = '当前窗口额度已用尽，剩余用量由积分包承接';
