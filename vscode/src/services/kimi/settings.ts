import { ServiceSettingsDescriptor } from '../types';

export const KIMI_SETTINGS: ServiceSettingsDescriptor = {
	keyPlaceholder: 'Kimi Code API Key（sk-kimi-…）',
	endpointEditable: true,
	endpointPlaceholder: 'https://api.kimi.com（国际站：https://api.kimi.ai）',
	endpointOptions: [
		{ label: '中国站（默认）', value: 'https://api.kimi.com' },
		{ label: 'Global', value: 'https://api.kimi.ai' },
	],
};
