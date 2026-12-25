# 游戏广告数据源核查

核查日期为 2026 年 12 月 25 日。建议先试用 AppGrowing 双区接口，按独立的国内、海外样本评估，然后决定是否付费。网站访客使用的 AI 游戏图鉴 MCP 只查询已发布快照，不持有上游账号凭据。

## 本次核查结果

| 来源 | 能提供什么 | 现阶段用途与限制 |
| --- | --- | --- |
| [AppGrowing 国内公开目录](https://appgrowing.cn/report/)和[海外公开目录](https://appgrowing.net/report/) | 标题、日期、报告链接，部分报告含素材详情页 | 已接入每日报告更新与候选发现。详情页可能需要专业版权限，报告并非每天都有游戏专题。 |
| [AppGrowing 国内版 MCP](https://docs.appgrowing.cn/mcp/) | searchMaterials 提供投放日期、素材类型、关联产品、质量指数和广告创意数，也有微信、抖音小游戏榜单 | 需要具备权限的账号。质量指数、创意数并不能证明下载量或广告回报。 |
| [AppGrowing 海外版 MCP](https://docs.appgrowing.net/mcp/installation/zh.md)及[可玩广告指南](https://docs.appgrowing.net/mcp/workflows/playable-ads/) | searchAdCreatives 提供游戏、媒体、预估曝光、时长和资源 ID。creativeResourceUrl 可刷新过期链接 | 视频路径含临时鉴权参数。要向公众提供播放，需确认可使用的长期播放地址及许可范围。 |
| [SocialPeta 服务条款第 2 节](https://socialpeta.com/en/terms-of-service) | 现有 42 个样本中 34 个标注该来源 | 条款对复制、公开展示、向他人传输数据和镜像设有限制。上线前核实这些素材、截图、网站及 MCP 分发的授权；本次未新增此源的自动抓取。 |
| [TikTok Commercial Content API](https://developers.tiktok.com/doc/commercial-content-api-faq/) | 在开放地区按关键词、时间等查询平台广告 | 要申请访问，地区覆盖有限，可做单平台补充。 |

### 更新连续性

统计 [国内 12 月归档](https://appgrowing.cn/report/archive/2026-12.html) 和 [海外 12 月归档](https://appgrowing.net/report/archive/2026-12.html) 中日期标签。12 月 1 至 25 日期间，国内 156 份报告分布在 21 天，海外 133 份分布在 22 天。统计包含所有行业，不代表每天有可公开播放的游戏广告。11 月国内和海外分别只有 7 天和 23 天有归档记录，见[国内 11 月](https://appgrowing.cn/report/archive/2026-11.html)与[海外 11 月](https://appgrowing.net/report/archive/2026-11.html)。归档覆盖随时间变化，不构成可用性承诺。

两次本地巡检均成功读取 16 份游戏相关报告，提取到 224 个不重复的素材详情页链接。首次新增 16 个报告索引，第二次新增 0 个。42 个存量媒体链接的 HTTP 状态与内容类型正常。本次未进入付费后台，未验证计费接口的返回、覆盖率或服务可用性保证。

### 正式接入前需要确认的事项

1. 向供应商确认允许定时自动取数、保留历史、生成缩略图、公开播放，并单独确认第三方 MCP 和公开 JSON 数据分发权。若仅允许研究，可只保存审核记录和获准公开的来源页。
2. 国内、海外先分别查账号权限和额度，再约定每日点数上限。取样比较视频可用率、游戏归属、素材 ID 重复率和数据延迟。网页报告、视频广告和真正可操作的试玩包分开统计。
3. 已获授权的素材优先使用稳定的资源 ID 和长期公开链接。若只能拿到签名地址，需采用供应商批准的托管或后端刷新方式。避免将带鉴权参数的 URL 交给静态页面、日志、Actions 构件或访客 MCP。
