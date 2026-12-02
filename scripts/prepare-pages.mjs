import {readFile,writeFile,mkdir,rm,copyFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const target=path.resolve(process.argv[2]||path.join(root,'../zaotuixiu-pages'));
if(target===root||target.startsWith(root+path.sep)||root.startsWith(target+path.sep))throw new Error('Prepare the public site in a separate directory outside the private source checkout.');
const runtime=await readFile(path.join(root,'dist/runtime-config.js'),'utf8');
const config=JSON.parse(runtime.match(/export const siteConfig=(.*);/)[1]);
// Explicitly publish browser assets only, never the private checkout or history.
const assets=['index.html','about.html','privacy.html','404.html','styles.css','app.js','model.js','site.js','analytics.js','analytics-policy.js','runtime-config.js','robots.txt','sitemap.xml','manifest.webmanifest','favicon.svg','social-card.png','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png','.nojekyll'];
await rm(path.join(target,'dist'),{recursive:true,force:true});
await mkdir(path.join(target,'dist/icons'),{recursive:true});
await mkdir(path.join(target,'.github/workflows'),{recursive:true});
for(const name of assets)await copyFile(path.join(root,'dist',name),path.join(target,'dist',name));
await copyFile(path.join(root,'deploy/github-pages.yml'),path.join(target,'.github/workflows/pages.yml'));
await writeFile(path.join(target,'README.md'),`# 早退休 · ${config.name}\n\n[打开免费财务自由计算器](${config.siteUrl})\n\n输入存款、月收入和生活支出，即可估算财务自由时间，并生成自己的资产支撑表。支持分阶段利率、通胀、滑块输入和图片导出。\n\n所有计算在浏览器内完成，财务资料只保存于自己的浏览器。使用者无需注册、安装或提供 GitHub 令牌。网站目前未启用第三方访问统计；启用后的选择方式见站内隐私说明。\n\n本仓库仅包含公开网页文件。GitHub Actions 在 main 分支更新后检查 JavaScript 并自动发布 GitHub Pages。网站示例参数不是收益保证或投资建议。\n\n维护者：[${config.owner.name}](${config.owner.url})。问题反馈请使用 [Issues](https://github.com/pingfanfan/zaotuixiu/issues)，避免上传真实财务资料。\n`);
console.log(`Prepared ${assets.length} public browser assets and Pages workflow in ${target}.`);
