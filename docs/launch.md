# GitHub Pages 上线与维护

免费网站地址：https://pingfanfan.github.io/zaotuixiu/

- 开发仓库：https://github.com/pingfanfan/freedom-by-numbers （保留私有）。
- 网页发布仓库：https://github.com/pingfanfan/zaotuixiu （公开）。
- 两个仓库和 Pages 网站都在维护者 pingfanfan 自己的 GitHub 账号下。

## 运行方式

访客打开链接后，资产、收支、分阶段利率和资产支撑表都在浏览器中计算。GitHub Pages 提供静态托管，GitHub Actions 检查和发布网站。访客不需要 GitHub 账号或令牌，也不用把财务资料提交到 GitHub Actions。规划资料只保存在访客自己的 localStorage 中。

当前 GitHub 套餐不支持从原私有仓库启用 Pages，所以使用独立公开发布仓库。该仓库仅包含网站访客本来就能下载的 HTML、CSS、JavaScript、图片和发布工作流，不复制开发仓库的历史、内部配置、环境文件或部署凭据。

## 发布更新

在开发仓库完成修改后运行：

```sh
npm run build
npm run check
npm test
node scripts/prepare-pages.mjs ../zaotuixiu-pages
```

prepare-pages.mjs 使用明确的网页文件清单生成发布目录，并保留该目录已有的 Git 元数据。检查 ../zaotuixiu-pages 的差异后，在发布仓库提交并推送 main。GitHub Actions 会先检查网页脚本，然后上传 dist 并部署到 Pages；拉取请求只检查，不部署。

开发仓库自身的 Actions 运行构建、语法检查和全部测试；公开发布仓库不需要持有私有仓库或 Cloudflare 的 API 密钥。直接修改公开仓库并推送也会自动发布，但下一次从开发仓库同步前应先合并相关修改。

site.config.json 保存正式网址、维护者、反馈链接和统计公开 ID。SITE_URL 可覆盖构建网址。构建支持带仓库前缀的网址，规范链接、分享、站点地图、应用快捷方式和 404 页会保留前缀。关于、隐私和 404 的源文件在 site-templates/。

发布完成后验证：

```sh
npm run verify:deployment -- https://pingfanfan.github.io/zaotuixiu/
```

检查包括页面、脚本、图片、规范网址、应用快捷方式、HTML 安全策略和真实 404。GitHub Pages 不使用 Cloudflare 的 _headers 文件，因此 CSP 和 Referrer Policy 同时写入 HTML；GitHub 平台的响应头由平台控制。

## 访问统计与反馈

访问统计接口已实现，但当前 Cloudflare Web Analytics 和 GA4 ID 为空，未连接第三方访问统计。GitHub 仓库的 Traffic 不是网站访客统计，不将它当作本站 PV / UV。

要启用网站统计，在维护者自己的统计账号中为正式 Pages 网址添加站点，将公开 ID 填入 analytics.cloudflareToken 或 analytics.ga4MeasurementId，重新构建并发布。Cloudflare 采用手动安装，避免重复插入脚本；GA4 应关闭增强型衡量中的表单、搜索及广告个性化功能。不要把 API 密钥放进配置或前端。

配置后，访客允许才会加载统计，并尊重 Do Not Track / Global Privacy Control。事件只记录预先定义的功能操作名称，不发送金额、年龄、结果、表单内容或自由文本；分享链接不携带财务资料。必须在统计后台实际收到记录后，才将统计标记为接通。

反馈入口使用公开发布仓库的 Issues，不向访客暴露私有仓库。请使用示例金额反馈问题。

## 可选独立域名

之前选定的域名为 zaotuixiu.com，预算为每年 20 美元。Pages 地址可以直接使用，域名购买和 Cloudflare 登录不是本次上线的前置条件。域名注册情况尚未核实，不假定已经购买。

以后绑定独立域名时，在 GitHub Pages 设置维护者拥有并验证的域名，按 GitHub 返回的 DNS 记录配置，保留无关的 MX / TXT。启用 HTTPS 后修改 site.config.json 的网址，重新构建、发布并验证。域名当前注册与续费价格以注册商结账页面为准。

## 搜索与维护

公开站点已生成允许抓取的 robots.txt、sitemap.xml、结构化数据及社交分享预览。可将正式网址的 sitemap.xml 提交到维护者自己的搜索站长账号；不保证收录或排名。GitHub Pages 在中国大陆的访问速度取决于网络环境。

GitHub 提交和 Actions 保留修改及部署记录。回滚时恢复发布仓库之前可用的网页文件并重新推送，或从开发仓库重新生成已验证的版本。

官方参考：

- https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages
- https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages
- https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site
- https://developers.cloudflare.com/web-analytics/get-started/
- https://developers.google.com/analytics/devguides/collection/ga4/events
