import { ServiceSettingsDescriptor } from '../types';

export const MINIMAX_SETTINGS: ServiceSettingsDescriptor = {
	keyPlaceholder: 'M Plan 订阅 Key（套餐管理页获取）',
	endpointEditable: true,
	endpointPlaceholder: 'https://api.minimax.cn（Global：https://api.minimax.io）',
	endpointOptions: [
		{ label: '中国站（默认）', value: 'https://api.minimax.cn' },
		{ label: 'Global', value: 'https://api.minimax.io' },
	],
};
