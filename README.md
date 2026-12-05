# 100-tools — 免费在线工具合集

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![XERJ Corpus Hub contributor](https://hub.xerj.org/contributors/ngd-b/badge.svg)](https://hub.xerj.org/contributors/ngd-b)

无需注册，打开即用。提供颜色、图片、音频、文本、开发等各类实用在线工具。

## 工具列表（62 个）

当前共有 **62 个独立工具入口**。图片压缩与格式转换共用一个入口；随机调色板并入颜色工具箱。旧链接、收藏和历史使用次数兼容迁移，去重、排序等操作集中在文本整理工作台内，不拆分计数。

每个工具都有独立页面，首页提供搜索、分类、收藏和快捷入口，工具代码按需加载。本批新增工具的独立测试结果见 [逐项验收](docs/NEW-TOOLS-VALIDATION.md)。完整建设方向和后续候选见 [100 工具建设计划](ROADMAP.md)。

以下清单按 `src/data/tools.ts` 整理；已接入不代表全部旧工具均完成全面功能验收。

### 文档工具（5 个）

- PDF 填写与签名 — 在普通或扫描 PDF 上填写文字、添加手写签名并下载副本

- PDF 拆分与页面整理 — 提取、删除、重排和旋转页面，本地生成新 PDF
- PDF 转图片 — 选择页码、DPI 和 PNG/JPEG，预览、逐页或 ZIP 下载

- PDF 合并 — 查看页数、调整文件顺序，本地合并 PDF 并下载

- 图片转 PDF — 多图排序，A4/自适应页面、方向和页边距，本地生成下载

### 颜色与样式（6 个）

- 颜色工具箱 — 颜色拾取、格式转换、参考配色与随机调色板，支持主题预设和 CSS 变量
- CSS 阴影生成器 — 可视化调节 box-shadow / text-shadow，实时预览 + 复制代码
- 渐变色生成器 — 可视化调节双色/多色渐变，实时预览 + 复制 CSS
- 对比度检测 — 计算前景色与背景色的 WCAG 对比度等级
- CSS 滤镜生成器 — 可视化调节 blur/brightness/contrast 等滤镜，实时预览 + 复制代码
- 图片取色器 — 上传图片用吸管工具点击取色，支持放大预览和导出调色板

### 图片工具（10 个）

- 图片拼接 — 横向、纵向或网格拼图，调整顺序、间距与背景，导出 PNG/JPEG

- 图片抠图 — 去除图片中的近白色背景，支持 PNG 透明背景导出
- 图片压缩与转换 — 单张/批量压缩、缩放与格式转换，逐张状态、对比弹窗和 ZIP 下载
- 图片水印 — 上传图片添加文字水印，可调位置/透明度/字号
- 图片尺寸调整 — 调整图片宽高尺寸，保持或裁剪比例
- 图片裁剪 — 自由裁剪图片，拖拽选择区域，实时预览
- GIF 制作器 — 上传图片制作 GIF 动图，可调帧速和循环次数
- 二维码生成器 — 输入文本或链接，一键生成高清二维码
- SVG 占位图生成器 — 生成自定义尺寸和颜色的 SVG 占位图片
- EXIF 信息查看 — 查看图片 EXIF 元数据，相机参数、GPS 位置、隐私信息检测

### 音频工具（4 个）

- 文本转语音 — 将文字转换为语音，支持多语言和语速调节
- 音频录制与转换 — 录制麦克风音频，支持 WAV/WebM/OGG/MP3 格式转换，采样率/位深度/比特率调节
- 白噪音生成器 — 生成白噪音/雨声/海浪/风扇等环境音，可后台播放
- 音频波形可视化 — 麦克风输入实时波形/频谱可视化

### 文本工具（9 个）

- 简繁体转换 — 大陆、台湾、香港用字互转，支持台湾地区词汇

- Base64 编解码 — 文本与 Base64 格式互转，支持 Unicode 安全编码
- 字数统计 — 实时统计字符数、词数、句子数及预计阅读时间
- HTML 实体编码 — 特殊字符与 HTML 实体编码互转，安全转义标签
- Lorem Ipsum 生成器 — 生成占位文本，支持段落数和字数调节
- Markdown 预览器 — 实时 Markdown 编辑与预览，支持表格/代码/列表
- 摩斯码编解码 — 文字与摩斯码互转，支持英文字母和数字
- Emoji 表情库 — 分类浏览和搜索 Emoji 表情，一键复制使用
- 文本整理工作台 — 在同一处完成文本去重、排序、空白清理、大小写和行前后缀处理

### 开发工具（17 个）

- JSON ↔ YAML — 单文档安全转换、语法检查、复制与下载

- JSON ↔ CSV — 对象数组与表格互转，支持分隔符、预览与下载

- JSON 格式化 — JSON 校验、格式化美化、压缩精简
- 时间戳转换 — Unix 时间戳与日期时间互转，支持实时时钟
- URL 编解码 — URL 编码与解码互转，支持特殊字符安全处理
- 正则表达式测试 — 实时正则表达式匹配，支持全局/忽略大小写等标志
- 密码生成器 — 安全随机密码生成，可调长度、字符集、强度指示，支持 Hex/Base64 密钥格式
- JWT 解码器 — 解析 JWT Token 内容，查看 Header 和 Payload
- UUID 生成器 — 批量生成 UUID v4，支持标准/大写/无横线格式
- 哈希值生成器 — 计算文本的 SHA-256 / SHA-1 摘要，CRC32 当前为演示值
- 文本差异对比 — 逐行对比两段文本差异，支持新增/删除/修改标记
- XML 格式化 — XML 文本排版与压缩，处理换行和空白
- Cron 表达式生成器 — 可视化生成 Cron 定时任务表达式
- JSON 结构对比 — 忽略对象键顺序，按路径查看 JSON 字段新增、删除和值变化
- 进制转换器 — 十进制/二进制/八进制/十六进制互转
- 代码高亮工具 — 支持 20+ 编程语言的代码语法高亮，多主题可选，复制 HTML 或图片
- JSON 转 TypeScript — 粘贴 JSON 自动生成 TypeScript 类型定义，支持嵌套对象和数组推断

### 生活办公（11 个）

- 随机抽取 — 名单抽签与整数抽取，可设置重复规则，复制或下载结果

- 单位换算器 — 长度/重量/温度/面积/体积等多单位换算
- 汇率转换 — 按内置参考汇率换算常见货币，可输入自定义汇率
- 倒计时/计时器 — 支持多开倒计时和秒表，到期提醒
- BMI 计算器 — 根据身高体重计算 BMI 指数，查看范围参考
- 番茄钟 — 番茄工作法计时器，专注与休息循环
- 科学计算器 — 三角函数/对数/幂运算等科学计算
- 世界时钟 — 多时区实时时钟，常用城市时钟
- 百分比计算器 — 常用百分比计算：求百分比、占比、增长率
- 房贷计算器 — 等额本息/等额本金两种还款方式计算
- 日期差计算器 — 计算两个日期之间的天数/周数/年月日差

## 本地运行

需要 Node.js **24.22.1 或更新的 24.x 安全版本**，项目通过 `.nvmrc` 固定当前基线。使用 nvm 时先运行 `nvm install && nvm use`。

```bash
npm install
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000) 访问。

## 开发与验证

```bash
npm test
npx tsc --noEmit
npm run lint
npm run build
npm run audit:production
```

`npm test` 使用 Node.js 原生 TypeScript 支持，需要 Node.js 24.22.1+（24.x），覆盖 JSON 结构对比、文本处理、工具注册和旧收藏迁移。全仓 lint 目前仍有旧工具的历史问题，详见 [验收记录](ROADMAP.md#本轮验收)。

图片批量处理已扩展在现有压缩与转换入口中，不新增工具计数；实现范围见 [批量图片验收](docs/BATCH-IMAGES-VALIDATION.md)。

新增的四个 P1 工具及验收范围见 [P1 工具验收](docs/P1-TOOLS-VALIDATION.md)。`npm run dev` 和 `npm run build` 会先从固定的 `pdfjs-dist` 依赖复制 worker、CMaps、字体与解码资源至 `public/pdfjs/<版本>/`；全部由本站加载，无需 CDN，生成目录不纳入 Git。

工具元数据位于 `src/data/tools.ts`，组件通过 `src/components/ToolRenderer.tsx` 按需加载，独立页面由 `src/app/[...toolPath]/page.tsx` 统一生成。新增工具需要同步注册元数据和组件，并更新文档。旧 `/#工具ID` 分享链接会自动转到独立页面。

## 界面语言

支持简体中文和英文，分别使用 `/zh` 和 `/en` 路径。首次访问无语言前缀的旧链接时，根据浏览器 `Accept-Language` 选择支持的语言；没有匹配项时使用英文。浏览器提供繁体中文时，显示简体中文界面。

页头可以手动切换语言，并保留当前工具、查询参数和锚点。手动选择写入 localStorage 和一年有效、访问时续期的 Cookie，此后优先于浏览器语言；自动选择不会保存成固定偏好。收藏在两种语言间共用。工具界面、说明、页面元数据、结构化数据和 sitemap 均对应中英文版本；用户输入和生成的数据保持原样。

翻译位于 `src/lib/i18n/en.json`，语言检测与链接处理位于 `src/lib/i18n/locale.ts`，旧链接重定向由 `src/proxy.ts` 处理。新增文案时同步补齐英文翻译。

## 字体

Geist 和 Geist Mono 的可变 WOFF2 字体保存在 `public/fonts/`，通过 `next/font/local` 随应用提供；构建和浏览器加载均不需要访问 Google Fonts。字体采用 SIL Open Font License 1.1，许可证随文件保存在 `public/fonts/OFL.txt`，来源与校验信息见 [字体说明](docs/FONTS.md)。中文继续使用系统字体回退。

## SEO 配置

正式域名默认为 `https://tools.hboot.fun`，支持通过 `SITE_URL` 覆盖；正式站点设置 `SITE_INDEXABLE=true`，预览站点设为 `false`。支持独立页面元数据、canonical、分享图片、分类聚合页、服务端使用说明、结构化数据、robots 和 sitemap。修改配置后需要重新构建。

部署变量、Docker 构建参数和 `npm run check:seo` 的使用方法见 [SEO 配置与验收](docs/SEO.md)。

## Docker 部署

```bash
docker-compose up -d
```

构建与运行镜像均固定为 `node:24.22.1-alpine`。GitHub Actions 构建时拉取基础镜像，并在镜像构建阶段执行生产依赖高危审计。应用监听 `127.0.0.1:3000`，建议通过反向代理暴露到公网。

工具使用次数保存在 `DATA_DIR/usage.sqlite`，默认是项目下的 `data/` 目录（已加入 `.gitignore`）。`docker-compose.yml` 已把 `usage-data` 卷挂载到 `/app/data`；自行部署时请为 `/app/data` 挂载持久卷，否则重建容器会丢失统计。统计只记录工具 ID 和累计次数，不记录访问者信息。

计数接口做了同源校验、请求体大小限制和按 IP 的令牌桶限流（默认突发 20 次、每 2 秒恢复 1 次；内存级，重启重置，单实例有效）。IP 优先取 `X-Real-IP`，其次取 `X-Forwarded-For` 的最后一个值（代理追加的地址），避免客户端伪造首个值；应保持 `127.0.0.1` 绑定并通过代理访问，并让代理覆盖而不是透传这两个请求头。同源校验按 Host + 端口比对，也接受 `X-Forwarded-Host` 和 `SITE_URL`；如果代理会重写 Host（如 nginx 默认的 `proxy_set_header Host $proxy_host`），请设置 `X-Forwarded-Host` 或配置 `SITE_URL`，否则旧版浏览器等不带 `Sec-Fetch-Site` 的请求会被拒绝。匿名接口无法完全防刷，次数仅作大致热度参考。

安全升级与开发工具剩余告警见 [安全升级记录](docs/SECURITY.md)。

## CI/CD

推送 `v*` tag 自动触发构建部署：

```bash
git tag -a v1.11.0 -m "Release v1.11.0"
git push origin v1.11.0
```

## License

[MIT](LICENSE)
