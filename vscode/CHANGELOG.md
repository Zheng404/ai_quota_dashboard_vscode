# Changelog

> 本项目遵循 [Keep a Changelog](https://keepachangelog.com/) 规范，版本号遵循 [SemVer](https://semver.org/lang/zh-CN/)。

## [Unreleased]

### 新增 (Added)

- **Kimi Extra Usage/加油包**：解析 `/coding/v1/usages` 的 `booster_wallet`/`boosterWallet`，卡片与状态栏展示余额、月度限额和本月已用；无可用余额时隐藏该区块，不显示“未开启”占位。
- **Kimi 月度官网口径**：`limit_month_total` 与 `limit_month_code` 合并为「本月总使用量」一张额度卡，不再把 Code 分项渲染成独立额度；进度条按 Kimi/Code 分段，明细显示 Kimi/Code 构成。
- **Kimi remaining 兼容**：`used` 缺失时用 `limit - remaining` 反推已用，显式 `used: 0` 优先，未使用窗口不再消失。
- **Kimi 字段兼容**：ratio 重置时间支持 `reset_time/resetTime/resetAt/reset_at`；旧计数与 ratio 明显冲突时 tooltip 弱提示，显示口径仍保持旧计数优先。
- **Kimi 状态栏压缩**：状态栏只保留 5h 与本月总使用量，完整窗口和构成保留在 tooltip；小于 1% 的正使用率显示为 `<1%`，避免误读为完全未使用。
- **Kimi 会员等级缓存**：`/me` 等级按 origin + API Key 哈希独立缓存 10 分钟，失败不缓存，降低低频接口请求量。
- **Kimi 进度条可访问性**：stacked progress 的 `aria-valuetext` 同步读出 Kimi/Code 构成；forced-colors 主题适配分段 Highlight/Mark。
- **GLM/Kimi 精度统一**：侧边栏、状态栏与 tooltip 的使用率统一保留两位小数；GLM Cache 命中率与配额预警阈值文案同步两位小数。
- **Kimi 状态栏标签精简**：去掉 `5h` / `月` 前缀，状态栏只显示百分比。
- **Kimi 状态栏完整度**：状态栏同时显示 5h 与本月总使用量，不以旧周字段补齐窗口。
- **GLM/Kimi endpoint 选择器**：设置页 API 地址改为 CN/Global 下拉选择，GLM 支持 `open.bigmodel.cn` 与 `api.z.ai`，Kimi 支持 `api.kimi.com` 与 `api.kimi.ai`；历史自定义 endpoint 作为「当前自定义」保留。
- **GLM 命名精简**：服务展示名去掉 `(CN)`，改为 `GLM Coding Plan`。
- **设置页文案精简**：移除认证方式、Secret Storage、掩码保存规则、获取密钥帮助、endpoint 辅助说明、全局设置总说明及空态提示，仅保留 API Key、站点选择和必要操作；危险操作确认文案同步缩写，保留不可撤销与备份提醒。
- **Kimi 周限额取消适配**：旧 `usage` 与 `limit_7d` 周字段已取消，不再展示；只保留 5h 与本月总使用量，避免把取消后的兼容字段误当周限额。
- **GLM/Kimi 状态栏小百分比**：小于 1% 的正使用率统一显示 `<1%`，避免 GLM 侧误显示为 0%。
- **GLM endpoint-aware 缓存**：type/credit 探测缓存按 origin + Authorization 哈希区分，避免换 endpoint 后复用旧结果。
- **Provider 缓存清理**：`resetData`、移除服务和配置变更会同步清理 GLM 运行时缓存与 Kimi 会员缓存。
- **GLM 新版积分制兼容**：识别 `CREDIT_LIMIT` 5小时/每周窗口，保留旧 `TOKENS_LIMIT` 与 `TIME_LIMIT` 路径；`planName/plan/plan_type/packageName` 作为套餐名 fallback，默认个人路径无 limits 时自动重试 `type=1` 并记忆命中结果。
- **GLM 附加权益**：读取重置卡库存、加油包余额、生效中加油包订单，卡片与状态栏显示重置卡、加油包余额/最近到期，并对 7 天内到期项给出临期提醒；重置卡按张只读显示各自到期时间，无可用卡时不显示；加油包无余额/无生效订单时整个附加权益区隐藏。
- **GLM credit-usage 详情**：V3 积分制优先探测 `/api/monitor/credit-usage/usage-detail?usageType=MODEL/MCP`，展示积分趋势、Cache 命中率、日均积分；失败时短时负缓存并回落旧 `model-usage/tool-usage`。
- **GLM 峰谷提示**：按 Asia/Shanghai 显示高峰/非高峰状态，非高峰提示 0.5x 积分抵扣。

### 变更 (Changed)

- **GLM 单位语义**：`QuotaSlot.unit` / `UsagePoint.kind` 支持 `tokens/credits/percent/calls`，GLM 积分历史不再落入 Token 语义；侧边栏与状态栏用量带单位展示。
- **GLM 请求减负**：附加权益接口 5s 短超时；仅检测到加油包时拉取 orders；type=1 与 credit-usage 失败结果做进程内缓存，避免重复探测。
- **GLM 用量时区**：monitor 请求边界与 `x_time` 固定按 Asia/Shanghai 解析，避免非东八区用户当日/近7天错位。
- **Release 版本一致性**：tag 必须与已提交的 `package.json` 版本一致；发布 workflow 不再自动 bump、提交、rebase 或回写 `main`，避免市场发布结果与主分支版本漂移。
- **Webview 交互回归**：新增 happy-dom 开发态测试，覆盖设置保存/删除确认与 GLM 详情重试/范围切换；不改变扩展运行依赖。

### 修复 (Fixed)

- **GLM 空额度诊断**：标准 Key/无套餐/空窗口不再显示为 0%，而是给出可操作低强调提示；状态栏在无配额段时显示 `-` 并保留 tooltip。
- **GLM 普通 500 错误分类**：只有明确的「不存在 coding plan」消息才进入无套餐空态；其他业务 500 保留为刷新错误，不再误导用户检查 Key 类型。
- **GLM 未知使用率**：百分比与可用计数均缺失时跳过该槽，原始 limits 全部不可解析时按结构错误处理，不再伪造绿色 0%。
- **GLM 峰谷提示边界**：仅中国站积分套餐显示 0.5x 积分峰谷口径，Token 套餐与 Global 不再展示未经确认的计费提示。
- **GLM 首快照前详情请求**：首次配额尚未产生快照时不创建空合成卡片，也不发起详情网络请求。
- **Kimi 冲突提示**：5h 计数与 ratio 冲突只提示一次；扁平与嵌套旧窗口均能正确识别来源，不再漏报或显示「5 小时、5 小时」。
- **GLM 可选组织上下文**：新增 `aiQuotaDashboard.glmOrganizationId` / `glmProjectId`，仅在两者都填写时附加 `Bigmodel-Organization/Bigmodel-Project` 头，供 `type=1` 仍空数据的新组织账号手动配置。
- **GLM 用量估算**：credit-usage 详情展示 Cache 命中率、日均积分，并按“每周剩余积分 ÷ 日均积分”给出周额度预计可用天数；卡片和状态栏同步显示。
- **GLM 首屏详情懒加载**：主刷新只取配额/订阅/附加权益，当日与范围详情由详情面板按需请求，避免详情接口拖慢首屏。
- **GLM MCP credit 序列口径**：`usageType=MCP` 的 `creditsUsage` 聚合序列不再被误映射为 `mcpCallCount` 次数序列，工具积分图表按积分序列渲染。
- **GLM 旧套餐探测减负**：`TOKENS_LIMIT` 套餐短时禁用 credit-usage 探测；monitor 频率限制业务码归一化为“请求频率过高，请稍后重试”。
- **GLM credit-usage 真实结构适配**：按真实返回的 `modelUsage/mcpUsage` 嵌套 camelCase schema 解析 `xTime/periodTypes/summary.value/trend` 与分项积分序列。
- **GLM MCP 分项补位**：`quota/limit` 的 `TIME_LIMIT.usageDetails` 现在会在旧 `tool-usage` 为空时展示到工具详情与状态栏。
- **GLM 展示优化**：侧边栏首屏直接显示非零 MCP 明细，会员有效期追加“约 N 天后”，状态栏 tooltip 标明 Token/积分套餐口径。
- **GLM 旧 balance 边界**：`GET /api/coding/paas/v4/users/me/balance` 实测 404，文档标记为不可依赖，不作为额度来源。

## [2.0.1] - 2026-11-17

### 修复 (Fixed)

- **服务移除后的设置列表残留**：确认移除后立即收起内联确认面板，使最新服务配置正常驱动列表重渲染；取消或 Escape 关闭面板时补齐此前暂存的数据更新，避免关闭自动刷新后长期显示已移除服务。

## [2.0.0] - 2026-11-17

### 破坏性变更 (Breaking Changes)

- **收敛为仅 VSCode 扩展**：完整移除浏览器插件及其共享代码、平台清单、构建脚本、产物与 CI/release 任务；发布资产仅保留 VSIX。
- **移除 Data Bridge**：删除本地数据接收服务器、协议、Bridge 服务、相关 Webview/设置/状态栏分支和测试；不再存在浏览器推送或其他自动数据来源。
- **移除 MiMo 支持**：删除 MiMo Provider、卡片、样式、设置、状态栏、测试和 API 文档；内置服务仅保留 GLM Coding Plan (CN) 与 Kimi Membership。
- **认证仅保留手动 API Key**：`ServiceProfile.dataSource` 及运行时分支删除。GLM 使用手动 API Key，Kimi 仅使用 `sk-` 前缀 Code API Key。
- **旧数据一次性清理**：2.0 首次激活时自动删除旧 Data Bridge、MiMo 与 bridge-fed GLM/Kimi profile，以及这些 profile 对应的 Secret 和历史；同时清理孤儿历史、旧 Bridge 状态与旧 Bridge 迁移标记。

### 新增 (Added)

- **Kimi 新版配额响应支持**：解析 `usages.limit_5h` / `limit_7d` / `limit_month_total` / `limit_month_code`，`used_ratio` 按 0–1 比例处理并兼容数字字符串，`reset_time` 复用时间解析。
- **Kimi 可选月度槽**：接口返回有效月度总额或 Coding 比例池时追加对应槽位；字段缺失或非法时不显示月度，不伪造 0%，不假设所有账号都有月度配额。
- **Kimi 真实旧响应兼容**：旧 `usage` / `limits` 继续支持，并补齐 `limits[].window` / `detail` 嵌套及 `resetTime`；旧 5h/7d 计数窗口保持主选，新比例池仅在对应旧窗口不可用时回退。全部窗口缺失或无效时抛出结构异常。
- **Kimi Membership 等级徽章与降级提示**：使用同一 API Key 并行请求 `/coding/v1/me`，将 `user_level_name` 显示为「会员 · 等级」头部徽章；会员请求失败或字段为空时，正常配额卡显示「会员等级暂不可用，配额不受影响」，不影响配额获取。
- **仪表盘可访问性与交互优化**：统一原生紧凑布局、共享图标与状态样式，补齐键盘标签导航、ARIA、表单标签、可见焦点、reduced-motion 和窄栏适配；加载、错误、空态及危险操作均有明确反馈，页内确认不再重复触发原生确认框。

### 变更 (Changed)

- **2.0 清理迁移**：`activate()` 在读取 profiles 和启动轮询前等待清理完成；保留 manual GLM/Kimi profile、Secret 和历史并剥离遗留 `dataSource`，来源不明的早期 GLM/Kimi 与未知 kind 保守保留。清理标记最后写入，失败可在下次激活幂等重试。
- **GLM 详情合并归位**：`mergeDetailRanges()` 迁至 `src/services/glm/detailRanges.ts`，继续在全局刷新时保留已懒加载的 week/month 详情；相关测试同步迁移。
- **GLM 请求并行化**：配额、订阅及当日模型/工具详情四个独立请求同批发起，保持原有错误降级和返回结构。
- **工程边界精简**：服务注册表与 Webview 卡片注册仅 GLM/Kimi；package 升级为 2.0.0，开发、构建、测试与发布流程仅面向 VSCode。
- **发布类型门禁**：新增 `typecheck:webview` 并接入 CI 与 `vscode:prepublish`，防止仅检查 Extension 就将 Webview 类型错误带入 VSIX；补齐 GLM 核心解析与 Webview 纯逻辑测试，Lint 达到零警告。
- **Release 完整质量门禁**：Release 在 compile 后按 lint → `typecheck:webview` → test → build → package 顺序执行，任一失败均阻断 VSIX 打包、Artifact 上传与后续发布，不再只凭编译和打包发布。
- **缺 Key 与 stale-while-error 状态**：`ServiceData` 新增 `noKey` 和 `staleError`。缺 Key 显示独立配置卡且不发请求、不缓存；刷新失败但存在旧正常快照时保留 slots、GLM 详情、历史与原 `updatedAt`，显示过期提示和重试，不再直接清空为错误卡。stale 使用 300 秒错误缓存，成功后自动恢复新鲜状态。
- **GLM 详情状态与可访问性**：新增按范围保存的 `detailStates`（loading/ok/error），请求按 `serviceId:range` 去重，空响应、模型与工具数据同时缺失或异常均进入可重试错误态；全局刷新保留范围状态，完成时基于最新快照合并。详情面板以复合 `aria-labelledby` 同时关联当前用量类型和时间范围标签，并同步加载语义。
- **Kimi 官方 CN/Global endpoint**：服务设置可编辑 `https://api.kimi.com` 或 `https://api.kimi.ai`，usages 与 me 始终共用归一化官方 HTTPS origin；非法、非官方或不安全 endpoint 回退 CN 默认站，不将 Key 发往自定义第三方主机。
- **Key 掩码与 endpoint 保存契约**：设置页只接收 `API_KEY_MASK` 或空串，明文 Secret 仅在 Extension Host 内读取并用于 API 请求。Key 与 endpoint 均遵循 undefined 保留、空串清除、新值替换；GLM 未渲染 endpoint 控件时不提交该字段，保留已有配置。掩码只用于显示，不是加密值。
- **全局设置校验反馈**：Webview 增加空值、有限数字、范围和步长预检；Extension 在三项全部通过后才写 Settings，并通过 `saveGlobalResult` 返回成功或字段级失败，设置页显示对应字段错误，不再静默替换空值或在校验未完成时开始部分写入。
- **Provider 安全降级日志**：`QuotaProvider.fetch()` 与 `DetailProvider.fetchDetail()` 支持可选 logger；GLM 订阅/模型/工具与 Kimi 会员等级降级记录安全错误 message，不记录 Key、Authorization、`responseBody` 或个人资料。
- **启动不等待首轮网络**：首次配额拉取改为后台执行，激活与轮询定时器不再等待网络完成；v2 清理迁移仍先于 profiles 读取和轮询。
- **凭证规范化与认证引导**：配额拉取在 Secret 读取后统一 trim，空白值进入 `noKey`；Kimi Code API Key 请求前同样 trim，空值或非 `sk-` 凭证在请求前给出引导，usages 401 返回不含响应详情的 Key 检查提示。
- **未知服务类型数据保护**：公开保存/新增命令拒绝非法 kind，不再回退默认 GLM；保存已删除的 profile 会失败且不改写 Secret 或配置。Webview 对未知 kind 仅显示转义后的只读信息与删除入口，不渲染凭证或编辑表单。

### 修复 (Fixed)

- **2xx 非 JSON 响应误判**：`getJson`/`postJson` 对缺失 Content-Type 或 Content-Type 非 JSON 的 2xx 响应显式抛出安全错误，兼容 charset 与 `+json`；相关 message 不含响应正文，缺 Content-Type/非 JSON 错误也不携带 `responseBody`，避免登录页或网关错误被当作配额数据。
- **过期数据污染历史与预警**：`isFreshServiceData()` 统一排除主错误、noKey 和 stale 数据，并应用于历史保存内部、调用方过滤和配额预警；stale 旧快照不会生成新历史点、更新 `updatedAt` 或触发新预警。
- **GLM 详情永久加载与并发覆盖**：详情失败不再停留在无终态 loading，错误可重试且不清空其他范围；相同范围并发请求复用同一任务，延迟完成不会用旧快照覆盖并发刷新的配额或 stale 状态。
- **掩码误写与配置误删**：掩码、缺失或非 string Key 在保存前统一映射为「不修改 Secret」，只有明确空串才删除；未渲染的 GLM endpoint 不再被缺省消息意外清空。
- **降级不可诊断**：Kimi 会员等级不可用和 GLM 可选详情/订阅失败现在具有安全日志，Kimi 正常配额卡同时提供明确的等级不可用提示；这些改动不声明任何账号的线上字段或等级必定可用。
- **刷新、删除与详情并发**：配额和详情网络完成后均基于最新快照合并；服务删除后的迟到详情无论成功、为空或失败都丢弃，不复活卡片、缓存或历史。刷新及首轮视图异常会收敛 `refreshingIds`，后台首轮异常具有显式兜底。
- **损坏历史恢复**：损坏存储与非数组历史按空历史恢复，非法条目被过滤且保留合法旧点；保存前按当前 `activeIds` 排除已删除服务，避免迟到快照写回历史。
- **Kimi 空值与有效窗口回退**：`null`、`undefined` 与空白计数不再被强制转换为 0；无效 5h 窗口会跳过并选择最短有效窗口，旧窗口不可用时继续回退有效 ratio 池。
- **Webview 确认与状态清理**：确认面板展开时跳过轮询重渲染，避免销毁操作状态；按当前 profiles 清理已删除服务的前端卡片状态。
- **状态栏 stale 提示**：`staleError` tooltip 明确当前显示上次成功数据，并展示经 Markdown 转义的刷新失败原因。
- **Release 发布说明提取兼容性**：版本标题边界改用纯字符串定位，避免新版 awk 将转义方括号视为非法正则而阻断发布。

## [1.2.0] - 2026-09-22

### 浏览器扩展

- **闲置门控**：基于 `chrome.idle`——系统空闲/锁屏时不再创建续期页（冻结态下页面无法换发令牌，开页纯属垃圾），进入空闲/锁屏时立即关闭在跑的续期页，恢复 active 后由后续周期按需重开。修复「后台长时间不操作时续期页打开后不关闭」；双端 manifest 新增 `idle` 权限（无警告，存量用户更新无感知）
- **续期令牌入库并发锁**：`saveKimiTokenRelay` 的读-比较-写临界区纳入互斥锁，多标签页毫秒级交错上报不再可能让镜像倒退
- **修复 `kimiAutoRefresh` 默认值链路矛盾**：`config.js` 字面默认 `false` 与判定语义 `!== false`（默认开）互相矛盾，且 `saveConfig()` 会把 false 固化落盘导致新用户添加 Kimi 服务后续期被静默禁用、401 自愈链同被拦截——默认值统一为 `true`，popup 开关文案同步更新为「无 kimi.com 标签页时自动后台续期」
- **删除 MiMo 缓存凭证探测死路径**：`probeCachedCredential` 手动设 `Cookie` 头会被浏览器静默丢弃（forbidden header），探测 100% 按未登录应答并误删可能仍有效的缓存凭证——整体删除，`missing` 时直接走后台刷新链；随之死透的 `loadCredentialCache`/`clearCredentialCache` 一并删除
- **Kimi 网页路径解析对齐**：`readFreshRelayToken` 新鲜度判定改为与 kimi-relay 相同的 JWT exp 口径（死令牌不再被 popup 首屏直读采用）；三处 + 兜底分支共四处裸 `new Date(resetTime)` 统一走 `toResetTimestamp`（秒/毫秒/ISO 三态兼容）；`parseWindowSlot` 不再盲取 `limits[0]`，改为与 Code API 路径相同的「精确匹配 5h 窗口 + 最短窗口兜底」
- **GLM 凭证探测修正**：5xx 等非 401 失败不再误报 `valid`（判 `unknown`）；GLM API Key 读取收敛为 `api/glm.js` 单一可信源（探测侧同步获得 dashboardConfig 自愈重播种，消除「探测报 missing 但拉数正常」的状态割裂）
- **重传队列加固**：`retryPending` 失败路径补持久化（重试计数不再因 SW 重启归零导致 3 次上限永不达成）；`loadPending` 冷启动加 gate，消除恢复挂起期间事件插队覆盖存储、旧队列条目丢失的竞态
- **交互与数据流修复**：popup 保存按钮不再因 `CONFIG_UPDATED` 同步端口探测而最长阻塞 ~22s（改非阻塞应答）；独立仪表盘默认注入的服务 `saveConfig()` 落盘（修复「页面有卡但 Data Bridge 不推送」）；`templates.js` 对非字符串 `toolName` 加防护（单卡坏数据不再拖垮整页渲染）；`ensureCookiePermission` 删除不可达的 `permissions.request` 死分支
- **protocol 注释债务**：三处头注释更新为当前事实（`vscode/src/bridge/constants.ts` 镜像已删除，VSCode 侧 runtime 直 import + tsc 走 index.d.ts 类型出口）

### VSCode 端

- **设置页输入不再被轮询冲掉**：services/global 面板改为按数据指纹条件重渲染（指纹变化才重渲染）+ 编辑中守卫（焦点在面板输入控件内则跳过本轮）；tab 切换强制刷新一次。修复「粘贴 API Key 期间被 60s 轮询重置」的输入丢失
- **Bridge 删除服务幽灵数据清理**：`removeServiceAndCleanup` 升为唯一删除路径（`serviceData`/`bridgeDataStore`/Secret/状态栏一并清理），`syncRemoveBridgeServices`/`deduplicateAiProfiles` 复用同一路径；`StatusBar` 新增 `remove(id)` API；`doPullAll` 尾部按 profiles 差集兜底清理
- **配置写并发互斥**：`ConfigManager` 全部读-改-写方法纳入进程级串行锁，消除 bridge 推送（bridgeQueue）与设置页保存（refreshQueue）并发交错的 lost update（用户配置不再被静默抹掉）
- **交互修正**：webview 内手动刷新不再被 AFK 误判「用户离开中」拒绝（人工触发即活动证据）；注册 `onDidChangeConfiguration`，Settings UI 直改 `aiQuotaDashboard.*` 立即生效（轮询定时器热重启）
- **历史数据语义**：`UsagePoint` 显式区分 `percent`/`tokens`（GLM 百分比与绝对量不再混用同一字段）；按日期去重从 UTC 改为本地日期（东八区 0-8 点不再归属前一日）；`pullService` 补传 profiles 与 doPullAll 口径对齐
- **网络健壮性**：`fetch.ts` 增加总时长上限（默认 30s，慢速 drip 响应不再卡死轮询循环）+ 响应体 5MB 上限；Bridge server dispose 切断 keep-alive 空闲连接（停机不再等 5s）
- **防御加固**：`handleDataPayload` 过滤 `[null]` 异常元素（整轮处理不再被拖垮但仍回 200）；`loadHistory` 对写坏的 globalState 返回空 Map；`normalizeBridgeServiceData` 逐 slot 校验 percent 有限数与 label；`requestDetailRange` 在 existing 缺失时构造最小骨架写入（详情结果不再被静默丢弃、前端不再永远 loading）
- **编排层提取重构**：`handleDataPayload` 处理核心提取为 `src/bridge/payload-handler.ts`（副作用经 BridgeRuntime 接口注入，可独立测试），extension.ts 瘦身为接线层

### 工程

- **测试**：145 → **170**（+25：payload-handler 编排集成 6、config 写互斥 3、fetch 超时/上限 4、statusbar `remove` 3、persistence 语义打标与本地日期去重 6、server dispose 1、afk 2）；webview 前端 DOM 测试因需新增 jsdom 类依赖暂缓
- **tsconfig 拆分**：extension 程序（`tsconfig.json`，无 DOM lib）与 webview 程序（`tsconfig.webview.json`，含 DOM）分离——extension 侧误用 `localStorage`/`document` 等浏览器 API 编译期即报错（已实证 TS2304）
- **SECURITY.md**：记录「webview 设置页回显完整 API Key」为已知接受风险（CSP 下无第三方注入面；掩码回显方案待需求驱动）

## [1.1.8] - 2026-09-22

### 浏览器扩展

- **修复续期后台页偶发残留不关闭**（根因级修复）
  - 根因 ① MV3 Service Worker 回收截断关页链：令牌收敛后的关页动作原为 fire-and-forget（`void closeRenewalTabs()`），SW 在消息应答后被回收会截断 `query→storage→remove` 异步链，页面残留。两处关页调用全部改为 `await`
  - 根因 ② 续期页「失联」：续期页 URL 的 `#aqd-renewal` hash 会被 kimi.com SPA 经 history API 抹掉，此后识别完全依赖 tabId 跟踪表；而跟踪表读-改-写无锁，并发 sweep/关页/开页之间后写者用旧快照覆盖，会把刚登记的记录抹掉——hash 已没的续期页对所有清理路径永久不可见（典型症状：配额数据正常显示，页面超过 15 分钟存活上限仍不关闭）
  - 修复：`chrome.tabs.onUpdated` 导航提交期捕获续期页——提交时 hash 必然存在，抢在 SPA 抹除前登记 tabId（复用已有 tabs 权限，不新增权限）；跟踪表全部读-改-写纳入模块级互斥锁；跟踪表读写失败由静默改为 `console.warn` 告警；读取失败时不再按空表写回（防误抹既有记录）
  - 新增 `sweepRenewalTabs()` 周期清扫：由 healthCheck alarm（≤60s）强制执行 15 分钟龄回收，与 relay 链解耦——镜像收敛后 relay 不再进入续期分支，此前残留页永远等不到回收时机
  - 剪枝加固：跟踪表死条目剪除前经 `chrome.tabs.get` 逐条核实（URL 过滤查询瞬态漏查 ≠ 页已关闭）；页还在但已导航离开 kimi.com 的残留页超龄同样回收，跟踪表不再无限悬挂
  - 提示：旧版本已失联的残留 pinned kimi.com 页需手动关闭一次，之后不再产生

## [1.1.7] - 2026-09-21

### 浏览器扩展

- **续期后台页关闭策略调整**：续期页是扩展内部实现细节，**无论标签页是否处于激活/被查看状态，续期成功后下一个周期（≤60 秒）即自动关闭**，换发失败时 15 分钟龄强制回收兜底（此前「绝不关闭激活页」的保护会导致常驻：`tab.active` 的语义是「某窗口的选中页」，非聚焦窗口的选中页会在用户毫无感知的情况下被永久保护）
- **续期页关页链路增加诊断日志**：`关页检查`（命中数/关闭数）、`已关闭 N 个续期后台页`、`关闭续期页 xxx 失败` 告警，关页异常可凭日志直接定位环节
- 修复 release 工作流浏览器打包：改用 `bash build.sh` staging 流程 + 打包内容断言（IIFE bundle / `protocol/` / `shared-ui.js`），修复 v1.1.6 GitHub Release 资产缺 `shared-ui.js` 与 `protocol/`、`background.js` 未 bundle 的问题（已回填 v1.1.6 资产）

## [1.1.6] - 2026-09-20

### 浏览器扩展

- **修复 Kimi 网页凭证无法自动续期**（架构级修复）
  - 根因 ① 续期判定只看 `capturedAt`：续期后台页加载时 content script 立即重报页面 localStorage 里的旧令牌，旧令牌借新时间戳伪装「新鲜」，等待逻辑误判成功并提前关页，页面异步鉴权永远没机会写入新 access_token（症状：凭证只能手动开 kimi.com 后刷新）
  - 根因 ② MV3 Service Worker 在纯定时器长等待（15s 等加载 + 20s 轮询）下约 30s 即被回收，`finally` 不执行导致续期页永久残留；残留死页又被宽松的「pinned + 非激活」复用匹配命中，续期链被一页死卡死、永远开不出新页
  - 修复：令牌新鲜度改按 JWT `exp` 判定（60s 余量，非 JWT 回退 capturedAt）；镜像保存拒绝同一令牌或 exp 更早的滞后令牌覆盖（防毒化 + 防多标签页镜像倒退）；续期架构重构为 fire-and-forget——开/重载续期页后立即返回、SW 内零长等待，新令牌经镜像收敛由 relay 周期自然消费；续期页以 URL `#aqd-renewal` hash + tabId 跟踪表双标识，镜像变新鲜或页龄超 15 分钟自动关闭，死 tabId 自动剪除；新令牌入库后通知闭环——popup/dashboard 即时单服务刷新 + VSCode 即时推送（不再等 healthCheck 周期）
  - 加固：绝不自动关闭用户正在查看的激活续期页；并发 401 双请求并发护栏 + 30s 最小创建窗口防开页抖动；`kimiAutoRefresh` 关闭时不开页的行为保持；401 → 作废 → 强制重续期自愈闭环保留（最坏频率 ≥1 次/5 分钟）
  - 提示：历史版本残留的无标记 pinned kimi.com 页需手动关闭一次，之后不再产生

### 工程

- 完善 `.gitignore`：新增密钥/证书类（`*.pem` / `*.key` / `*.crx`）、Firefox web-ext 输出、合并残留（`*.orig` / `*.rej`）、Windows `desktop.ini`、pnpm/lerna 调试日志；加入 Serena 工具本地上下文目录 `.serena/`

## [1.1.5] - 2026-09-05

### 共享（浏览器扩展 + VSCode）

- **Cookie Bridge 更名为 Data Bridge，改为推送配额数据、不再传输凭证**（⚠️ 架构级变更）
  - 浏览器扩展不再向 VSCode 推送任何凭证（Cookie / API Key 均不推），改为浏览器端用自身凭证（Kimi 网页令牌 / MiMo Cookie / GLM API Key）调 API 拉取配额数据，把配额数据推送给 VSCode 展示
  - 协议端点由 `POST /cookies` 改为 `POST /data`；`source` 由 `ai-quota-cookie-bridge` 改为 `ai-quota-data-bridge`；payload 结构改为 `{source, timestamp, data: [{kind, serviceData}], activeKinds, displayNames}`（`serviceData` 即各服务的 ServiceData + 扩展字段，不含任何凭证）；端口范围 `[37100..37110]`、`/health` 探测密钥、`X-Auth-Token` 机制不变
  - VSCode 端：`handleCookiePayload()` 重写为 `handleDataPayload()`——更新 Bridge 状态（`connected` / `lastPushAt` / `receivedKinds`）→ 自动创建/更新对应 AI 服务（`dataSource='bridge'`）→ `serviceData` 写入 `bridgeDataStore`（模块级 Map，活到下次推送）→ 热重载 `updateView()`；bridge 数据源的 AI 服务不再发网络请求、不需要也不存储 Secret 凭证
  - **迁移清理**：Secret Storage 中历史遗留的 bridge 凭证由一次性迁移 `migrateBridgeCredentials()` 清理，完成后写入标记 `aiQuotaDashboard.bridgeSecretsCleared`；手动配置（`dataSource='manual'`）服务不受影响
  - 浏览器端：`relay.js` 重写为 `gatherAllQuotaData()`（复用 `api/{glm,kimi,mimo}.js` fetcher）+ `relayData(force)`（保留互斥 / 防抖 / 重试队列）；`chrome.cookies.onChanged` 不再触发推送（保留 `cookieChanged` 广播用于浏览器端单服务刷新）；凭证失效检测 + 自动刷新机制保留（浏览器自身拉数依赖有效 Cookie）
  - Bridge 状态字段 `receivedCredentials` 更名为 `receivedKinds`；内部 kind 仍为 `'bridge'`（无迁移），CSS 类名 `.bridge-*` 未改
  - 已知行为：bridge-fed 服务被移除后，若浏览器仍推送该 kind 会自动重建；推送数据带 `history` 时会与本地历史按日期去重合并
  - **兼容性**：要求浏览器扩展与 VSCode 扩展同步更新，旧版（凭证推送协议）浏览器扩展无法连接新版 VSCode
- **background.js 按职责拆分 + esbuild IIFE 打包链落地**
  - `browser-common/scripts/background.js`（1585 行单文件）拆分为瘦入口（346 行，仅 init 流程 + 事件监听注册 + 跨模块编排）+ `scripts/lib/` 六个子模块：`config-sync.js`（监控目标 / 显示名称 / 刷新间隔，ESM live binding 共享可变状态）、`bridge-client.js`（Bridge 端口发现 / 推送 / 重试队列 / 互斥锁）、`cookie-utils.js`（Cookie 多策略读取 / JWT 挑选 / 凭证 TTL，纯工具层）、`credential.js`（凭证缓存 / TTL / 失效探测 / 后台标签页刷新）、`kimi-relay.js`（Kimi access_token 被动镜像）、`relay.js`（凭证采集 / 推送 / 防抖与频率限制）；依赖单向无循环（relay → credential → config-sync 等），纯剪切-粘贴零行为变更（bundle 多重集合 diff 仅 2 个机械封装函数差异）
  - 新增 `vscode/esbuild.browser.mjs` + npm script `build:browser`：background 入口打包为 IIFE 单文件（target es2020、不 minify 便于审查），lib/ 与 protocol/ 全部内联，产物写入 `build/staging/{chrome,firefox}/scripts/background.js`
  - `build.sh` 重构为 staging 架构：`build/staging/{chrome,firefox}/` = 平台 manifest + icons + rsync(browser-common 全部) + esbuild bundle 覆盖 → 改写 staging manifest version → zip 从 staging 打；源码树 chrome/、firefox/ 全程零接触，彻底消除旧「复制进源码树 → 打包 → 清理」的污染-清理 dance（构建中断不再残留）；zip 显式清单中 `scripts/` 展开为 `scripts/background.js`（IIFE bundle）+ `scripts/kimi-content.js`，`scripts/lib/` 已内联不进包
  - CI `browser` job 同步新流程：npm ci（esbuild）→ `bash build.sh` → `unzip -l` 断言 `scripts/background.js` 与 `protocol/index.js` 在两平台包内；vsce 打包排除 `esbuild.browser.mjs`
  - 开发态零影响：源码树 manifest 仍指向 ESM 源码（`scripts/background.js` 直载 `scripts/lib/*` 与 `protocol/`，两浏览器 `type: module` 均支持），unpacked 加载路径不变；content script（`kimi-content.js`）不拆不动（classic 注入限制）
- **新增 protocol 共享层（`browser-common/protocol/`）**：Data Bridge 推送格式、端口列表、探测密钥、消息 action 名与 relay/重试/超时阈值收敛为单一可信源（纯 JS ESM + JSDoc typedef，`index.js` 唯一入口 + `index.d.ts` 类型出口）
  - 浏览器端接线：`background.js` / `popup.js` / `shared-ui.js` / `api/kimi.js` 改为经 `protocol/index.js` 引用（`dashboard.js` 经扫描无协议字面量，零改动）；`kimi-content.js` 因 content script 只能 classic 注入无法 ESM import，保持自包含并进漂移守卫白名单
  - VSCode 端：凭证校验 `hasBridgeCredentials()` 由 server 内联逻辑上移至 protocol；`server.ts` / `extension.ts` 的运行时常量与类型经 esbuild 管线落地后已直 import 单一可信源（原 `vscode/src/bridge/constants.ts` 镜像仅存在于过渡窗口，见下方「VSCode 端」构建管线条目）
  - 新增 `vscode/src/bridge/protocol.test.ts`：payload 构造与校验契约（空凭证/单凭证/全凭证）、action 名集合完整性、镜像与 protocol JS 模块逐值等价、漂移守卫（fs 扫描双端源码，白名单外断言无裸 `37100` / 探测密钥 / action 字面量）
  - `build.sh` 打包清单补 `protocol/` 目录（zip 为显式清单制，需显式加入方能入包）
  - `vscode/package.json` devDependencies 引入 `esbuild`（浏览器 bundle 已由 background 拆分条目消费；VSCode 侧 bundle 见下方构建管线条目）

### VSCode 端

- **Kimi 服务摘除订阅类死字段**：VSCode 端 Kimi 已单路径 Code API（响应不含订阅/会员信息），彻底移除恒为 `undefined` 的 `level` / `membershipTitle` / `currentEndTime` / `nextBillingTime` / `subscriptionStatus` / `subscriptionActive` / `balances` 扩展字段及 `KimiBalance` 类型；同步清理卡片模板（会员等级徽章 / 会员有效期行）、状态栏 tooltip（等级徽章 / 会员有效期）与专属样式中的死渲染分支
- **构建管线：esbuild 打包 + protocol 直切**
  - 新增 `vscode/esbuild.config.mjs` + npm script `build` / `clean` / `watch`：扩展入口 `src/extension.ts` 打包为 `out/extension.js`（cjs 单文件 bundle，`external: ['vscode']`，target node16，不 minify 便于审查，sourcemap 不进包）；webview bundle 段就绪（`src/webview/main.ts` → `media/dashboard.js`，iife），入口落地后自动启用
  - `tsc` 转为纯类型检查（`tsconfig` `noEmit`），解除 rootDir 限制：删除 `vscode/src/bridge/constants.ts` 运行时镜像，`server.ts` / `extension.ts` 直 import `browser-common/protocol/` 单一可信源；契约测试镜像等价段改为基线值锁定，漂移守卫白名单同步收紧
  - `vscode:prepublish` 改为 `clean && compile && build`（vsce 打包前必跑 bundle，杜绝陈旧 emit 文件混入包）；CI `vscode` job 增加 Build bundles 步骤与 `out/extension.js` 存在断言；`.vscodeignore` 排除 `esbuild.config.mjs` 与 `media/**/*.map`
- **Webview 前端 TS 化（构建期编译替代字符串模板）**
  - 新增 `vscode/src/webview/`：`main.ts`（入口：acquireVsCodeApi + updateData/switchToSettings 消息路由 + 渲染调度 + 全局事件绑定）、`shared.ts`（fmtNum/fmtDateTime/escapeHtml/renderSlot/renderService 等）、`settings.ts`（设置页渲染与事件，数据驱动无 kind 硬编码）、`cards/kimi.ts` / `cards/mimo.ts`（卡片模板）——全部 1:1 迁移自字符串版（`dashboard/templates/{shared,settings}.ts` 与 kimi/mimo 的 `template.ts`），函数逻辑与 DOM 输出逐行等价，仅增加类型注解与模块化；消息/payload 契约类型化（`webview/types.ts`，与 extension 侧 postMessage 一致）
  - `webviewView.ts`：`getHtml()` 切换为外链 bundle（`<script nonce src=asWebviewUri(media/dashboard.js)>`）+ 服务设置元数据注入（`window.__AQD_SETTINGS_META__`）+ compat prelude（暴露 GLM 字符串模板依赖的全局 `vscode` / `serviceTemplates` / `escapeHtml` / `fmtNum` / `fmtDateTime`，迁移期临时，C-3.3 随 GLM 卡片迁移一并移除）；CSP `script-src` 改 `'unsafe-inline' ${cspSource}` 双允许（inline 字符串模板 + 外链 bundle）；HTML 骨架与 styles 注入方式不变
  - `renderService` 分发：bundle 内置注册表优先，未命中回退 `window.serviceTemplates`（GLM 字符串卡片经 prelude 注册于此）；kimi/mimo 的 `templateScript` 停止注入，`ServiceDescriptor.templateScript` 字段转为可选（迁移期仅 GLM 保留）；bridge 卡片无模板（仪表盘过滤 kind='bridge'，前序版本已移除）
  - 删除字符串版模板（`dashboard/templates/` 目录与 kimi/mimo 的 `template.ts`）；`tsconfig` lib 补 `DOM`（webview 侧 DOM API 类型）
- **字符串模板体系最终移除（构建期编译收官）**
  - 删除 `services/glm/template.ts`（最后一个字符串模板）与 `ServiceDescriptor.templateScript` 字段——卡片渲染唯一通道为 `src/webview/cards/` 经 esbuild 打包的 `media/dashboard.js`
  - `webviewView.ts` getHtml 收为两段 script：设置元数据注入（`window.__AQD_SETTINGS_META__`，数据通道保留）+ bundle 外链；compat prelude（`vscode` / `serviceTemplates` / `escapeHtml` / `fmtNum` / `fmtDateTime` 全局暴露）整段移除；CSP `script-src` 收紧为 `'nonce-<random>' ${cspSource}`——不再允许 `'unsafe-inline'`，唯一 inline（元数据注入）经 nonce 精确放行
  - bundle 侧收尾：`renderService` 删除 `window.serviceTemplates` 回退分支（内置注册表唯一分发）；`vscodeApi` 改为 bundle 直接 `acquireVsCodeApi()`（prelude 不再代持）；GLM 卡片移除迁移期的 `stopImmediatePropagation` 短路（字符串版重复委托已不存在）；webview `types.ts` 清理 prelude 服务的 `declare global`（仅保留 `__AQD_SETTINGS_META__`）
- **GLM 卡片 TS 化（构建链 epic Lane C-3.2，字符串模板迁移收尾）**
  - 新增 `vscode/src/webview/cards/glm.ts`（408 行）：1:1 迁移自 `services/glm/template.ts` 字符串版（358 行）——前端状态管理（`glmStates` / `getGlmState`）、头部（等级徽章/会员有效期行）、配额卡（MCP detailLine 分支）、SVG 折线图（grid/单点 circle/全零兜底）、模型·工具汇总、主/子 Tab 渲染与切换、`requestDetailRange` 懒加载、GLM 专属点击委托（并入模块自持 `document` 监听器）；函数逻辑与 DOM 输出逐行等价，仅增加类型注解与模块化（prelude 全局 `escapeHtml`/`fmtNum`/`fmtDateTime`/`vscode` 改为从 `shared.ts` 导入，glm 私有 `formatDateTime`/`fmtTokens` 保持模块私有）；`webview/types.ts` 无需改动（`GlmServiceData` 直 import 服务侧类型）
  - `main.ts` 注册 `registerGlmCard()`（与 kimi/mimo 同模式），GLM 卡片自此走 bundle 内置注册表分发；字符串版模板暂留注入（死重，C-3.3 统一移除 prelude/字符串/`window.serviceTemplates` 回退，本 lane 不动）
  - 点击委托迁移期保护：bundle 监听器先注册先触发，命中 GLM Tab 点击时 `stopImmediatePropagation` 短路后注册的字符串版同款委托——其内部 `state.data` 恒为 `null`（renderCard 已被内置注册表遮蔽），否则 sub-tab 分支会把已渲染详情覆盖为 loading 并重复 `postMessage` 触发多余详情请求；GLM Tab 与帮助/删除按钮目标互斥，短路不影响 main.ts 通用委托，字符串版删除后该调用自然成为无操作
  - 等价性验证：git HEAD 字符串版 vs 新 bundle 同输入输出逐字节对比 80 用例全绿（card 段 29 / svg 段 12 / tabs 段 39，覆盖 XSS 转义、空 series、单点 circle、resetsAt 缺省、MCP detailLine 分支、懒加载分支、多状态序列、模拟点击行为序列）；webview bundle 22192 → 35814 B（+13622 B）

## [1.1.1] - 2026-09-04

### 新增 (Added)

- **Kimi 请求头适配 2026 年 WAF 收紧**（VSCode 端 + 浏览器扩展全链路）
  - `vscode/src/services/kimi/provider.ts`：请求携带完整 Chrome UA（替换原残缺 UA，残缺/默认 UA 会被 WAF 直接拒绝）、`r-timezone` 头（本地 IANA 时区，惰性求值缓存）、`Cookie: kimi-auth=<token>` 与 `Authorization: Bearer` 并存（web 会话要求 Cookie 形态凭证，仅 Bearer 不够）
  - `browser-common/api/kimi.js`：请求补 `r-timezone` 头；UA 与 Cookie 由浏览器 fetch 自动携带（真实浏览器 UA + kimi.com 域 Cookie，手动设置会被浏览器禁止/覆盖）
  - `browser-common/scripts/background.js`：`probeCachedCredential` 与 `checkCredentialValidity` 两处凭证探测同步补 `r-timezone`，避免 WAF 误拒导致误判凭证失效、触发可见标签页刷新死循环
- **Kimi eyJ JWT Cookie 扫描兜底**（浏览器扩展）
  - `kimi-auth` Cookie 缺失/改名时，扫描 `.kimi.com` 域下 value 以 `eyJ` 开头（JWT 头 base64 特征）的 Cookie 作为凭证
  - 新增 `pickJwtCookie()` 二级选择：先过滤 eyJ 形态，再优先取名字匹配 `auth`/`token`/`session`/`jwt` 的 Cookie，无名字匹配时回退取第一个（避免误扫埋点/A-B 实验 cookie）
  - 覆盖采集（`gatherAllCookies`）、本地缓存、推送提取（`relayCookies`）、凭证刷新（`loadCredentialViaBackgroundTab`）全链路；`api/kimi.js` 读取 Cookie 时同样兜底
  - `chrome.cookies.onChanged` 对 Kimi 域新增：Cookie 名字不在监听名单但 value 呈 JWT 形态时，同样视为凭证变化即时触发推送（其它 kind 行为不变）
- **Kimi 401 服务端原因诊断**
  - 401 时从响应体提取 `debug.reason` / `code` 拼入认证错误消息，便于区分凭证过期/风控等服务端原因（VSCode 端 `buildAuthError()` + 浏览器端 `kimiPost`）
- **Kimi 鉴权机制适配（浏览器侧，被动镜像）**：Kimi 已废弃 `kimi-auth` Cookie（停止续期 + 签名密钥轮换），网页端改用 localStorage `access_token`（~15 分钟）/ `refresh_token`（~90 天）令牌对
  - 新增 `scripts/kimi-content.js` content script：注入 kimi.com 页面镜像 localStorage 令牌（启动上报 + storage 事件 + 60s 轮询三重触发），**不调用 RefreshToken 端点**（单消费者，接管会踢网页下线）
  - `background.js`：新增 relay 存储（内存 + storage.local 双写）与按需索取（向打开的 kimi.com 标签页广播询问，2s 超时）；`relayCookies` 供值链改为 relay access_token 优先，legacy cookie 链降为兜底；payload 结构不变（VSCode 端零改动）
  - `api/kimi.js`：popup/dashboard 优先向 background 索取 relay token，legacy cookie 读取保留为兜底；无凭证引导文案更新
  - `chrome`/`firefox` manifest 注册 content_scripts（`https://www.kimi.com/*`）
  - 注入兜底与诊断：新增 `scripting` 权限，relay 为空时自动 `chrome.scripting.executeScript` 编程注入已有标签页（免手动刷新页面）；`tabs.query` 补裸域匹配；content script 空值必应答附 `foundKeys`、上报长度日志，Service Worker 日志可自诊断「脚本未注入 / key 名不符 / token 为空」三类故障
- **浏览器端 — 共享 UI 工厂 `shared-ui.js`**
  - 抽取 popup.js 与 dashboard.js 几乎逐行重复的页面逻辑为 `createSharedUI(options)` 工厂（542 行）；页面差异（Bridge 状态卡、自动刷新开关、空态文案、按钮文字等 13 项）经选项注入，两页既有行为与 DOM 约定完全不变
  - popup.js 754→355 行、dashboard.js 511→117 行；页面专属逻辑保留在各自文件（popup：Bridge 状态检测与服务管理；dashboard：默认服务初始化、GLM 快速添加）
- **浏览器端 — 本地凭证缓存 24h TTL + 手动清除**
  - `glmApiKey`（storage.local 副本改为 `{ value, capturedAt }` 对象）、`kimiTokenRelay`、`mimoCredentialCache` 三处凭证缓存统一附加 24 小时 TTL，过期自动失效并重新采集，避免向 VSCode 推送陈旧凭证
  - popup 设置页新增「清除本地凭证缓存」按钮，一键清除上述三个存储键
- **浏览器端 — Kimi 双模式凭证**（与 VSCode 端单路径决策配套）
  - 模式① 网页 token relay（主路径）：复用 content script 镜像的 localStorage `access_token`，展示频率限制明细 / 本周用量 / 月度权益额度 3 槽全量
  - 模式② Code API Key 手动配置（兜底）：popup 设置页粘贴 `sk-` Key，无网页会话时仍可查看 5h 频限 + 本周用量 2 槽；字段映射与 VSCode 端一致（`usedPercent` 优先、`resetAt` 秒/毫秒/ISO 兼容、`duration === 300 && TIME_UNIT_MINUTE` 精确匹配 5h 窗口，兜底取最短窗口）
- **VSCode 端 — Kimi Code API Key 单路径支持**
  - Kimi 服务仅接受 Kimi Code API Key（`sk-` 前缀，Kimi Code 控制台获取，长期有效）：`GET https://api.kimi.com/coding/v1/usages`（国际站 `api.kimi.ai`）→ 「频率限制明细 (5h)」+「本周用量」2 槽；无订阅信息，`level` / 有效期等扩展字段留空
  - 非 `sk-` 凭证（如网页 JWT Token）直接抛引导错误、不发起任何请求；原网页三要素（完整 UA / `r-timezone` / `kimi-auth` Cookie）请求路径已从 VSCode provider 移除
- **VSCode 端 — 测试扩充（68→114 用例全绿）**
  - 新增 `src/bridge/server.test.ts`（9 用例：Host 白名单、401 未认证、415 Content-Type、413 超限、1MB 请求体上限等）
  - 新增 `src/core/config.test.ts`（14 用例：`saveServiceAtomic` 原子化、Settings 唯一可信源读取、一次性迁移双闸门）
  - `src/storage/persistence.test.ts` 补 4 用例

### 变更 (Changed)

- **历史持久化过滤错误数据点**：`doPullAll` 保存历史前剔除 `err` 态服务数据，避免错误结果污染 30 天历史曲线
- **删除 Bridge 仪表盘死代码模板**：Bridge 卡片本就不在仪表盘渲染（仪表盘过滤 `kind === 'bridge'`），移除 `services/bridge/template.ts`，`templateScript` 置空
- **浏览器端 — 移除 Offscreen 刷新链路与死代码**
  - 整文件删除：`offscreen.html`（Offscreen 刷新文档）、`constants.js`（探测密钥 `BRIDGE_PROBE_SECRET` 收敛回 `background.js` 内定义，与 VSCode 端 `server.ts` 对齐）、`browser-api.js`（预留未用的 API 兼容层）
  - background.js 移除 `loadViaOffscreen` / `loadViaMinimizedWindow` / `loadInvisiblePage` / `refreshCredential` 死链函数；Cookie 类凭证（Kimi/MiMo）自动刷新收敛为 `loadCredentialViaBackgroundTab`（后台非激活标签页）单一路径，GLM 为静态 API Key 无刷新载体
  - Chrome manifest 移除 `offscreen` 权限；build.sh 打包 / 清理清单同步更新
- **浏览器端 — build.sh 版本号自动化**
  - `VERSION` 改从 `vscode/package.json` 读取（唯一可信源，消除多处手工同步）；打包时临时改写打包副本的 manifest version（备份 → 改写 → zip → 恢复），源码树零污染
  - 公共代码同步改用 rsync（排除 `manifest.json` / `icons/`，避免覆盖浏览器专属文件；不可用时回退 cp）
- **VSCode 端 — saveService 原子化**
  - Webview `saveService` 消息处理收敛为 `config.saveServiceAtomic()`：先计算目标终态，再按「Secret Storage 成功 → globalState 落盘」顺序两次写入，杜绝「Key 已换、服务配置未更新」（或反之）的半更新不一致状态（取舍论证见 `config.ts` 注释）
- **VSCode 端 — 全局配置收敛为 Settings 唯一可信源**
  - 刷新间隔 / 预警阈值 / AFK 阈值三项改为从 VSCode Settings 读取（唯一可信源）；`globalState` 旧值仅作回退，并在回退时触发一次性迁移（把旧值搬入 Settings）
  - 防重复迁移双闸门：会话内存闸门（迁移失败自动重试）+ `aiQuotaDashboard.configMigrated` 持久标记（跨会话生效）
- **VSCode 端 — Cookie Bridge 不再消费 Kimi 网页凭证**
  - 浏览器扩展推送的 `kimiAuthToken`（网页 relay token）仍保留在 payload 中（浏览器端自用），Bridge 分发链路照旧写入 Secret Storage，但 Kimi provider 不再使用网页凭证发请求（非 `sk-` 凭证直接引导错误）；GLM API Key 与 MiMo Cookie 分发行为不变

### 修复 (Fixed)

- **请求日志状态码失真**：`fetch.ts` 的 `doRequest` 返回 `{ result, statusCode }` 结构，请求日志不再对成功响应硬编码 `200`，如实记录真实 HTTP 状态码；同时修正该代码块的缩进错位

### 安全 (Security)

- **Bridge 服务器 Host 头白名单校验**：仅放行 `127.0.0.1:<port>` / `localhost:<port>` 形态的 Host 头，拦截恶意网页将自有域名解析到本机地址后发起的 DNS rebinding 攻击
- **`/cookies` 端点 Content-Type 校验**：仅接受 `application/json` 请求体（容忍 `; charset=` 后缀），配合 CORS 预检堵住跨源 HTML 表单 CSRF
- **CORS 允许头补 `X-Bridge-Probe`**：`Access-Control-Allow-Headers` 显式包含自定义探测头，避免未来扩展权限收紧后 `/health` 预检静默失效（当前靠 host_permissions 绕过）
- **澄清 Bridge 威胁模型**：`server.ts` 头部新增诚实声明——探测密钥随扩展公开发布，双层认证的防御边界是恶意网页与其它浏览器扩展（CSRF / 跨源访问 / DNS rebinding），**不防御本地恶意进程**（任何本地进程可访问 `/health` 获取 authToken 伪造凭证推送）；1.0.0 引入探测密钥时隐含的本地进程防护表述以本条澄清为准

## [1.1.0] - 2026-06-24

### 新增 (Added)

- **浏览器扩展支持自定义服务显示名称**
  - popup.js / dashboard.js 设置页服务名称从只读 span 改为可编辑 input
  - 保存时读取输入框值写回 `svc.name` 并持久化，空值回退默认标签
  - dashboard.js `loadService` 补上 `name` 覆盖，修复独立仪表盘页面服务名丢失的 bug
- **Cookie Bridge 双向显示名称同步**
  - 浏览器扩展推送凭证时新增 `displayNames` 字段，携带各 AI 服务的自定义显示名称（kind -> displayName）
  - VSCode 端收到后，对 bridge 数据源的服务自动更新 `displayName`，并在自动创建服务时优先使用浏览器扩展提供的名称

### 修复 (Fixed)

- **浏览器扩展设置页服务名不可编辑**：之前用户无法修改服务在卡片/设置页中的显示名称，现在可直接在「服务」标签页编辑

## [1.0.0] - 2026-06-15

### 新增 (Added)

- **仪表盘无缝刷新**
  - 引入 `refreshingIds`（正在刷新的服务 ID 集合），随 `updateData` 推送给前端
  - 刷新时保留旧数据，对应服务卡片的刷新按钮旋转；不再全屏"数据加载中"占位
  - 首次加载/新增服务时显示轻量加载骨架卡（`renderLoadingCard`）
- **Cookie Bridge 状态整合进「服务」标签页**
  - Bridge 连接徽章、最后同步时间、已连接服务标签（Kimi/MiMo/GLM）、诊断信息整合进「服务」标签页的 Bridge 服务条目
  - 仪表盘不再单独显示 Bridge 卡片（`filter(p => p.kind !== 'bridge')`）
- **独立的 Cookie Bridge 服务卡片**
  - VSCode 扩展新增 `kind='bridge'` 服务，作为独立的状态监控卡片
  - 显示浏览器扩展连接状态、最后同步时间、已接收凭证种类（Kimi/MiMo/GLM）
  - Bridge 状态持久化到 `globalState`（`aiQuotaDashboard.bridgeState`），支持跨会话保留
- **Cookie Bridge 自动分发凭证**
  - 浏览器扩展推送的凭证（`kimiAuthToken` / `mimoCookie` / `glmApiKey`）由 `handleCookiePayload()` **自动分发到对应的 AI 服务**：写入 Secret Storage 并标记 `dataSource='bridge'`
  - 若对应 AI 服务不存在，**自动创建**；并对同一 kind 去重（优先保留 bridge 来源），避免重复卡片
  - 同步移除浏览器扩展已删除的 bridge 来源服务（基于推送的 `activeKinds`）
  - 用户可在 VSCode 服务标签页把任意 AI 服务从 `bridge` 切换回 `manual` 手动输入
- **配额预警通知**
  - `checkQuotaWarnings()` 在配额使用率超过 `warnThreshold` 时弹出 VSCode 警告通知，列出所有超阈值的服务
  - 30 分钟冷却期，避免每次轮询都弹通知
- **VSCode 扩展激活失败保护**
  - `activate()` 增加顶层 try-catch，激活失败时显示错误通知并记录日志
  - Bridge 服务器启动失败时更新 Bridge 状态并记录诊断信息

### 变更 (Changed)

- **Cookie Bridge 按需启停**
  - Bridge 服务器从"扩展激活即无条件启动"改为"仅当用户添加 Cookie Bridge 服务后才启动"
  - 新增 `syncBridgeLifecycle` / `ensureBridgeRunning` / `stopBridgeIfIdle` 管理生命周期；用户移除 Bridge 服务后自动关闭端口
- **tab 结构扁平化（VSCode + 浏览器扩展）**
  - 从两级 tab（仪表盘/设置，设置下含服务列表+全局设置子标签）改为三个平级标签：仪表盘 / 服务 / 设置
- **卡片服务名改用官方名称**
  - GLM Coding Plan (CN) / Kimi Membership / Xiaomi MiMo Token Plan（原为中文翻译）
- **Kimi / MiMo 凭证文案按认证机制区分**（浏览器扩展）
  - Kimi：`kimi-auth` Cookie（JWT 令牌）作 Bearer 认证
  - MiMo：`serviceToken` Cookie 认证
- **浏览器扩展统一凭证推送**
  - `background.js` 不再依赖 `activeKinds` 选择性转发凭证
  - 总是采集并推送全部凭证：`kimiAuthToken` + `mimoCookie` + `glmApiKey`
  - Cookie 变化监听关注所有目标站点 Cookie，不再受服务启用状态限制
  - `init()` / `configUpdated` / 启动后总是尝试连接并推送全部凭证
- **全局设置同步到 VSCode Settings**
  - `config.ts` 的 `setState()` 对刷新间隔、预警阈值、AFK 阈值三项额外调用 `workspace.getConfiguration().update()`，使其在 VSCode 设置面板中可编辑
- **端口发现改为 `/health` 探测**
  - VSCode 端写入 PID 端口文件 `os.tmpdir()/.ai-quota-bridge-port-{pid}`（权限 0600），仅用于本地进程管理
  - 浏览器扩展优先尝试上次成功的端口（`storage.local` 的 `bridgeLastPort`），失败后遍历 `[37100..37110]` 逐个 `GET /health` 探测
- **MiMo 凭证检测增强**
  - `checkCredentialValidity('mimo')` 增加 API 探测，识别服务端 session 过期但客户端 Cookie 仍存在的场景
  - API 返回 401/403 或业务码非 0 时返回 `invalid`，触发强制刷新
- **Bridge 连接诊断增强**
  - `BRIDGE.lastError` 记录端口发现/推送失败的最后错误信息
  - `getStatus` 在 `connected=false` 时主动触发 `discoverPort()` 并返回诊断
  - popup 设置页显示红色诊断信息
- **MiMo 错误提示优化**
  - 401 和业务级未登录统一提示"MiMo 登录凭证已过期，请重新登录 MiMo 网站"
  - VSCode 端和浏览器扩展端提示文案保持一致
- **资源生命周期管理**
  - `outputChannel` 和 `afkDetector` 纳入 `ctx.subscriptions`，由 VSCode 统一释放；`deactivate` 不再手动 dispose `outputChannel`
- **状态栏分隔符判断可读性**
  - `q.dividerBefore ?? i > 0` 加括号 `(i > 0)` 消除 `??` 与 `>` 优先级歧义

### 安全 (Security)

- **Cookie Bridge `/health` 端点探测密钥校验**（⚠️ 破坏性变更）
  - `/health` 端点原先无条件返回 `authToken`，任何能访问 `127.0.0.1:37100-37110` 的本地进程均可获取 token 伪造凭证推送
  - 改为校验打包进扩展的探测密钥（`X-Bridge-Probe` 头），通过后才返回会话 authToken
  - **兼容性**：要求浏览器扩展与 VSCode 扩展同步更新到 1.0.0，旧版浏览器扩展无法连接新版 VSCode
- **状态栏 tooltip Markdown 注入防护**
  - 状态栏 tooltip 此前将用户/API 文本（服务名、错误信息、配额标签）直接拼入 MarkdownString（`isTrusted` + `supportHtml`），存在注入风险
  - 新增 `escapeMarkdown()` 工具函数，对所有动态纯文本做 Markdown 特殊字符转义

### 修复 (Fixed)

- **刷新按钮 CSS**：`.btn-refresh-svc.spinning .icon` 选择器找不到元素（SVG 无 `.icon` class），刷新图标实际不旋转；改为 `.spinning svg`
- **浏览器扩展 Kimi / MiMo 卡片边框缺失**：`.kimi-card` / `.mimo-card` 缺少样式定义（仅 `.glm-card` 有），补全后三个卡片视觉统一
- **浏览器扩展刷新按钮文字旋转**：`<span class="spin">刷新</span>` 导致文字跟随旋转；文字移出 spin span，新增加载圆环指示器
- **dashboard.js 致命 bug**：DOM 引用替换时遗留重复 `const` 声明导致 SyntaxError，独立仪表盘页面完全瘫痪；同时修复既有 id 不匹配 bug（`getElementById('settings-services')` vs HTML 的 `subpanel-services`）
- **dashboard.js 服务过滤一致性**：`s.enabled` → `s.enabled !== false`，与 popup.js 对齐，避免缺少 `enabled` 字段时漏显服务
- **VSCode `/cookies` 端点 GLM 推送问题**
  - 修复了仅当 `cookies` 数组非空时才触发回调的问题
  - 现在只要有 `cookies` / `kimiAuthToken` / `mimoCookie` / `glmApiKey` 任意凭证即触发 Bridge 状态更新和分发
- **旧数据 `dataSource` 兼容**
  - `initDefaults()` 后调用 `migrateBridgeDataSource()`，将缺失 `dataSource` 的旧 profile 默认设为 `manual`
- **Bridge 服务器启动失败后无法自愈**：`ensureBridgeRunning` 此前在 `start()` 前就把实例赋值给模块级变量，端口全被占用时后续重试永远命中「已运行」直接返回；改为成功后才赋值并 push subscriptions，失败时 dispose 候选实例，允许下次重试
- **Cookie Bridge 去重误删用户手动配置的服务**：`deduplicateAiProfiles` 此前同一 kind 存在 manual + bridge 时会删除 manual 服务（连同 Secret Storage 凭证），用户手动输入的 API Key 被静默清空；改为 manual 服务永远不参与去重，仅清理重复的 bridge 服务
- **GLM 详情懒加载数据被全局刷新覆盖**：用户点了「近7天/近30天」后，若触发一次全局自动刷新，`modelUsageByRange` 被 `{ day }` 整体覆盖，已加载的 week/month 数据丢失，Tab 切回时又变回「数据加载中」；新增 `mergeDetailRanges` 在刷新时保留旧的非 day 范围数据
- **浏览器扩展连续 401 清空整个重传队列**：VSCode 重启生成新 token 时，扩展持有的旧 token 连续 401 会触发 `pendingPayloads.length = 0`，丢弃队列中尚未推送的有效凭证；移除整队清空逻辑，由单包 `retries>=3` 机制负责丢弃
- **浏览器扩展配置变更双重推送**：popup 保存配置时 `storage.onChanged` 监听和 `configUpdated` 消息都会触发 `relayCookies`，产生冗余的两次 HTTP POST；`configUpdated` 消息不再重复 relayCookies，仅兜底 discoverPort
- **GLM 配额百分比未校验导致 NaN 传播**：`parseLimits` 此前直接透传 API 的 `percentage`/`nextResetTime`，未做有限性校验和 clamp；新增 `clampPercent()`（规范化为 [0,100]）和 `sanitizeTimestamp()`（过滤非法时间戳），`checkQuotaWarnings()` 同步过滤非有限值
- **`requestDetailRange` range 未做白名单校验**：任意字符串会作为 key 污染 `modelUsageByRange` 状态对象；增加 `['day','week','month']` 白名单
- **`escapeHtml` 未转义单引号**：VSCode 端和浏览器扩展端的 `escapeHtml` 补充 `'` → `&#39;` 转义
- **GLM Token 用量格式不统一**：`fmtTokens`（带空格 + 2 位小数）与全局 `fmtNum`（无空格 + 1 位小数）格式不一致，同一卡片内单位显示混乱；`fmtTokens` 改为直接复用 `fmtNum`

## [0.9.0] - 2026-06-10

### 新增 (Added)

- **浏览器扩展 — Cookie Bridge**
  - Chrome/Edge 和 Firefox 双平台支持（Manifest V3）
  - 按需监控：仅监控已添加服务卡片对应的 Cookie，避免全局监听
  - 通过本地 HTTP 服务器安全推送凭证至 VSCode（动态 Token 认证 + PID 端口文件）
  - 防抖推送（1.5s 延迟）+ 失败重试队列（最多 50 条，连接恢复后自动重试）
  - 请求体大小限制（1MB），防止 DoS
  - 支持 GLM API Key 推送：三个服务（GLM/Kimi/MiMo）均支持通过浏览器扩展自动同步凭证
- **浏览器扩展 — Popup 仪表盘**
  - 420px 宽弹窗，直接查看 GLM / Kimi / MiMo 配额状态
  - 仪表盘 / 设置 双标签切换
  - 服务管理：添加 / 删除 / 保存服务，按服务显示 Cookie Bridge 连接状态
  - GLM 支持 API Key 输入，Kimi / MiMo 凭证自动从浏览器 Cookie 获取
- **浏览器扩展 — 独立 Dashboard 页面**
  - 全宽页面展示配额卡片和用量详情
  - GLM：配额进度条 + 模型/工具用量详情 + SVG 曲线图（当日/近7天/近30天 Tab 切换）
  - Kimi：配额进度条 + 会员等级 + 有效期
  - MiMo：套餐用量 + 补偿 Token + 有效期 + 自动续费状态
- **凭证失效检测 + 自动刷新**（浏览器扩展 background.js）
  - 每 30 分钟自动检查 Cookie 有效性（存在性、过期时间、API 探测）
  - 检测到失效时后台打开临时标签页访问目标网站刷新 Cookie
  - 刷新完成后自动推送给 VSCode，全程无感知
- **Bridge 端口发现增强**
  - 预定义 fallback 端口列表 `[37100..37110]`，顺序尝试可用端口
  - 新增通用端口文件 `.ai-quota-bridge-port`，方便浏览器扩展快速发现
- **浏览器扩展快捷键**：`Alt+Q` 打开弹窗，`Alt+Shift+Q` 打开 Dashboard 页面
- **浏览器扩展共享模块**
  - `browser-api.js`：浏览器 API 兼容层（统一 Chrome/Firefox API 差异）
  - `cache.js`：基于 `chrome.storage.local` 的带 TTL 缓存（60s）
  - `config.js`：集中式配置管理（`loadConfig()` / `saveConfig()`）

### 重构 (Changed)

- **浏览器扩展代码统一**：Chrome/Firefox 重复代码合并为 `browser-common/` 共享目录
  - Chrome/Firefox 目录仅保留 `manifest.json` 和 `icons/`
  - `build.sh` 改为「复制 → 打包 → 清理」三段式流程
- **项目目录重组**：VSCode 扩展源码迁入 `vscode/` 子目录，浏览器扩展独立为顶层目录
  - `vscode/`：VSCode 扩展源码和构建产物
  - `chrome/`：Chrome/Edge 浏览器扩展
  - `firefox/`：Firefox 浏览器扩展
  - `browser-common/`：浏览器扩展共享代码
  - `build.sh`：一键打包三个平台的扩展
- **UI 文本全面中文化**
  - 服务名称："GLM Coding Plan (CN)" → "GLM 编码计划"、"Kimi Membership" → "Kimi 会员"、"Xiaomi MiMo Token Plan" → "小米 MiMo Token 计划"
  - 命令标题去除 "AI Quota Dashboard:" 前缀
  - 状态栏 / Tooltip 移除所有 emoji 和特殊字符，改用中文括号标注
  - 术语统一："鉴权" → "认证"、"频限明细" → "频率限制明细"、"月权益额度" → "月度权益额度"、"Token 总量" → "Token 消耗总量"
- **错误信息优化**：三个服务 Provider 的错误提示更具体友好
- **Bridge 服务器增强**（`vscode/src/bridge/server.ts`）
  - 端口尝试逻辑从"首选或随机"改为顺序遍历 fallback 端口列表
  - `CookiePayload` 接口新增 `glmApiKey` 字段
  - `extension.ts` 新增 GLM 凭证更新逻辑（`dataSource === 'bridge'` 的 GLM 服务自动更新 key）
- **GLM Provider 增强**：新增套餐有效期查询、模型/工具用量详情、懒加载按时间范围拉取
- **Kimi Provider 增强**：Connect 协议双请求并行拉取（GetSubscription + GetUsages），支持会员等级和余额
- **MiMo Provider 增强**：套餐用量和详情并行请求，支持补偿 Token 额度和自动续费状态
- **ConfigManager 类封装**：消除模块级可变状态，增加输入校验
- **fetch.ts 重试机制**：指数退避（`retryDelay * 2^attempt`），网络错误和服务端 5xx 自动重试
- **fetch.ts 请求日志**：集成 VSCode OutputChannel，记录请求/响应状态码和耗时
- **LRU 内存缓存**：限制最大 100 条目，防止无界增长
- **AsyncQueue 并发控制**：Promise-based 串行队列，消除 pullAll/pullService/afterConfigChange 竞态条件

### 安全 (Security)

- **XSS 防护**：浏览器扩展所有页面使用 `createElement`/`textContent` 替代 `innerHTML`
- **Content Security Policy**：为所有 HTML 页面添加 CSP 策略
- **敏感字段过滤**：Cookie 推送时移除 `httpOnly`/`secure`/`expirationDate`，仅发送必要字段
- **PID 后缀端口文件**：避免多 VSCode 实例同时启动时的端口文件冲突
- **请求超时**：Bridge 服务器 POST 请求增加 5s 超时
- **Mutex 保护**：Promise-based mutex 保护 BRIDGE 状态，防止并发竞态

### 修复 (Fixed)

- **Provider 错误处理**：统一不静默吞错，增加 `console.warn` 日志
- **Kimi NaN 防御**：`parseInt` 失败时回退到 0，避免 `NaN` 污染百分比计算
- **Kimi 错误码**：`subData.code` 检查增加 `'ok'` 白名单，避免误判成功响应
- **MiMo 数据校验**：`code === 0` 后检查 `data` 存在性，空数据时抛出明确错误
- **MiMo 401 分支**：增加 `Unauthorized` 字符串检测，覆盖更多认证失败场景
- **GLM 日期解析**：`new Date(t).getTime()` 返回 `NaN` 时跳过该数据点
- **GLM 订阅解析**：`nextRenewTime` 无效时返回 `undefined` 而非无效日期
- **afterConfigChange 死锁**：提取 `doPullAll` 内部逻辑，避免 `enqueue` 嵌套调用
- **AFK Detector dispose**：符合扩展生命周期规范，销毁后调用无效果
- **WebviewView dispose**：消息监听器正确清理，防止内存泄漏
- **persistence.ts UTC 日期**：历史数据去重改用 UTC 日期，消除时区偏移问题

## [0.3.0] - 2026-06-02

### 新增 (Added)

- **浏览器扩展（Cookie Bridge）**
  - Chrome/Edge 和 Firefox 双平台支持（Manifest V3）
  - 自动监控 `kimi.com` (`kimi-auth`) 和 `xiaomimimo.com` Cookie 变化
  - 通过本地 HTTP 服务器安全推送至 VSCode（动态 Token 认证）
  - 独立 Dashboard 页面：查看 Kimi/MiMo 配额状态、VSCode 连接状态
  - 弹窗面板：显示 Cookie 登录状态、手动触发同步
  - 快捷键支持：`Alt+Q` 打开弹窗，`Alt+Shift+Q` 打开 Dashboard
  - 防抖推送（1.5s 延迟）+ 失败重试队列（最多 3 次）
  - 请求体大小限制（1MB），防止 DoS
- **双模式认证**
  - `manual`：手动输入 Token（API Key / JWT / Cookie）
  - `bridge`：浏览器扩展自动同步（无需手动复制粘贴）
- **LRU 内存缓存** — 限制最大 100 条目，防止无界增长
- **AsyncQueue 并发控制** — Promise-based 串行队列，消除 pullAll/pullService/afterConfigChange 竞态条件

### 安全 (Security)

- **XSS 防护**：浏览器扩展所有页面（Dashboard、Popup）全部使用 `createElement`/`textContent` 替代 `innerHTML`
- **Content Security Policy**：为所有 HTML 页面添加 CSP 策略
- **敏感字段过滤**：Cookie 推送时移除 `httpOnly`/`secure`/`expirationDate`，仅发送必要字段
- **PID 后缀端口文件**：避免多 VSCode 实例同时启动时的端口文件冲突
- **请求超时**：Bridge 服务器 POST 请求增加 5s 超时
- **Mutex 保护**：Promise-based mutex 保护 BRIDGE 状态，防止并发竞态

### 改进 (Changed)

- **项目重组**：
  - `vscode/`：VSCode 扩展源码和构建产物
  - `chrome/`：Chrome/Edge 浏览器扩展
  - `firefox/`：Firefox 浏览器扩展
  - `build.sh`：一键打包三个平台的扩展
- **ConfigManager 类封装**：消除模块级可变状态 `let ctx`，增加 `displayName`/`pollInterval`/`warnThreshold`/`afkThreshold` 输入校验
- **fetch.ts 重试机制**：指数退避（`retryDelay * 2^attempt`），网络错误和服务端 5xx 自动重试
- **fetch.ts 请求日志**：集成 VSCode OutputChannel，记录请求/响应状态码和耗时
- **AFK Detector dispose**：符合扩展生命周期规范，销毁后调用无效果
- **WebviewView dispose**：消息监听器正确清理，防止内存泄漏
- **persistence.ts UTC 日期**：历史数据去重改用 UTC 日期，消除时区偏移问题
- **registry.ts 显式初始化**：`createRegistry()` 工厂函数，重复注册时 `console.warn` 而非 `throw`
- **GLM 帮助提示**：补充 `helpCommand` + `helpMessage`，引导用户获取 Bearer Token
- **MiMo resetsAt**：从 `currentPeriodEnd` 解析倒计时，状态栏统一显示

### 修复 (Fixed)

- **Provider 错误处理**：统一不静默吞错，增加 `console.warn` 日志
- **Kimi NaN 防御**：`parseInt` 失败时回退到 0，避免 `NaN` 污染百分比计算
- **Kimi 错误码**：`subData.code` 检查增加 `'ok'` 白名单，避免误判成功响应
- **MiMo 数据校验**：`code === 0` 后检查 `data` 存在性，空数据时抛出明确错误
- **MiMo 401 分支**：增加 `Unauthorized` 字符串检测，覆盖更多鉴权失败场景
- **GLM 日期解析**：`new Date(t).getTime()` 返回 `NaN` 时跳过该数据点
- **GLM 订阅解析**：`nextRenewTime` 无效时返回 `undefined` 而非无效日期
- **afterConfigChange 死锁**：提取 `doPullAll` 内部逻辑，避免 `enqueue` 嵌套调用

## [0.2.5] - 2026-05-27

### 变更 (Changed)

- **MiMo 配额数据源切换**：从 `monthUsage`（月度汇总）改为 `usage`（明细分类），支持分别展示套餐用量（`plan_total_token`）和补偿 Token 额度（`compensation_total_token`）
  - 当补偿积分 `limit > 0` 时自动显示额外的补偿额度卡片；无补偿时不显示

## [0.2.0] - 2026-04-30

### 新增 (Added)

- **Xiaomi MiMo Token Plan 支持**
  - 新增 `mimo` 服务包，完整实现 ServiceDescriptor 注册表模式
  - 配额用量查询：当前套餐 Token 用量、补偿 Token 额度
  - 套餐详情展示：套餐名称、有效期、过期状态、自动续费状态
  - Cookie 鉴权（浏览器登录态），支持自定义 endpoint
  - 状态栏渲染：显示配额百分比和 Token 用量详情
  - 仪表盘卡片：头部信息（名称+套餐徽章+有效期）+ 配额进度卡片
  - 帮助提示：Cookie 获取方式引导

### 变更 (Changed)

- 扩展显示名称从 "AI Usage Monitor" 正式更名为 "AI Quota Dashboard"
- 所有内部标识符统一从 `aiUsageMonitor` 重命名为 `aiQuotaDashboard`

## [0.1.0] - 2026-04-29

### 新增 (Added)

- **ServiceDescriptor 注册表架构** — 新增 AI 服务只需实现 ServiceDescriptor 接口并在 `registry.ts` 注册即可扩展
- **GLM Coding Plan (CN) 支持**
  - 配额限额查询（每5小时额度、每周额度、MCP 每月额度）
  - 模型用量详情：按日/近7天/近30天切换，SVG 平滑曲线图展示
  - 工具用量详情：网络搜索、WebRead MCP、ZRead MCP 用量统计
  - 套餐订阅信息：等级徽章、会员有效期展示
  - 懒加载机制：详情数据按需拉取，切换时间范围时缓存复用
- **Kimi Membership 支持**
  - Connect 协议 (JSON over HTTP) 数据拉取
  - JWT Token 鉴权（浏览器 Cookie 模式）
  - 频限明细、本周用量、月权益额度三个配额维度
  - 会员等级与有效期展示
- **侧边栏 Webview 仪表盘**
  - 仪表盘 / 设置 双标签切换
  - 设置页：服务列表管理（添加/编辑/删除/启用切换）+ 全局设置
  - 数据驱动渲染：无 kind 硬编码，通过 `serviceTemplates` 注册表调度
  - 刷新按钮使用内联 SVG 图标
- **状态栏实时监控**
  - 每服务独立 StatusBarItem，独立着色
  - GLM：显示非 MCP 配额百分比 + 倒计时
  - Kimi：显示所有配额百分比 + 倒计时
  - Tooltip：配额进度条 + 操作按钮（仪表盘 / 设置 / 刷新）
  - 颜色预警：green → yellow → red
- **AFK 智能检测** — 用户无操作超阈值后自动暂停轮询，节省资源
- **内存缓存** — 60 秒 TTL，避免频繁请求 API
- **历史数据持久化** — 30 天保留，globalState 存储
- **命令面板** — 刷新、打开仪表盘、打开设置、清除历史、重置数据

### 技术细节

- TypeScript strict mode
- ESLint + @typescript-eslint 代码检查
- 内联 HTML/CSS/JS Webview（VSCode 扩展限制）
- 二次贝塞尔 SVG 曲线图
- 所有配额数据本地存储，不上传云端

### 已知问题

- Webview JS 为字符串拼接，无类型检查
- `warnThreshold` 配置声明但未实际触发警告通知

[1.1.5]: https://github.com/Zheng404/ai_quota_dashboard_vscode/releases/tag/v1.1.5
[1.1.1]: https://github.com/Zheng404/ai_quota_dashboard_vscode/releases/tag/v1.1.1
[1.1.0]: https://github.com/Zheng404/ai_quota_dashboard_vscode/releases/tag/v1.1.0
[1.0.0]: https://github.com/Zheng404/ai_quota_dashboard_vscode/releases/tag/v1.0.0
[0.9.0]: https://github.com/Zheng404/ai_quota_dashboard_vscode/releases/tag/v0.9.0
[0.3.0]: https://github.com/Zheng404/ai_quota_dashboard_vscode/releases/tag/v0.3.0
[0.2.5]: https://github.com/Zheng404/ai_quota_dashboard_vscode/releases/tag/v0.2.5
[0.2.0]: https://github.com/Zheng404/ai_quota_dashboard_vscode/releases/tag/v0.2.0
[0.1.0]: https://github.com/Zheng404/ai_quota_dashboard_vscode/releases/tag/v0.1.0
