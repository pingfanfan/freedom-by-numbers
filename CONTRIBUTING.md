# 参与开发

欢迎通过 Issues 反馈问题，或提交 Pull Request。问题描述请附浏览器、设备和复现步骤，使用示例金额，避免上传自己的真实财务资料。

此项目使用原生 HTML、CSS 和 JavaScript，无第三方运行时依赖。Node.js 22 或更新版本可用于构建及测试。

```sh
npm run build
npm run dev
npm run check
npm test
```

数学模型集中于 dist/model.js。修改计算行为时，请保持月末投入与支取、通胀折算、分阶段利率切换及当前/目标状态比较的约定一致，并补充能说明变化的测试。不要把示例收益或提取比例写成收益保证。

关于、隐私和规划说明页修改 site-templates/ 中的源文件，然后构建。site.config.json 只存放公开站点 ID、验证标识和显示配置，不得提交账户 API 密钥或个人财务数据。

公开网页文件由 scripts/prepare-pages.mjs 生成，随后从 pingfanfan/zaotuixiu 仓库发布。代码以 MIT 协议开放，修改及再分发请保留版权和许可证。
