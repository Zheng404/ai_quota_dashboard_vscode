# AI Quota Dashboard

在 VSCode 中查看 **GLM Coding Plan** 与 **Kimi Membership** 的配额、重置时间和用量趋势。扩展只使用用户手动配置的 API Key，不包含遥测、广告或项目开发者服务器。

## 功能

| 服务 | 能力 |
|------|------|
| GLM Coding Plan | CREDIT_LIMIT / TOKENS_LIMIT / TIME_LIMIT 配额、订阅摘要、重置卡与加油包只读展示、模型/工具详情、当日/近 7 天/近 30 天趋势、CN/Global 站点选择 |
| Kimi Membership | 会员等级徽章、5 小时频率限制、本月总使用量及 Kimi/Code 构成、Extra Usage/加油包、CN/Global 站点选择 |
| 通用 | 独立状态栏、刷新倒计时、30 天本地历史、配额预警、AFK 暂停轮询、刷新失败时保留上次正常数据 |

## 安装

要求 VSCode `1.80.0` 或更高版本。

- 在 VSCode 扩展面板搜索 **AI Quota Dashboard**。
- 或从 [GitHub Releases](https://github.com/Zheng404/ai_quota_dashboard_vscode/releases) 下载 VSIX，然后在扩展面板选择「从 VSIX 安装」。

## 快速开始

1. 打开活动栏中的「AI 配额」。
2. 切换到「服务」标签，点击「添加服务」。
3. 选择 GLM 或 Kimi，填写显示名称和 API Key，并选择 CN 或 Global 站点。
4. 保存后返回「仪表盘」查看配额。

| 服务 | 所需凭证 | 获取位置 |
|------|----------|----------|
| GLM Coding Plan | Coding Plan 套餐 API Key | [个人编程套餐 → 套餐概览](https://bigmodel.cn/coding-plan/personal/overview) |
| Kimi Membership | `sk-` 开头的 Kimi Code API Key | [Kimi Code 控制台](https://www.kimi.com/code/) |

GLM 标准 API Key 不消耗 Coding Plan 额度。Kimi 网页 Cookie、JWT 等非 Code API Key 不受支持。

## 设置

| 设置 | 默认值 | 说明 |
|------|--------|------|
| `aiQuotaDashboard.refreshInterval` | `60` 秒 | 自动刷新间隔；`0` 禁用 |
| `aiQuotaDashboard.warnThreshold` | `0.8` | 使用率预警阈值；`0` 或 `1` 不触发通知 |
| `aiQuotaDashboard.afkThreshold` | `3600` 秒 | 无活动后暂停自动刷新；`0` 禁用 AFK 检测 |
| `aiQuotaDashboard.glmOrganizationId` | 空 | 可选 GLM 组织上下文，需与项目 ID 同时填写 |
| `aiQuotaDashboard.glmProjectId` | 空 | 可选 GLM 项目上下文，需与组织 ID 同时填写 |

## 数据与隐私

- API Key 保存在 VSCode **Secret Storage**；设置页只接收掩码，不接收明文 Key。
- 服务列表和最多 30 天的用量历史保存在本机 `globalState`。
- 网络请求仅用于向用户配置的 GLM/Kimi API 查询配额与会员信息。
- Kimi 请求只发往官方 CN/Global HTTPS origin。
- GLM 历史自定义 endpoint 会保留；使用自定义主机时，对应 Key 会随请求发送到该主机，请只配置可信地址。
- 不收集使用统计，不上传配置、Key 或历史给项目开发者。

## 常见问题

### 为什么 Kimi 没有显示本月总使用量？

月度字段是可选的，只有接口实际返回有效 `limit_month_total` 时才显示；扩展不会伪造 0%。

### 「数据过期 · 刷新失败」是什么意思？

本次刷新失败，卡片仍在展示上次成功数据。旧数据不会写成新的历史样本，也不会触发新的配额预警；成功刷新后会自动恢复。

### 重置卡可以直接在扩展中使用吗？

不可以。GLM 重置卡仅按张只读展示类型和到期时间，扩展不会自动或手动消耗重置卡。

## 更多文档

- [完整使用说明](https://github.com/Zheng404/ai_quota_dashboard_vscode/blob/main/README.md)
- [更新日志](https://github.com/Zheng404/ai_quota_dashboard_vscode/blob/main/vscode/CHANGELOG.md)
- [安全与隐私模型](https://github.com/Zheng404/ai_quota_dashboard_vscode/blob/main/SECURITY.md)
- [开发与发布指南](https://github.com/Zheng404/ai_quota_dashboard_vscode/blob/main/DEVELOPMENT.md)

[MIT License](https://github.com/Zheng404/ai_quota_dashboard_vscode/blob/main/LICENSE) © Zheng404
