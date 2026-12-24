import { ServiceData, ServiceId } from '../core/types';
import type { StatusBarRenderer } from '../ui/statusBarRenderer';

// ==================== 服务标识 ====================

export type { ServiceId };

// ==================== 提供者接口 ====================

export interface ProviderLogger {
	log(msg: string): void;
}

/** 仅提取错误消息，避免将响应正文、凭证等附加字段写入日志 */
export function safeErrorMessage(err: unknown): string {
	return err instanceof Error ? err.message : '未知错误';
}

export interface QuotaProvider {
	kind: ServiceId;
	fetch(apiKey: string, endpoint?: string, logger?: ProviderLogger): Promise<ServiceData>;
}

/** 支持按需拉取详情数据的服务 */
export interface DetailProvider {
	/** 拉取指定时间范围的详情数据 */
	fetchDetail(range: string, apiKey: string, endpoint?: string, logger?: ProviderLogger): Promise<unknown | undefined>;
}

// ==================== 服务描述符 ====================

export interface ServiceSettingsDescriptor {
	/** API Key 输入框的 placeholder，如 'API Key' 或 'kimi-auth Cookie 值' */
	keyPlaceholder: string;
	/** 是否允许编辑 API endpoint */
	endpointEditable?: boolean;
	/** API endpoint 输入框的 placeholder */
	endpointPlaceholder?: string;
	/** API endpoint 下拉选项；存在时用 select，否则保留 URL 输入框。 */
	endpointOptions?: { label: string; value: string }[];
}

export interface ServiceDescriptor {
	/** 服务类型标识符 */
	kind: ServiceId;
	/** 显示名称，如 'GLM Coding Plan (CN)' */
	displayName: string;
	/** 添加服务时的默认自定义名称 */
	defaultName: string;
	/** 徽章标签，如 'GLM' */
	badgeLabel: string;
	/** 徽章 CSS 类名，如 'badge-glm' */
	badgeCssClass: string;
	/** 数据提供者 */
	provider: QuotaProvider;
	/** 服务特定 CSS */
	styles: string;
	/** 设置表单元数据 */
	settings: ServiceSettingsDescriptor;
	/** 状态栏渲染器（可选，未提供则使用默认渲染） */
	statusBarRenderer?: StatusBarRenderer;
	/** 详情数据提供者（可选） */
	detailProvider?: DetailProvider;
	/** 将详情数据合并到现有 ServiceData（需与 detailProvider 同时提供） */
	mergeDetailData?(existing: ServiceData, detail: unknown, range: string): void;
}

// re-export 供 provider 使用
export type { QuotaSlot } from '../core/types';
