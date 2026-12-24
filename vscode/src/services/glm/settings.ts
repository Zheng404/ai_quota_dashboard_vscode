import { ServiceSettingsDescriptor } from '../types';

export const GLM_SETTINGS: ServiceSettingsDescriptor = {
	keyPlaceholder: 'Coding Plan API Key',
	endpointEditable: true,
	endpointPlaceholder: 'https://open.bigmodel.cn（Global：https://api.z.ai）',
	endpointOptions: [
		{ label: '中国站（默认）', value: 'https://open.bigmodel.cn' },
		{ label: 'Global', value: 'https://api.z.ai' },
	],
};
