// Kimi 的卡片、头部和配额样式已并入 Dashboard 通用基座

export const KIMI_STYLES = `
.badge-kimi {
	background: var(--vscode-badge-background);
	color: var(--vscode-badge-foreground);
}
.kimi-extras-section { min-width: 0; padding: 9px 12px 10px; border-top: 1px solid var(--aqd-border); }
.kimi-extras-title { margin-bottom: 6px; color: var(--aqd-muted); font-size: 10.5px; font-weight: 600; letter-spacing: .02em; }
.kimi-extra-item { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; min-width: 0; font-size: 11px; }
.kimi-extra-label { flex: 0 0 auto; color: var(--aqd-muted); }
.kimi-extra-value { min-width: 0; color: var(--vscode-foreground); text-align: right; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
.kimi-membership-note { padding: 0 12px 10px; color: var(--aqd-muted); font-size: 10.5px; line-height: 1.5; }
@media (min-width: 600px) {
	.kimi-extras-section,
	.kimi-membership-note { padding-right: 14px; padding-left: 14px; }
}
`;
