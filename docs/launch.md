# 独立站上线与维护

源码仓库：`https://github.com/pingfanfan/freedom-by-numbers`（私有）。域名注册人、Cloudflare 账户、统计属性和 GitHub 仓库都应属于维护者本人。

## 已确定的上线方案

- 正式域名：`zaotuixiu.com`（早退休），维护者已选定，域名年度预算为 20 美元。
- 服务国内外用户，使用维护者现有的 Cloudflare 账户部署静态站点。
- 截至 2026-11-11，域名购买、账户部署授权和统计站点接入尚待完成；不能将预览地址视为正式上线。
- Cloudflare 公示的标准 `.com` 注册和续费价格均为每年 11.17 美元；实际可用性、税费和报价以购买页面为准。注册时选择一年，由维护者填写真实联系资料、审阅协议并付款。自动续费默认开启，按维护者意愿调整。
- 正式域名注册成功后，再修改规范网址、搜索抓取设置和 Custom Domain，保留现有私人预览设置直到切换完成。

## 当前已经准备

- 本地计算器与个人状态对照表、分阶段利率、图片导出、分享纯工具链接。
- 关于、隐私说明、常见问题与真实 404 页面。
- 规范链接、搜索抓取规则、站点地图、结构化数据、社交分享预览图、桌面图标。
- Cloudflare Web Analytics 接口，以及可选 GA4 功能事件；都必须先配置自己的公开站点 ID，访客允许后才加载。
- 内容类型、CSP、来源与权限响应头；源码版本历史；GitHub 自动检查与可启用的 Cloudflare 部署。

## 必须由维护者确定

1. 在自己的 Cloudflare 账户完成 `zaotuixiu.com` 注册，核对首年、续费与税费均符合年度预算，并确定是否自动续费。域名已经选定，不再重新选择名称。
2. 登录维护者自己的 Cloudflare 账户。账户创建和域名注册使用维护者真实信息。账户的 API 密钥不要放进聊天、仓库或前端代码。
3. 在 Cloudflare Web Analytics 中为最终域名添加站点，采用手动安装脚本的方式，避免与本项目的手动接入重复。将公开的站点 token 填入 `site.config.json` 的 `analytics.cloudflareToken`。
4. 若需要计算器/导出等功能事件，再创建维护者自己的 GA4 属性和网页数据流；关闭该数据流中的增强型衡量（尤其表单和站内搜索）及广告功能，填入 `analytics.ga4MeasurementId`。本项目发送的事件参数不含表单值，不应再接入自动录屏或表单采集。
5. 提供可公开的反馈链接或邮箱，填入 `feedbackUrl`。不填时不显示反馈入口，避免将反馈发往不存在的地址。

## 切换最终域名

编辑 `site.config.json`：

- `siteUrl` 设为最终 HTTPS 根域名，不带路径、参数或片段。
- `indexing` 设为 `true` 后才允许搜索抓取。当前私人预览保持 `false`。
- 确认维护者、反馈地址、统计 ID 和更新时间。
- 运行 `npm run build`，会生成规范链接、站点地图、运行配置和响应头。

`wrangler.jsonc` 已配置为纯静态资源部署，没有 Worker API。按最终注册的域名添加 Cloudflare Custom Domain，或在配置中添加官方支持的 `routes` / `custom_domain`。使用 Cloudflare 返回的验证记录，不替换与网站无关的邮箱 MX / TXT 等记录。

## 在自己的 Cloudflare 账户部署

可先使用官方 Wrangler 登录部署；或者用 Cloudflare 的 Git 集成直接连接本仓库。GitHub Actions 也已备好，默认只运行检查，不会在缺少账户配置时尝试部署。

使用 GitHub Actions 时，在仓库的 production 环境内设置：

- Secret `CLOUDFLARE_API_TOKEN`：只授权目标账户 Workers 部署所需权限。
- Secret `CLOUDFLARE_ACCOUNT_ID`：目标账户 ID。
- Repository variable `CLOUDFLARE_DEPLOY_ENABLED=true`：确认域名与账户配置完成后才开启。

以后向 `main` 推送会先构建、检查语法、运行计算与隐私测试，通过后才部署。域名解析、HTTPS 就绪后运行：

```sh
node scripts/verify-deployment.mjs https://你的最终域名
```

这会检查页面、资源、响应头和 404。手机实际操作、微信内打开、复制分享、PNG 下载和浏览器网络检查仍需完成，命令行测试不能代替这些验证。

## 统计看什么

Cloudflare Web Analytics 提供访问量、访客、来源、地区、设备、浏览器和页面性能。它不提供本项目的自定义功能事件；功能事件需要已配置且获得访客允许的 GA4。

本项目的事件仅包含：`calculator_used`、`export_image`、`share_tool`、`view_milestones`、`view_matrix_state`、`change_rate_mode`。不发送资产、收入、支出、年龄或计算结果，不把财务资料附在分享链接里。未知事件名称会被拒绝，事件地址移除 URL 参数和片段。

使用统计平台的实时视图验证自己一次允许统计后的访问与一次导出。只有后台实际收到记录，才能视为统计接通。配置文件存在或脚本能加载都不等于已经收到真实数据。

## 搜索、反馈与日常维护

域名确定并开放抓取后，把 `sitemap.xml` 提交到维护者自己的 Google Search Console；主要面向国内用户时再接入相应的站长平台。代码只准备可收录的页面，不能保证搜索排名或收录时间。

通过 GitHub 提交记录保留每次修改；上线失败可恢复上一份通过检查的版本并重新部署。统计只看访问和功能使用，反馈优先用示例金额复现。稳定运行后，再按实际使用量决定是否增加付费监控或服务。

官方参考：

- https://developers.cloudflare.com/registrar/get-started/register-domain/
- https://pricing.registrar.cloudflare.com/?q=com
- https://developers.cloudflare.com/workers/static-assets/
- https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/
- https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/
- https://developers.cloudflare.com/web-analytics/get-started/
- https://developers.google.com/analytics/devguides/collection/ga4/events
- https://developers.google.com/tag-platform/security/guides/consent
