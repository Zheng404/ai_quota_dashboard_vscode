// MiniMax M Plan 仪表盘卡片；头部、配额与刷新交互使用共享渲染器

import type { WebviewServiceData } from '../types';
import { MINIMAX_CREDITS_NOTE } from '../../services/minimax/constants';
import { escapeHtml, registerServiceTemplate, renderQuotaSection, renderServiceHeader, renderStaleNotice } from '../shared';

/** 积分包与重置卡只能登录后查看；窗口用尽时改用醒目色，避免把 100% 误读为完全不可用 */
function renderCreditsNote(data: WebviewServiceData): string {
	const exhausted = (data.slots ?? []).some(slot => slot.percent >= 100);
	return '<p class="minimax-note' + (exhausted ? ' is-exhausted' : '') + '">' + escapeHtml(MINIMAX_CREDITS_NOTE) + '</p>';
}

export function registerMinimaxCard(): void {
	registerServiceTemplate<WebviewServiceData>('minimax', function renderCard(data) {
		const id = escapeHtml(data.id);
		// 官方接口不返回套餐档位，因此头部不渲染等级徽章
		return '<article class="service-card minimax-card" id="minimax-card-' + id + '" data-service-card="' + id + '" aria-labelledby="service-title-' + id + '">' +
			renderServiceHeader(data, { serviceLabel: 'MiniMax M Plan' }) +
			renderStaleNotice(data) +
			renderQuotaSection(data) +
			renderCreditsNote(data) +
			'</article>';
	});
}
