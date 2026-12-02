# 搜索收录与流量统计

正式网址：https://pingfanfan.github.io/zaotuixiu/

## 2026-12-02 发布核验

- 完整源码与网页仓库均已公开，并由 GitHub 识别为 MIT 协议。
- 23 项自动化测试通过；线上页面、资源、规范网址、五页站点地图、隐私说明及 404 检查通过。
- [本次网页发布与搜索通知](https://github.com/pingfanfan/zaotuixiu/actions/runs/46901715192)成功。IndexNow 回执为 HTTP 202，接收五个规范网址，密钥验证仍在处理中；未据此宣称已收录。
- 线上 Cloudflare 站点 ID 已与维护者提供值核对，官方脚本的跨域资源请求返回 200；当前环境无法读取维护者的流量后台，真实访问入库仍待其确认。
- Google、Bing 和百度的站长账号尚未建立，本次未执行其账号内的所有权验证或站点地图提交。
- 当前浏览器控制连接不可用，本次通过自动化模型/隐私测试和 HTTP 检查验证发布，没有将其当作完整的交互复核。

## 已接入的部分

- MIT 开源许可、完整源码入口、贡献说明，以及 GitHub 仓库首页网址和主题。
- 各页独立标题、摘要、规范网址和分享图；首页 WebApplication、说明页 Article 结构化数据，没有虚构评分或评论。
- 两篇能直接阅读的说明页：financial-freedom.html 和 savings-runway.html。内容也通过首页链接和站点地图提供给搜索引擎。
- sitemap.xml 覆盖五个规范页面，404 不进入站点地图且标记为不收录。
- 部署成功后，IndexNow 向参与该协议的搜索引擎通知五个页面。Actions 的 notify-search 日志保留 HTTP 回执。
- 已配置维护者提供的 Cloudflare Web Analytics 公开站点 ID。访客允许后才加载，不采集存款、收入、支出或年龄字段。

IndexNow 返回 200 表示已接收；202 表示已接收但站点密钥验证仍在处理中。都不等于已经收录，更不保证排名。Google 的站点提交另走 Search Console，不能把 IndexNow 的回执当作 Google 收录。

## Google Search Console

1. 使用维护者自己的 Google 账号打开 https://search.google.com/search-console/welcome 。
2. 添加“网址前缀”资源，填入完整网址 https://pingfanfan.github.io/zaotuixiu/ ，保留末尾斜杠。当前不能用 DNS 来验证属于 GitHub 的 github.io 根域名。
3. 选择 HTML 标记，复制 google-site-verification 的 content 值，填入 site.config.json 的 seo.verification.google。只放 content 的标识，不放整段 HTML。
4. 构建、发布后，在 Search Console 点击验证。验证标识应一直保留。
5. 在 Sitemaps 提交 https://pingfanfan.github.io/zaotuixiu/sitemap.xml ，再用网址检查查看首页和说明页的抓取、收录情况。以后可看搜索展示、点击、关键词和页面。

目前尚未提供 Google 验证标识，因此没有将该资源标记为已验证或已提交。

## Bing 与国内搜索

使用维护者自己的账号打开 https://www.bing.com/webmasters/ ，添加正式网址，按平台展示的 HTML meta 标记方式验证。将 msvalidate.01 的 content 值填入 seo.verification.bing，重新发布并完成验证，然后提交同一个 sitemap.xml。Bing Webmaster Tools 可核对 IndexNow 提交是否收到。

百度站长平台入口为 https://ziyuan.baidu.com/ 。按其实际可用的验证方式添加站点；若平台提供 baidu-site-verification 标签，将 content 值填入 seo.verification.baidu 后发布。其他国内站长平台也以维护者自己账号的审核和验证结果为准，不虚构提交成功。独立域名以后绑定时，需要重新检查验证与规范网址。

GitHub 项目网址下的 robots.txt 不位于主机根目录，不能代替主机根 robots.txt。当前依靠页面的索引标记、站点地图的显式提交、页面间链接及 IndexNow 帮助发现，而不声称子目录 robots.txt 已被所有爬虫读取。

## 查看真实流量

打开维护者自己的 Cloudflare Dashboard → Web Analytics → pingfanfan.github.io，可查看页面浏览、访问次数、来源、地区、设备及性能。该站点使用访问次数而非精确的个人唯一身份来衡量访问；不要将它简单等同于精确 UV。

接入后的首次核验：用浏览器打开网站，点击“允许访问统计”，浏览一个说明页，再返回 Cloudflare 后台按页面路径筛选 /zaotuixiu/。统计可能延迟几分钟。只有后台出现真实记录，才算完成入库核验；脚本部署和加载成功不能替代后台验证。

访客拒绝统计，或浏览器发出 Do Not Track / Global Privacy Control 信号时，不加载统计，因此后台只反映允许统计的访问。不会为了让报表有数而伪造访问事件。

Cloudflare 此处提供基础网站访问与性能统计，不提供本工具的自定义功能事件。若以后需要比较“计算→导出→分享”，可在自己账号中配置 GA4 的 G- 衡量 ID；当前 GA4 未启用。不要把表单参数、财务数字或自动录屏加入统计。GitHub 仓库 Traffic 也不等于网页流量。

## 后续增加曝光

优先完善真实说明内容，保持说明页与计算器互相链接，使用清晰的标题和可读的摘要，并在自己的介绍页引用工具网址。提交搜索与开源本身不能保证获得访问，不使用购买外链、批量垃圾目录或虚构评价。

本次没有自动向社交账号发消息、投放广告或花费费用。若以后需要站长和 GA4 数据分析，可再连接有权限读取这些账号的工具；不需要为基础统计额外购买服务。

参考：

- https://developers.google.com/search/docs/monitor-debug/search-console-start
- https://support.google.com/webmasters/answer/9008080
- https://www.indexnow.org/documentation
- https://developers.cloudflare.com/web-analytics/get-started/
