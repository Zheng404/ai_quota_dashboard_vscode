import { ServiceDescriptor } from '../types';
import { minimaxProvider } from './provider';
import { MINIMAX_STYLES } from './styles';
import { MINIMAX_SETTINGS } from './settings';
import { minimaxStatusBarRenderer } from './statusBar';

export const minimaxDescriptor: ServiceDescriptor = {
	kind: 'minimax',
	displayName: 'MiniMax M Plan',
	defaultName: 'MiniMax',
	badgeLabel: 'MiniMax',
	badgeCssClass: 'badge-minimax',
	provider: minimaxProvider,
	// 卡片模板见 src/webview/cards/minimax.ts（构建期打包进 media/dashboard.js）
	styles: MINIMAX_STYLES,
	settings: MINIMAX_SETTINGS,
	statusBarRenderer: minimaxStatusBarRenderer,
	// 官方接口只返回百分比与重置时间，没有可懒加载的详情范围
};
