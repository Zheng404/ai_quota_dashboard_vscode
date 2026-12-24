// @vitest-environment happy-dom

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GlmServiceData } from '../../services/glm/types';

let shared: typeof import('../shared');
let glmCard: typeof import('./glm');
const postMessage = vi.fn();

beforeAll(async () => {
	vi.stubGlobal('acquireVsCodeApi', vi.fn(() => ({ postMessage })));
	shared = await import('../shared');
	glmCard = await import('./glm');
	glmCard.registerGlmCard();
});

beforeEach(() => {
	postMessage.mockClear();
	document.body.innerHTML = '';
});

afterAll(() => {
	document.body.innerHTML = '';
	vi.unstubAllGlobals();
});

function query<T extends Element>(root: ParentNode, selector: string): T {
	const element = root.querySelector<T>(selector);
	if (!element) throw new Error(`测试缺少 DOM 元素: ${selector}`);
	return element;
}

function renderDetailCard(id: string): void {
	const data: GlmServiceData = {
		id,
		name: 'GLM',
		kind: 'glm',
		updatedAt: Date.now(),
		slots: [{ label: '每5小时额度', percent: 10, unit: 'tokens' }],
		modelUsageByRange: {},
		toolUsageByRange: {},
		detailStates: { day: { status: 'error', message: 'fixture error' } },
	};
	document.body.innerHTML = shared.renderService(data);
}

describe('GLM 详情真实 DOM 交互', () => {
	it('错误重试按钮发送当前范围请求并进入禁用态', () => {
		renderDetailCard('glm-dom-retry');
		const retry = query<HTMLButtonElement>(document, '.glm-detail-retry');

		retry.click();

		expect(retry.getAttribute('aria-disabled')).toBe('true');
		expect(postMessage).toHaveBeenCalledTimes(1);
		expect(postMessage).toHaveBeenCalledWith({
			command: 'requestDetailRange',
			data: { serviceId: 'glm-dom-retry', range: 'day' },
		});
	});

	it('切换到 week 子标签同步 ARIA 并请求未缓存范围', () => {
		renderDetailCard('glm-dom-week');
		const week = query<HTMLButtonElement>(document, '.glm-sub-tab[data-range="week"]');
		const day = query<HTMLButtonElement>(document, '.glm-sub-tab[data-range="day"]');

		week.click();

		expect(week.getAttribute('aria-selected')).toBe('true');
		expect(day.getAttribute('aria-selected')).toBe('false');
		expect(postMessage).toHaveBeenCalledTimes(1);
		expect(postMessage).toHaveBeenCalledWith({
			command: 'requestDetailRange',
			data: { serviceId: 'glm-dom-week', range: 'week' },
		});
	});
});
