import { afterEach, describe, it, expect, vi } from 'vitest';
import * as vscode from 'vscode';
import { StatusBar } from './statusbar';
import { ServiceData } from '../core/types';
import { GlmServiceData } from '../services/glm/types';
import { KimiServiceData } from '../services/kimi/types';
import { kimiStatusBarRenderer } from '../services/kimi/statusBar';
import { glmStatusBarRenderer } from '../services/glm/statusBar';

function mkData(id: string, name = id): ServiceData {
	return { id, name, kind: 'test', slots: [], updatedAt: Date.now() };
}


function trackStatusBarItems(): vscode.StatusBarItem[] {
	const items: vscode.StatusBarItem[] = [];
	vi.spyOn(vscode.window, 'createStatusBarItem').mockImplementation(() => {
		const item = {
			text: '',
			color: undefined,
			tooltip: undefined,
			command: undefined,
			show: vi.fn(),
			hide: vi.fn(),
			dispose: vi.fn(),
		} as unknown as vscode.StatusBarItem;
		items.push(item);
		return item;
	});
	return items;
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe('StatusBar.remove（批次 2 新增 API）', () => {
	it('移除已 feed 且已 flush 的服务：缓存与状态栏项一并清除', () => {
		const bar = new StatusBar();
		bar.feed(mkData('a'));
		bar.flush();
		expect(bar.getData().has('a')).toBe(true);

		bar.remove('a');
		expect(bar.getData().has('a')).toBe(false);

		// 再次 flush 不应复活已移除的服务，也不应抛错
		bar.flush();
		expect(bar.getData().has('a')).toBe(false);
	});

	it('移除不存在的 id 静默返回', () => {
		const bar = new StatusBar();
		bar.feed(mkData('a'));
		bar.flush();

		expect(() => bar.remove('nope')).not.toThrow();
		expect(bar.getData().has('a')).toBe(true);
	});

	it('移除后不影响其他服务', () => {
		const bar = new StatusBar();
		bar.feed(mkData('a'));
		bar.feed(mkData('b'));
		bar.flush();

		bar.remove('a');
		expect(bar.getData().has('a')).toBe(false);
		expect(bar.getData().has('b')).toBe(true);
	});
});


describe('StatusBar 生命周期与命令', () => {
	it('服务改名后复用状态栏项并同步命令标题', () => {
		const items = trackStatusBarItems();
		const bar = new StatusBar();
		bar.feed(mkData('a', '旧名称'));
		bar.flush();

		bar.feed(mkData('a', '新名称'));
		bar.flush();

		expect(items).toHaveLength(1);
		expect(items[0].command).toEqual({
			title: '刷新 新名称',
			command: 'aiQuotaDashboard.refreshService',
			arguments: [{ id: 'a' }],
		});
	});

	it('dispose 复用 clear 释放服务项、空状态项与缓存', () => {
		const items = trackStatusBarItems();
		const bar = new StatusBar();
		bar.feed(mkData('a'));
		bar.flush();
		bar.setEmpty();
		expect(items).toHaveLength(2);

		bar.dispose();

		for (const item of items) expect(item.dispose).toHaveBeenCalledTimes(1);
		expect(bar.getData().size).toBe(0);
	});
});

describe('StatusBar staleError 提示', () => {
	function renderKimiTooltip(staleError?: string): string {
		const chunks: string[] = [];
		vi.spyOn(vscode.MarkdownString.prototype, 'appendMarkdown').mockImplementation(function (this: vscode.MarkdownString, markdown) {
			chunks.push(markdown);
			return this;
		});
		trackStatusBarItems();

		const bar = new StatusBar();
		bar.feed({
			...mkData('kimi'),
			kind: 'kimi',
			slots: [{ label: '本周配额', percent: 42 }],
			staleError,
		});
		bar.flush();
		return chunks.join('');
	}

	it('正常 renderer 显示上次成功数据与刷新失败原因', () => {
		const tooltip = renderKimiTooltip('网络请求超时');

		expect(tooltip).toContain('最近更新:');
		expect(tooltip).toContain('*数据过期 · 刷新失败*');
		expect(tooltip).toContain('*当前显示上次成功数据 · 网络请求超时*');
		expect(tooltip).toContain('**本周配额** **42.00%** 已使用');
		expect(tooltip).toContain('[刷新](command:aiQuotaDashboard.refreshService?');
	});

	it('转义 staleError 中的 Markdown 特殊字符', () => {
		const tooltip = renderKimiTooltip('failed *[detail](url) <b>!</b>');

		expect(tooltip).toContain('当前显示上次成功数据 · failed \\*\\[detail\\]\\(url\\) \\<b\\>\\!\\</b\\>');
		expect(tooltip).not.toContain('failed *[detail](url) <b>!</b>');
	});

	it('无 staleError 时不增加过期提示', () => {
		const tooltip = renderKimiTooltip();

		expect(tooltip).not.toContain('数据过期 · 刷新失败');
		expect(tooltip).not.toContain('当前显示上次成功数据');
	});
});

describe('GLM 状态栏小百分比', () => {
	it('GLM 也按两位小数显示极小正使用率', () => {
		const data: GlmServiceData = {
			id: 'glm-small',
			name: 'GLM',
			kind: 'glm',
			updatedAt: Date.now(),
			slots: [{ label: '每5小时积分', percent: 0.03, resetsAt: Date.now() + 60_000 }],
		};

		const segments = glmStatusBarRenderer.filterSlots(data);
		expect(segments[0]?.percentText).toBe('0.03%');
	});
});

describe('Kimi 状态栏压缩', () => {
	it('状态栏保留 5h 与月度总使用量，tooltip 仍由 buildTooltipQuotas 提供完整窗口', () => {
		const now = Date.now();
		const data: KimiServiceData = {
			id: 'kimi',
			name: 'Kimi',
			kind: 'kimi',
			updatedAt: now,
			slots: [
				{ label: '频率限制明细 (5hour)', percent: 7, used: 7, limit: 100, resetsAt: now + 60_000 },
				{ label: '本月总使用量', percent: 4, resetsAt: now + 86_400_000 * 28 },
			],
		};

		const statusSegments = kimiStatusBarRenderer.filterSlots(data);
		expect(statusSegments.map(segment => segment.percent)).toEqual([7, 4]);
		expect(statusSegments.map(segment => segment.percentText)).toEqual(['7.00%', '4.00%']);

		const tooltipLabels = kimiStatusBarRenderer.buildTooltipQuotas(data).map(line => line.label);
		expect(tooltipLabels).toEqual(['频率限制明细 (5hour)', '本月总使用量']);
	});
});

describe('StatusBar GLM tooltip 附加权益', () => {
	it('显示重置卡/加油包，并使用完整重置时间格式', () => {
		const chunks: string[] = [];
		vi.spyOn(vscode.MarkdownString.prototype, 'appendMarkdown').mockImplementation(function (this: vscode.MarkdownString, markdown) {
			chunks.push(markdown);
			return this;
		});
		trackStatusBarItems();

		const resetAt = new Date(2026, 11, 27, 21, 5, 10).getTime();
		const data: GlmServiceData = {
			id: 'glm',
			name: 'GLM',
			kind: 'glm',
			updatedAt: resetAt,
			peakHintEligible: true,
			nextRenewTime: '2999-01-01',
			slots: [{ label: '每5小时积分', percent: 42, used: 5040, limit: 12000, unit: 'credits', resetsAt: resetAt }],
			extras: {
				resetCards: {
					fiveHourAvailable: 3,
					weekAvailable: 2,
					fiveHourCards: [
						{ expireTime: '2026-12-27 23:59:59' },
						{ expireTime: '2026-12-28 23:59:59' },
					],
					weekCards: [
						{ expireTime: '2026-12-28 23:59:59' },
					],
					fiveHourNearestExpiry: '2026-12-27 23:59:59',
					weekNearestExpiry: '2026-12-28 23:59:59',
				},
				creditsPacks: {
					remaining: 8400,
					total: 60000,
					packs: 1,
					unusedPacks: 1,
					nearestExpireTime: resetAt,
				},
			},
			mcpUsageDetails: [{ toolCode: 'search-prime', usage: 4 }],
		};

		const bar = new StatusBar();
		bar.feed(data);
		bar.flush();
		const tooltip = chunks.join('');

		expect(tooltip).toContain('最近更新: 2026-12-27 21:05:10');
		expect(tooltip).toContain('会员有效期至: 2999\\-01\\-01（约');
		expect(tooltip).toContain('计费时段:');
		expect(tooltip).toContain('套餐口径: 积分套餐');
		expect(tooltip).toContain('*重置时间: 2026-12-27 21:05:10');
		expect(tooltip).toContain('5h重置: 2026\\-12\\-27 23:59:59');
		expect(tooltip).toContain('5h重置: 2026\\-12\\-28 23:59:59');
		expect(tooltip).toContain('周重置: 2026\\-12\\-28 23:59:59');
		expect(tooltip).toContain('MCP 明细: search\\-prime 4 次');
		expect(tooltip).toContain('加油包: 8\\.4K / 60\\.0K 积分 · 1 个包 · 最近到期 2026\\-12\\-27 21:05:10');
	});

	it('Token 套餐 tooltip 不显示积分峰谷口径', () => {
		const meta = glmStatusBarRenderer.buildTooltipMeta({
			id: 'glm-token',
			name: 'GLM',
			kind: 'glm',
			updatedAt: Date.now(),
			peakHintEligible: false,
			slots: [{ label: '每5小时额度', percent: 10, unit: 'tokens' }],
		});

		expect(meta.extraLines).toContain('套餐口径: Token 套餐');
		expect(meta.extraLines?.some(line => line.startsWith('计费时段:'))).toBe(false);
	});
});
