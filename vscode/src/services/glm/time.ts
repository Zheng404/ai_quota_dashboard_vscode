// GLM 计费时段工具：官方口径为 Asia/Shanghai，周一至周五 14:00-18:00 为高峰。

const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;

export interface GlmPeakState {
	isPeak: boolean;
	text: string;
}

/** 判断当前时刻是否处于 GLM Coding Plan 高峰时段；非高峰模型调用按 50% 抵扣积分。 */
export function getGlmPeakState(now = Date.now()): GlmPeakState {
	const shanghai = new Date(now + SHANGHAI_OFFSET_MS);
	const day = shanghai.getUTCDay(); // 0=Sunday, 1=Monday, ..., 6=Saturday
	const minutes = shanghai.getUTCHours() * 60 + shanghai.getUTCMinutes();
	const isPeak = day >= 1 && day <= 5 && minutes >= 14 * 60 && minutes < 18 * 60;
	return {
		isPeak,
		text: isPeak ? '高峰 14:00-18:00' : '非高峰 · 0.5x 积分',
	};
}
