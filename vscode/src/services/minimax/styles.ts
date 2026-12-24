// MiniMax 的卡片与配额样式复用 Dashboard 通用基座，仅补充徽章与只读提示配色

export const MINIMAX_STYLES = `
.badge-minimax {
	background: var(--vscode-badge-background);
	color: var(--vscode-badge-foreground);
}
.minimax-note { padding: 0 12px 10px; color: var(--aqd-muted); font-size: 10.5px; line-height: 1.5; }
.minimax-note.is-exhausted { color: var(--aqd-warning); }
@media (min-width: 600px) {
	.minimax-note { padding-right: 14px; padding-left: 14px; }
}
`;
