// @vitest-environment happy-dom

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ServiceSettingsMeta, SettingsPayload } from './types';

const kimiMeta: ServiceSettingsMeta = {
	kind: 'kimi',
	displayName: 'Kimi Membership',
	keyPlaceholder: 'sk-...',
	endpointEditable: true,
	endpointOptions: [
		{ label: '中国站（默认）', value: 'https://api.kimi.com' },
		{ label: 'Global', value: 'https://api.kimi.ai' },
	],
};

let renderServiceListSettings: typeof import('./settings').renderServiceListSettings;
let bindServiceEvents: typeof import('./settings').bindServiceEvents;
const postMessage = vi.fn();

beforeAll(async () => {
	vi.stubGlobal('acquireVsCodeApi', vi.fn(() => ({ postMessage })));
	window.__AQD_SETTINGS_META__ = [kimiMeta];
	({ renderServiceListSettings, bindServiceEvents } = await import('./settings'));
});

beforeEach(() => {
	postMessage.mockClear();
	document.body.innerHTML = '';
});

afterAll(() => {
	document.body.innerHTML = '';
	delete window.__AQD_SETTINGS_META__;
	vi.unstubAllGlobals();
});

function query<T extends Element>(root: ParentNode, selector: string): T {
	const element = root.querySelector<T>(selector);
	if (!element) throw new Error(`测试缺少 DOM 元素: ${selector}`);
	return element;
}

function payload(): SettingsPayload {
	return {
		profiles: [{ id: 'kimi-dom', kind: 'kimi', displayName: 'Kimi', endpoint: 'https://api.kimi.ai' }],
		keys: { 'kimi-dom': '••••••••' },
		refreshInterval: 60,
		warnThreshold: 0.8,
		afkThreshold: 3600,
	};
}

describe('设置页真实 DOM 交互', () => {
	it('保存按钮提交实际名称、Key 与选中的 endpoint', () => {
		document.body.innerHTML = renderServiceListSettings(payload());
		const item = query<HTMLElement>(document, '.service-item');
		query<HTMLInputElement>(item, '.svc-name').value = 'Kimi CN';
		query<HTMLInputElement>(item, '.svc-key').value = 'sk-kimi-new';
		query<HTMLSelectElement>(item, '.svc-endpoint').value = 'https://api.kimi.com';
		bindServiceEvents();

		query<HTMLButtonElement>(item, '.save-service-btn').click();

		expect(postMessage).toHaveBeenCalledTimes(1);
		expect(postMessage).toHaveBeenCalledWith({
			command: 'saveService',
			data: {
				id: 'kimi-dom',
				name: 'Kimi CN',
				kind: 'kimi',
				key: 'sk-kimi-new',
				endpoint: 'https://api.kimi.com',
			},
		});
	});

	it('删除按钮展开页内确认，确认后收起并发送一次消息', () => {
		document.body.innerHTML = renderServiceListSettings(payload());
		const item = query<HTMLElement>(document, '.service-item');
		const panel = query<HTMLElement>(item, '[data-confirm-panel]');
		bindServiceEvents();
		query<HTMLButtonElement>(item, '.remove-service-btn').click();
		expect(panel.hidden).toBe(false);

		query<HTMLButtonElement>(item, '.confirm-remove').click();

		expect(panel.hidden).toBe(true);
		expect(postMessage).toHaveBeenCalledTimes(1);
		expect(postMessage).toHaveBeenCalledWith({
			command: 'removeService',
			data: { id: 'kimi-dom', confirmed: true },
		});
	});
});
