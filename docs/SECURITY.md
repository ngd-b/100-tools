# 安全升级记录

## 2026-11-22：安全提示复核与补丁升级

复核官方 npm 安全数据库与 Next.js 官方公告后，将 Next.js / eslint-config-next 从 **16.4.2 升级为 16.4.6**，保持在 16.4 补丁版本线；React 与 Node.js 基线不变。没有关闭安全提醒或审计规则。

16.4.2 命中 7 条 Next.js 中危公告，修复版本为 16.4.5；16.4.6 包含这些修复及后续补丁。已核对 [SVG 拒绝绕过公告](https://github.com/vercel/next.js/security/advisories/GHSA-7qx7-33qx-rqx2)、[上游响应转发公告](https://github.com/vercel/next.js/security/advisories/GHSA-pc58-hwjq-p385) 与 [16.4.6 发布说明](https://github.com/vercel/next.js/releases/tag/v16.4.6)。本项目当前没有 Edge runtime 路由、`use cache` 或直接转发上游 Response 的接口；公告的受影响版本范围不能用来证明已被利用，升级用于保持依赖安全基线。

随后执行不带 `--force` 的 `npm audit fix --ignore-scripts`，在既有版本约束内更新间接依赖，修复 Zod、Hono、TypeScript ESLint 等依赖链中的已知问题，并同步 `package-lock.json`。未批准额外安装脚本，未引入强制 overrides。

| 审计范围 | 本次修复前 | 本次修复后 |
| --- | --- | --- |
| 全量 npm 依赖 | 1 高危、13 中危 | 4 中危，0 高危、严重 |
| 生产 npm 依赖 | 未单独记录 | 0 项公告 |

剩余 4 条记录均为同一 [minimatch 拒绝服务公告](https://github.com/advisories/GHSA-g3hv-75wg-m249) 在 `shadcn → ts-morph → @ts-morph/common → minimatch` 开发依赖链中的传播。当前兼容范围内无法完全修复；npm 提出的强制方案会降级到 shadcn 1.0.0，属于破坏性变更，本次未执行。它不在生产依赖中，后续跟进上游兼容修复。

升级后的 71 项测试、类型检查、改动文件 lint、Webpack 生产构建、130 个中英文规范页面的全站 SEO 检查以及 Chrome 页面验收通过。浏览器覆盖 PNG/JPEG/WebP 输出与透明度、失败重试、剪贴板拒绝反馈、CSS 变量复制、键盘标签切换、移动端布局和旧入口迁移。使用临时 SQLite 数据库验证历史计数汇总、旧 ID 写入兼容与非法 ID 拒绝；不修改工作区现有统计数据。此升级尚未发布到线上，线上修复需重新构建并部署应用。

以下为此前的历史记录。

## 2026-10-23

项目通过 Node.js 运行 Next.js standalone 服务。此次将构建和运行镜像从浮动的 `node:22-alpine` 升级为 `node:24.22.1-alpine`，本地版本基线写入 `.nvmrc` 和 `package.json` 的 `engines.node`。`pull: true` 让部署构建重新获取指定版本的基础镜像；未来 Node 安全更新仍需同步修改版本基线。

Node.js 24.22.1 是 2026-10-21 的安全版本，包含 DNS、TLS 和 Brotli 高危问题修复，参见 [官方安全发布说明](https://nodejs.org/en/blog/release/v24.22.1)。旧镜像配置未固定具体 Node 补丁版本，因此不能仅凭 `22-alpine` 判断线上容器的实际补丁水平。

同步更新：

- Next.js / eslint-config-next：16.2.4 → 16.4.2。
- React / React DOM：19.2.4 → 19.2.9。
- Node.js 类型定义：20.x → 24.x。
- shadcn：4.5.0 → 4.22.1，移动到开发依赖；项目在构建时导入它的 CSS，不需要部署其组件生成 CLI。
- 使用非强制的 `npm audit fix` 更新兼容范围内的间接依赖，包括 sharp 0.35.5；没有执行破坏性降级或关闭审计规则。

Next.js 当前安全公告包含 [Image Optimization SVG RCE](https://github.com/vercel/next.js/security/advisories/GHSA-2464-fhr4-w9xw) 和 [`use cache` typed arrays RCE](https://github.com/vercel/next.js/security/advisories/GHSA-673q-mjm6-r5xr)。公告中的受影响版本不等于本项目一定具备对应利用条件，此次统一升级到修复版本。

## npm 审计结果与边界

审计使用官方 `https://registry.npmjs.org`；原 npm 镜像源不提供安全审计接口，返回 404 不能视为无漏洞。

| 范围 | 升级前 | 升级后 |
| --- | --- | --- |
| 全量 npm 依赖 | 2 严重、19 高危、5 中危、2 低危 | 9 高危，0 严重、中危、低危 |
| 生产 npm 依赖 | 未单独记录 | 0 项公告 |

剩余 9 项是同一个底层 `braces <=3.0.3` 漏洞及其依赖传播记录，包括 ESLint 的 Next.js 插件、fast-glob、micromatch、shadcn 和 ts-morph。该 [CVE-2026-93687 公告](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm) 当前明确没有已发布补丁。它们仍存在于开发/构建依赖中，不应宣称全项目高危漏洞已经清零。没有通过降级框架、禁用 lint 或隐藏告警来消除此记录；后续应跟进上游修复。

```bash
npm run audit:production
npm audit --registry=https://registry.npmjs.org
```

`audit:production` 在存在生产高危或严重漏洞时失败。Docker 构建也执行该命令；它不取代完整审计。npm 审计覆盖包依赖，不能证明容器操作系统和 Node 内置依赖不存在漏洞。

## 验证

使用从 Node.js 官方下载并以官方 SHASUMS256 校验的 Node 24.22.1 完成验证：37 项测试、TypeScript 检查、生产构建和 122 页 SEO 检查通过。浏览器验证了语言自动选择、手动缓存与恢复、54 个英文工具页、中文输入数据保留以及 320px 布局，无运行错误。升级不会修改开发机的全局 Node 安装；已有开发环境应执行 `nvm use` 或自行切换到符合 engines 的版本。

本机 Docker daemon 未运行，无法完成本地镜像构建或镜像漏洞扫描。官方镜像标签已在 [Docker Official Images 清单](https://raw.githubusercontent.com/docker-library/official-images/master/library/node) 中核对；容器构建和线上运行版本需要在后续发布时验证。
