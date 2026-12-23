import { ServiceSettingsDescriptor } from '../types';

export const GLM_SETTINGS: ServiceSettingsDescriptor = {
	keyPlaceholder: 'Coding Plan API Key',
	keyHint: '请使用个人/团队编程套餐页创建的套餐 Key；标准 API Key 不消耗套餐额度。',
	showHelpButton: true,
	// GLM 沿用既有 endpoint 配置；未开放编辑时保存消息不含 endpoint，原子保存会保留旧值。
	endpointEditable: false,
	endpointPlaceholder: '',
};
