# 本地字体

界面继续使用 Geist 与 Geist Mono；两份未修改的可变 WOFF2 字体从 [Vercel 官方字体仓库](https://github.com/vercel/geist-font)下载，保存到 `public/fonts/`，不新增字体包依赖。中文使用现有的系统字体回退。

## 授权

字体采用 [SIL Open Font License 1.1](https://github.com/vercel/geist-font/blob/main/OFL.txt)，允许免费使用、嵌入网站及随软件分发。完整版权与许可文本保留在 [OFL.txt](../public/fonts/OFL.txt)，部署时一并提供。项目本身的 MIT 许可证不替代字体许可证。

## 加载方式

`src/app/[locale]/layout.tsx` 使用 `next/font/local` 引用本地文件，保留 `--font-geist-sans` 与 `--font-geist-mono`、100–900 可变字重、字体预加载与 `display: swap`。

Next.js 构建时将本地文件打包为站内静态资源；浏览器从本站 `/_next/static/media/` 加载，构建和页面字体加载均不依赖 `fonts.googleapis.com` 或 `fonts.gstatic.com`。

## 来源与校验

下载日期：2026-11-22。字体文件与上游 Git blob SHA-1 校验一致；下表记录本次文件来源，更新时应同时核对许可证与校验值。

| 本地文件 | 上游路径 | Git blob SHA-1 |
| --- | --- | --- |
| `public/fonts/Geist.woff2` | [`fonts/Geist/webfonts/Geist[wght].woff2`](https://github.com/vercel/geist-font/blob/main/fonts/Geist/webfonts/Geist%5Bwght%5D.woff2) | `71dab8bedba3bfef5dccd7875ed05cac44c7345d` |
| `public/fonts/GeistMono.woff2` | [`fonts/GeistMono/webfonts/GeistMono[wght].woff2`](https://github.com/vercel/geist-font/blob/main/fonts/GeistMono/webfonts/GeistMono%5Bwght%5D.woff2) | `0e746fc18223dfcb107a85502a0abe1b1a02d51a` |

## 验证

2026-11-22：受限网络环境下的 Webpack 生产构建、类型检查与布局文件 lint 通过。Chrome 屏蔽 Google Fonts 域名后，中英文页面的两份 100–900 可变字体均加载成功；所有字体请求来自本站 `/_next/static/media/`，Google 字体域名请求数为 0。站内 `/fonts/OFL.txt` 返回完整许可证。
