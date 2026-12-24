# AI Quota Dashboard

> 仅面向 VSCode 的 AI Coding Plan 配额用量仪表盘。通过手动配置的 API Key，追踪 GLM Coding Plan、Kimi Membership 与 MiniMax M Plan 的配额消耗。

<p align="center">
  <a href="https://marketplace.visualstudio.com/items?itemName=Zheng404.ai-quota-dashboard">
    <img src="https://img.shields.io/visual-studio-marketplace/v/Zheng404.ai-quota-dashboard?label=VSCode%20Marketplace&color=blue&style=flat-square" alt="VSCode Marketplace">
  </a>
  <a href="https://open-vsx.org/extension/Zheng404/ai-quota-dashboard">
    <img src="https://img.shields.io/open-vsx/v/Zheng404/ai-quota-dashboard?label=Open%20VSX&color=purple&style=flat-square" alt="Open VSX">
  </a>
  <a href="https://opensource.org/licenses/MIT">
    <img src="https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square" alt="License: MIT">
  </a>
</p>

## 功能

| 能力 | 说明 |
|------|------|
| GLM Coding Plan | 配额进度（含新版 CREDIT_LIMIT 积分槽）、订阅摘要、重置卡/加油包、模型/工具详情、credit-usage 优先回落、峰谷提示、当日/近 7 天/近 30 天趋势 |
| Kimi Membership | 会员等级徽章、5 小时频率限制、官网口径的本月总使用量（含 Kimi/Code 构成），以及 Extra Usage/加油包余额与月度限额 |
| MiniMax M Plan | 5 小时窗口与周窗口的已用百分比与窗口重置时间；接口标记「无此限制」的窗口自动跳过；CN/Global 站点选择 |
| 状态栏与仪表盘 | 状态栏显示配额和重置倒计时；侧边栏 Webview 提供服务管理与详情 |
| 无缝刷新与错误保留 | 刷新期间保留旧卡片；缺少 Key 显示独立配置态，刷新失败时保留上次正常数据并明确标记过期 |
| 安全配置与诊断 | 设置页仅回显 Key 掩码；GLM/Kimi/MiniMax 均可选择官方 CN/Global endpoint；全局设置提供字段级校验反馈 |
| 配额预警 | 任一新鲜槽位达到阈值时显示 VSCode 警告，30 分钟冷却；缺 Key 或过期数据不触发预警 |
| AFK 检测 | 长时间无编辑器活动后跳过自动轮询，恢复活动后继续 |
| 本地历史 | 历史用量保存在 `globalState`，最多保留 30 天 |
| 可扩展服务层 | 通过 `ServiceDescriptor` 注册表组织 Provider、状态栏、样式和设置元数据 |

2.0.0 起项目只交付 VSCode 扩展，认证方式只有手动 API Key。旧版浏览器插件、Data Bridge 和 MiMo 支持已移除，升级清理行为见下文与 [CHANGELOG](vscode/CHANGELOG.md)。

## 安装

### 应用市场

