import { ServiceDescriptor } from '../types';
import { glmProvider, glmDetailProvider, mergeGlmDetailData } from './provider';
import { GLM_STYLES } from './styles';
import { GLM_SETTINGS } from './settings';
import { glmStatusBarRenderer } from './statusBar';

export const glmDescriptor: ServiceDescriptor = {
	kind: 'glm',
	displayName: 'GLM Coding Plan (CN)',
	defaultName: 'GLM',
	badgeLabel: 'GLM',
	badgeCssClass: 'badge-glm',
	provider: glmProvider,
	// 卡片模板已迁 src/webview/cards/glm.ts（构建期打包进 media/dashboard.js）
	styles: GLM_STYLES,
	settings: GLM_SETTINGS,
	statusBarRenderer: glmStatusBarRenderer,
	detailProvider: glmDetailProvider,
	mergeDetailData: mergeGlmDetailData,
	helpCommand: 'showGlmHelp',
	helpMessage: 'GLM Coding Plan 请使用「个人编程套餐 → 套餐概览」创建的套餐 Key；标准 API Key 不消耗 Coding Plan 额度。获取入口：https://bigmodel.cn/coding-plan/personal/overview',
};
