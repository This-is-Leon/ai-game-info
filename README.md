# AI 游戏图鉴 · AI Game Atlas

和栗栗一起，探索 AI 游戏世界。

独立的中文 AI 游戏与开发提示词图鉴。浏览者不需要账号，点击试玩在新标签页打开作者原作。收藏与最近浏览保存在本机浏览器。

[浏览 AI 游戏图鉴](https://this-is-leon.github.io/ai-game-info/) · [纠错与下架](https://github.com/This-is-Leon/ai-game-info/issues/new)

## 本地运行

使用 Node.js 24.14 以上版本和 npm。仓库自带经整理的公开快照，首次运行可直接浏览。

~~~sh
npm ci
npm run dev
~~~

| 命令 | 用途 |
| --- | --- |
| npm run sync | 采集、校验并更新数据，需要联网 |
| npm run validate | 校验链接、类型、双向关联和快照一致性 |
| npm test | 离线回归测试 |
| npm run check | 检查 TypeScript 和 Astro 页面 |
| npm run build | 验证后生成 dist 目录 |
| npm run preview | 本地预览静态构建结果 |
| npm run smoke | 用本机 Chrome 测试网页和剪贴板，需要先开启预览 |

本地模拟当前 Pages 路径可在两个终端中运行下列命令，默认预览端口为 4321。其他路径可通过 TEST_SITE 指定完整预览地址，Chrome 可通过 CHROME_PATH 指定。浏览器测试会在测试上下文内写入和读取剪贴板。

~~~sh
SITE_URL=https://this-is-leon.github.io/ai-game-info/ npm run build
SITE_URL=http://127.0.0.1:4321/ai-game-info/ npm run preview
# 另一个终端
npm run smoke
~~~

## 采集与维护

- 解析 [MOMOZI 游戏厅](https://momozi1996.github.io/ai-games/) 的固定 JSON 赋值，拒绝可执行代码。合并[原仓库](https://github.com/momozi1996/awesome-gpt-6.3-astra-games)的 YAML 游戏清单。原列表及简介以 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 提供，本项目对其进行了筛选、分组和标注。部分卡片引用原站截图用于作品识别，权利归各作者。
- [EvalCases Astra](https://github.com/evalcases/awesome-gpt-6-3-astra-cases) 与 [EvalCases Opus](https://github.com/evalcases/awesome-claude-opus-5-6-cases) 提供新作线索。根据文件索引及内容摘要增量检查相关案例。需要明确的模型、游戏分类、原帖、输出地址及试玩描述。站点不嵌入游戏，单独的浏览器任务在游戏原站采集实机画面。
- GitHub 搜索的候选及本次运行日志保留在被忽略的 data/cache 目录。运行时可通过 GITHUB_TOKEN 增加公开接口的查询配额。候选不会自动公开，核对项目描述、作者和试玩地址后，可将 owner/repo 加入 data/manual/policy.json 的 approvedRepositories 并重新同步。此功能仅发布仍匹配查询和模型声明的项目。
- data/feeds.json 保存各源已筛选的记录及增量状态，data/catalog.json 是去重后的发布数据。原始响应、未审核候选、凭据均不入库。每次同步检查数量骤降和异常空结果。单源失败保留上次快照，全部失败时不覆盖当前目录。同步后运行 npm run validate。
- data/manual/captions.json 可添加中文短标题、分类、标签和简介。selection.json 的 featured 决定精选顺序，policy.json 的 referenceCovers 管理原站识别截图，blockedIds 和 blockedUrls 用于下架。调整后运行 npm run sync、npm test 和 npm run build，确认后提交。被屏蔽记录不在网站展示，涉及撤回转载的请求还要核对并清理来源快照中的相关文本。
- 游戏与提示词用明确的游戏编号或相同的规范化网址关联。未确认转载许可的提示词只展示索引和原文链接。标明可复用的模板保留作者、用途和出处。[Eat Everything 的开发记录](https://github.com/AnasLakhani/eat-everything/blob/main/docs/prompts.md) 逐条与作者仓库比对，遵循[原项目 MIT 许可](public/eat-everything-license.txt)。

## 部署

在 GitHub 仓库 Settings → Pages 中选择 GitHub Actions。推送 main 使用已提交快照构建。每日北京时间 09:17 或手动触发 Actions 会先联网同步，校验并保留更新后的快照，再部署静态站。任务可能排队，实际完成时间看 Actions 记录。工作流需要向 main 写入数据的权限以及 Pages 发布权限。回滚时还原已验证的快照和对应代码并重新构建。

浏览器仅访问静态页面和原作者链接，无需后台 API。要在其他工作台展示入口，可以将其 VITE_AI_GAME_INFO_URL 设为已部署的 HTTPS 地址。

## 2.0 图片与编辑

首页精选顺序、每周推荐、锁定画面和焦点在 data/manual/selection.json。首页只选择有实图的项目，最新游戏与另外两栏去重。同日尽量交替模型和玩法。data/manual/descriptions.json 按游戏编号保存中文副标题与展示简介。作者资料、收录信息和原始索引仍保存在数据层，前台集中在关于与致谢页。

需要本机 Chrome，可设置 CHROME_PATH。采集任务启动独立的临时浏览器环境，关闭下载、拒绝私有网络目标和非读取请求。请在无凭据的独立运行环境执行。游戏请求不会经过发布进程。

| 命令 | 操作 |
| --- | --- |
| npm run capture | 为新条目、变更网址和缺失文件补图，按游戏保存断点 |
| npm run capture -- --all | 刷新全部未锁定条目，已有合格图片的替换候选留待检查 |
| npm run capture -- --retry --slow --workers=2 | 慢速重试失败或待复核的作品 |
| npm run capture -- --ids=c1-002,c6-003 --slow | 指定作品取景，不覆盖已有合格截图 |
| npm run approve -- c6-003 data/cache/photos/c6-003-2.jpg | 检查候选后，手动采用指定画面 |

图片格式为高清 WebP 1440 × 900 与列表 WebP 640 × 360。脚本轮询加载状态、可见进度条、图像亮度、颜色分布和局部细节，等待两次有效采样，慢速模式单站最多等待 110 秒。拒绝空白和验证页，对可疑的跳转、名称和低细节画面标记待复核。原始取样只存于本地忽略目录 data/cache/photos。data/shots.json 中 attempted 是最后尝试时间，taken 是上次有效图片的采集时间。若地址发生变化，旧图不再展示。人工排除的 editor-check 画面仅由明确重试处理。

每日工作流分为同步、只读截图、构建、发布。截图任务优先处理新作，再重试上次尝试已超过三天的条目，每次最多十二款。截图环境不持有仓库写入凭据。只有图片及其索引差量会交给构建任务，后者校验游戏编号、URL、图片格式、尺寸及内容。捕获任务失败时沿用有效快照。原站拒绝访问时保持文字条目或沿用此前核对过的实图。