- VSCode / VSCode Insiders：在扩展面板搜索 **AI Quota Dashboard**，或访问 [VSCode Marketplace](https://marketplace.visualstudio.com/items?itemName=Zheng404.ai-quota-dashboard)。
- 使用 Open VSX 的编辑器：访问 [Open VSX](https://open-vsx.org/extension/Zheng404/ai-quota-dashboard)。

### VSIX

从 [GitHub Releases](https://github.com/Zheng404/ai_quota_dashboard_vscode/releases) 下载 `.vsix`。以下以 2.2.0 为例，在下载目录执行，或替换为实际文件路径：

```bash
code --install-extension ai-quota-dashboard-2.2.0.vsix
```

也可以在 VSCode 扩展面板选择「从 VSIX 安装」。

## 快速开始

1. 安装扩展并打开活动栏中的「AI 配额」。
2. 切换到「服务」标签，点击「添加服务」。
3. 选择 GLM、Kimi 或 MiniMax，填写显示名称和 API Key，然后保存。三者的「API 地址」均支持 CN/Global 下拉选择；历史自定义 endpoint 会作为「当前自定义」保留。
4. 返回「仪表盘」查看配额。尚未配置 Key 的服务会显示「去配置」，不会持续显示加载动画。

| 服务 | 凭证 | 获取位置 |
|------|------|----------|
| GLM Coding Plan | Coding Plan 套餐 API Key，作为 Bearer Token 使用 | [个人编程套餐 → 套餐概览](https://bigmodel.cn/coding-plan/personal/overview)；标准 API Key 不消耗套餐额度 |
| Kimi Membership | `sk-` 开头的 Kimi Code API Key | [Kimi Code 控制台](https://www.kimi.com/code/) |
| MiniMax M Plan | M Plan 订阅 Key，作为 Bearer Token 使用 | [套餐管理](https://platform.minimax.cn/console/plan)；按量计费 API Key 无法查询套餐额度 |

Kimi 仅接受 Code API Key。网页 Cookie、网页 JWT 等非 `sk-` 凭证不会被用于发起请求。MiniMax 只使用订阅 Key：订阅 Key 与按量计费 API Key 不能混用，扩展不做前缀校验，误填会收到引导提示。

API Key 保存在 VSCode Secret Storage，且只在 Extension Host 内读取和用于官方 API 请求；服务列表保存在 `globalState`。设置页只收到 `API_KEY_MASK` 掩码，不接收明文 Key：保持掩码不变会保留原 Key，清空后保存会删除 Key，输入新值会替换 Key。掩码只是显示标记，不是加密后的凭证，也不会写回 Secret Storage。

为查询配额，扩展会携带 Key 向对应服务的官方 API 发起请求，不会把凭证发送给项目开发者或遥测服务。Provider 的降级日志只记录安全错误消息，不记录 Key、Authorization、`responseBody` 或 Kimi 个人资料。

## 使用

### 命令面板

| 命令 | 功能 |
|------|------|
| `刷新配额数据` | 清空缓存并重新拉取全部服务 |
| `打开配额面板` | 聚焦侧边栏仪表盘 |
| `打开设置面板` | 聚焦面板并切换到服务设置 |
| `清除历史数据` | 清除历史用量，保留服务和 API Key |
| `重置所有数据` | 删除服务、API Key、`globalState` 中的历史与状态；不会重置 VSCode Settings 中的三项全局设置 |

### 全局设置

可在扩展「设置」标签或 VSCode Settings 中修改。VSCode Settings 是唯一可信源。设置页会校验空值、有限数字、范围和步长，并在对应字段下显示错误；Extension 在写入前再次完整验证三项，全部通过后才保存，再通过 `saveGlobalResult` 返回成功或字段级失败结果，不会把空值静默替换为默认值。

| 设置 | 默认值 | 说明 |
|------|--------|------|
| `aiQuotaDashboard.refreshInterval` | `60` 秒 | 自动刷新间隔；`0` 禁用 |
| `aiQuotaDashboard.warnThreshold` | `0.8` | 配额使用率达到或超过阈值时预警（默认 80%）；`0` 或 `1` 不触发阈值通知 |
| `aiQuotaDashboard.afkThreshold` | `3600` 秒 | 无活动超过该时长后跳过自动刷新；`0` 禁用 AFK 检测 |
| `aiQuotaDashboard.glmOrganizationId` | 空 | 可选：GLM 新组织账号的 `Bigmodel-Organization` 请求头；仅当 `type=1` 仍返回空数据时填写 |
| `aiQuotaDashboard.glmProjectId` | 空 | 可选：GLM 新组织账号的 `Bigmodel-Project` 请求头；需与 `glmOrganizationId` 同时填写 |

### GLM 展示

- 每 5 小时、每周及 MCP 每月等接口返回的配额槽；新版积分制套餐显示 `CREDIT_LIMIT` 积分槽，历史趋势按 credits/tokens/percent/calls 区分语义。百分比和计数均无法解析的槽位会被跳过，不伪造 0%。
- 套餐等级、订阅 productName/status 与可用续费时间；只有明确的“无 Coding Plan”业务响应才提示检查套餐 Key，普通服务端错误保留为刷新错误。
- 附加权益区显示 5小时/每周重置卡、加油包余额、生效中加油包和 7 天内临期提醒；峰谷计费提示仅对中国站积分套餐显示，按 Asia/Shanghai 判断，非高峰为 0.5x 积分；Token 套餐和 Global 不展示该提示。
- 模型用量和工具用量两个详情标签，均支持当日、近 7 天、近 30 天；V3 积分制优先使用 credit-usage 口径并展示 Cache 命中率/日均积分，接口不可用时回落旧 model/tool 口径。
- 首次进入仪表盘只加载配额/订阅/附加权益；当日与范围详情由详情面板按需懒加载，避免详情接口拖慢首屏。全局刷新保留已缓存范围及 `detailStates`。
- GLM 的 type/credit 探测缓存按 origin + Authorization 哈希区分，换 endpoint 不复用旧探测结果；`resetData`、移除服务和配置变更会同步清理 provider 进程内缓存。
- 重置卡按张只读显示：无可用卡时不显示；每张显示 `5h重置` / `周重置` 和各自到期时间，不提供用卡操作。
- 加油包无余额、无生效订单时整个附加权益区隐藏，不显示“无加油包”占位。
- 旧接口 `GET /api/coding/paas/v4/users/me/balance` 已实测对 Coding Plan Key 返回 404，不作为额度来源；配额与加油包分别以来 `/api/monitor/usage/quota/limit` 和 `/api/biz/boosterPack/*`。
- 同一服务与范围的并发请求会按 `serviceId:range` 去重。空响应、模型与工具用量同时缺失或请求失败会进入可重试错误态，不会清空其他范围；完成时基于最新服务快照合并，避免覆盖并发刷新的配额或过期状态。
- 模型/工具主标签与时间范围子标签共享详情面板，面板通过复合 `aria-labelledby` 同时关联当前两级标签，并提供加载状态、错误提示和重试按钮。

### Kimi 展示与响应兼容

Kimi Provider 使用同一 API Key 并行请求 `GET /coding/v1/usages` 与 `GET /coding/v1/me`，两个请求始终共用同一官方 HTTPS origin。设置中的 endpoint 可编辑为 `https://api.kimi.com`（CN，默认）或 `https://api.kimi.ai`（Global）；路径会被忽略，非官方 origin、非 HTTPS、非默认端口或非法 URL 均回退到 CN 默认站，不会把 Key 发往自定义第三方主机。会员等级按 origin + Key 哈希缓存 10 分钟，失败不缓存，配额刷新仍沿用服务缓存。

`/me` 返回的 `user_level_name` 用于头部「会员 · 等级」徽章；会员请求失败或字段为空时显示「会员等级暂不可用，配额不受影响」，不影响配额展示，降级原因只写入安全日志。除等级名外的 `/me` 个人资料字段不会被读取、展示或记录。用量响应同时兼容两类结构：

- 旧字段：`limits[]`。支持 `usedPercent`、`used`/`limit`/`remaining`、`resetAt`/`resetTime`，也兼容 `window`/`detail` 嵌套结构。5 小时窗口优先精确匹配 300 分钟，缺失时取可换算的最短窗口。旧 `usage` 与 `limit_7d` 周字段已取消，不再展示。
- 新字段：`usages.limit_5h`、`limit_month_total`、`limit_month_code`。`used_ratio` 是 0–1 比例，接受有限数字或数字字符串；重置时间兼容 `reset_time/resetTime/resetAt/reset_at`。
- 未使用窗口可能省略 `used` 只返回 `remaining`；实现会用 `limit - remaining` 反推 `used`，显式 `used: 0` 优先，因此 0% 的 5h 窗口不会消失。

旧 `limits[]` 是 5 小时槽的主选；旧 `usage` 与 `limit_7d` 周字段已取消，不再展示。可用槽位按 5 小时、本月总使用量的顺序展示。`limit_month_total` 是月度总额，`limit_month_code` 只是其 Code 分项；两者会合并为一张官网口径的本月额度卡，进度条按 Kimi/Code 分段显示并在明细中标注构成，`aria-valuetext` 同步包含 Kimi/Code 百分比；forced-colors 主题使用系统 Highlight/Mark 适配。GLM/Kimi 侧边栏、状态栏和 tooltip 的使用率统一保留两位小数。Kimi 状态栏仅显示百分比，不带 `5h` / `月` 短标签，避免窗口误读。若旧计数与比例池在同一重置周期差异明显，tooltip 会给出弱提示，但显示口径仍保持旧计数优先。`boosterWallet` / `booster_wallet` 会解析为 Extra Usage/加油包余额与月度限额；无可用余额时整个区块隐藏，不显示“未开启/无加油包”占位。状态栏保留 5h 与本月总使用量核心窗口，完整窗口与构成在 tooltip 查看。

**月度字段是可选的。** 只有接口返回有效 `limit_month_total` 时才显示月度槽位；`limit_month_code` 缺失或非法时只省略构成明细，不会伪造 0%。并非所有账号都会返回月度配额。所有窗口均缺失或无效时，卡片显示响应结构错误。

### MiniMax 展示与响应兼容

MiniMax Provider 只请求官方公开接口 `GET {origin}/backend/account/token_plan/remains_percent`（Bearer 订阅 Key），一次返回 5 小时窗口与周窗口。设置中的 endpoint 可选 `https://api.minimax.cn`（CN，默认）或 `https://api.minimax.io`（Global）；路径会被忽略，非官方 origin、非 HTTPS、非默认端口或非法 URL 均回退到 CN 默认站，不会把 Key 发往自定义第三方主机。国内与国际账号体系相互独立，Key 必须与所选站点同区。

- `current_interval_used_percent` / `current_weekly_used_percent` 是**已用**百分比（形如 `"8%"` 的字符串，也接受纯数字），统一 clamp 到 0–100。社区旧接口的 `remaining_percent` / `usage_count` 是剩余语义，本扩展**不兼容**，避免把已用显示成剩余。
- 只读取 `model_remains[]` 中 `model_name === "general"` 的额度池；缺失或无 general 时按响应结构错误提示，不展示空卡。
- `*_status === 3`（无此限制，例如 Scale 档没有 5 小时窗口）跳过该槽位，不伪造 0%；`=== 2`（已用尽）保留槽位且不改写接口百分比。
- `end_time` / `weekly_end_time` 已是 Unix 毫秒；非法或缺失时只省略重置时间。两个窗口都无限制时显示可读空态。
- 接口只提供百分比，因此槽位不显示绝对用量；HTTP 200 也可能携带业务错误（`base_resp.status_code` 非 0），此时按错误提示而非配额展示。429 是速率限制，与套餐额度分开计算。
- 积分包与重置卡只读提示：卡片底部常驻一行说明「额度用尽后由积分包承接；积分余额与重置卡需在 MiniMax Code 或控制台查看」，窗口额度用尽时该行改用醒目色。纯静态文案，不请求账户域接口。

## 常见问题与排障

### Kimi 提示 API Key 无效怎么办？

Kimi 仅接受 `sk-` 开头的 Kimi Code API Key，网页 Cookie、网页 JWT 等凭证不可用。请在 [Kimi Code 控制台](https://www.kimi.com/code/) 获取正确的 Key 后重新配置。

### 为什么没有显示 Kimi 月度配额？

月度槽仅在接口返回有效月度字段时显示，并非所有账号都有月度配额；字段缺失或无效时不会显示伪造的 0%。

### Kimi 会员等级暂不可用会影响配额吗？

不会。会员等级请求失败或字段为空时，仅显示「会员等级暂不可用，配额不受影响」，配额仍按用量接口结果展示。

### GLM 查询失败怎么办？

请检查 GLM API Key 是否正确、网络能否访问 GLM 官方 API，然后点击刷新重试。

### MiniMax 提示订阅 Key 无效或站点不匹配怎么办？

请确认使用的是 M Plan 订阅 Key（[套餐管理](https://platform.minimax.cn/console/plan) 获取），按量计费 API Key 无法查询套餐额度；并确认国内 Key 搭配 `api.minimax.cn`、国际 Key 搭配 `api.minimax.io`。

### 「数据过期 · 刷新失败」是什么意思？

表示本次刷新失败，卡片仍在展示上次成功获取的数据。请检查网络和 API Key 后重试，成功刷新后会更新数据并清除过期提示。

### 未配置 Key 时如何开始？

点击未配置服务卡片上的「去配置」，填写对应服务的 API Key 并保存，即可查询配额。

### 为什么没有 SenseNova（商汤日日新）？

商汤的 Token Plan 额度只在控制台登录态可见，查询接口明确拒绝 API Key 认证（返回 `auth_type_disabled`），与本扩展「只用手动 API Key、不采集登录态凭证」的边界冲突，因此暂不接入。评估结论与将来的数据契约记录在 [AGENTS.md](AGENTS.md)。

## 架构概览

```text
ai_quota_dashboard_vscode/
├── vscode/
│   ├── src/
│   │   ├── extension.ts          # 激活、v2 清理、命令、轮询、预警
│   │   ├── core/                 # 类型、配置、HTTP、缓存、AFK、格式化
│   │   ├── services/
│   │   │   ├── registry.ts       # 注册 glm / kimi / minimax
│   │   │   ├── glm/              # Provider、详情、状态栏、样式、设置
│   │   │   ├── kimi/             # Provider、状态栏、样式、设置
│   │   │   └── minimax/          # Provider、状态栏、样式、设置
│   │   ├── storage/              # 30 天历史与 v2 一次性清理迁移
│   │   ├── ui/                   # 状态栏调度与渲染接口
│   │   ├── dashboard/            # Webview 宿主、消息路由与通用样式
│   │   ├── webview/              # 前端 TS；卡片为 cards/glm.ts、kimi.ts、minimax.ts
│   │   └── commands/             # 清除历史命令
│   ├── media/dashboard.js        # esbuild 生成的 Webview IIFE
│   ├── out/extension.js          # esbuild 生成的扩展 CJS bundle
│   └── package.json              # 扩展清单与开发脚本
└── .github/workflows/            # 仅 VSCode 的 CI 与 VSIX 发布
```

扩展激活后先等待 `runV2CleanupMigration()` 完成，再读取服务并启动轮询。轮询经过 AFK 检查和串行队列，按服务读取 Secret、调用 Provider、更新状态栏和 Webview，并保存有效数据的历史。普通数据缓存 60 秒，错误及过期数据缓存 300 秒。

未配置 Key 时生成独立 `noKey` 视图结果，不发 API 请求也不进入缓存。若刷新失败且已有正常快照，则以 `staleError` 保留旧配额、详情、历史和原 `updatedAt`，同时显示「数据过期 · 刷新失败」；没有旧数据时才显示主错误卡。`noKey`、`staleError` 与主错误数据都不会写入新历史或触发配额预警，成功刷新后自动清除临时状态。

Webview 业务代码从 `src/webview/` 构建为 `media/dashboard.js`，由宿主通过 `asWebviewUri` 外链加载；卡片在 `main.ts` 中显式注册。CSP 不开放 `unsafe-inline` 脚本，设置元数据内联注入与 bundle 均使用 nonce。

详细开发约定见 [AGENTS.md](AGENTS.md) 与 [DEVELOPMENT.md](DEVELOPMENT.md)。

## 配置与隐私

| 数据 | 位置 / Key |
|------|------------|
| 服务列表 | `globalState`：`services` |
| API Key | Secret Storage：`apiKeys.{serviceId}` |
| 历史用量 | `globalState`：`aiQuotaDashboard.history`，最多 30 天 |
| 刷新、预警、AFK 设置 | VSCode Settings：`aiQuotaDashboard.*` |
| Settings 旧值迁移标记 | `globalState`：`aiQuotaDashboard.configMigrated` |
| 2.0 清理完成标记 | `globalState`：`aiQuotaDashboard.v2CleanupDone` |

扩展不包含分析、广告或崩溃上报。网络请求只用于向 GLM/Kimi 官方 API 查询配额；本地历史与配置不会上传给项目开发者。HTTP 客户端会拒绝缺少 JSON Content-Type 或 Content-Type 非 JSON 的 2xx 响应，相关错误消息不包含响应正文。掩码边界、日志安全和过期历史边界见 [SECURITY.md](SECURITY.md)。

## 从 1.x 升级到 2.0.0

首次激活 2.0.0 时，扩展在读取服务和轮询前执行一次性、幂等清理：

- 保留手动 GLM/Kimi profile、对应 Secret 和历史，并移除遗留的 `dataSource` 字段。
- 删除旧 Data Bridge、MiMo 及 bridge-fed GLM/Kimi profile，同时删除这些 profile 的 Secret 和历史。
- 清理无对应 profile 的孤儿历史，以及旧 Bridge 状态和迁移标记。
- 最后写入 `aiQuotaDashboard.v2CleanupDone`；中途失败则下次激活重试。

无法可靠区分来源的更早期 GLM/Kimi 数据会保守保留，以免误删手动配置。不再需要的服务可在「服务」标签中移除并重新添加。

## 开发

环境：推荐 Node.js 20（与 CI 一致）、VSCode 1.80+。

```bash
cd vscode
npm ci
npm run compile   # Extension 侧 TypeScript 类型检查（noEmit）
npm run typecheck:webview  # Webview DOM 侧独立类型检查
npm run lint      # ESLint
npm test          # vitest；pretest 会先执行 compile
npm run build     # 生成 out/extension.js 与 media/dashboard.js
npm run watch     # 同时监听两个 bundle
```

完整测试清单、Webview 独立类型检查、VSIX 打包和 CI 说明见 [DEVELOPMENT.md](DEVELOPMENT.md)。CI 只构建、测试并上传 VSCode VSIX；Release 要求 tag 与已提交的 `package.json` 版本一致，并在打包前强制执行 compile、lint、`typecheck:webview`、test、build，任一失败都会阻止 VSIX 打包与后续发布；workflow 不自动修改版本或回写 `main`，发布资产只有 VSIX。

## 贡献与许可证

欢迎 Issue 和 Pull Request，贡献流程见 [CONTRIBUTING.md](CONTRIBUTING.md)。代码使用 TypeScript strict mode，注释使用中文，提交遵循 Conventional Commits；修改解析、配置或迁移逻辑时应补充同目录 vitest 测试。

[MIT](LICENSE) © [Zheng404](https://github.com/Zheng404)
