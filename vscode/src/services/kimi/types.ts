import { ServiceData } from '../../core/types';

// ========== Kimi 扩展数据类型 ==========

/** Kimi Code 加油包/Extra Usage 余额摘要；只读展示，不参与配额进度。 */
export interface KimiExtraUsageInfo {
	/** 剩余额度，货币主单位（如 CNY 元）。 */
	remaining: number;
	/** 总额度，货币主单位。 */
	total: number;
	currency: string;
	/** 钱包是否启用；disabled 且无余额时展示为未开启。 */
	enabled: boolean;
	allowTopup?: boolean;
	monthlyLimit?: number;
	monthlyUsed?: number;
}

/** Kimi 服务专用数据（扩展自 ServiceData） */
export interface KimiServiceData extends ServiceData {
	/** 会员等级名称；会员接口不可用或响应无效时省略 */
	level?: string;
	/** 加油包/Extra Usage 摘要；接口未返回或无效时省略。 */
	extraUsage?: KimiExtraUsageInfo;
	/** 旧计数窗口与 ratio 池存在明显差异时的弱提示；显示口径仍保持旧计数优先。 */
	quotaConflictHint?: string;
}

/** 判断 ServiceData 是否为 KimiServiceData */
export function isKimiServiceData(data: ServiceData): data is KimiServiceData {
	return data.kind === 'kimi';
}
