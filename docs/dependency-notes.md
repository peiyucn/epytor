# 依赖固定说明

`pnpm-workspace.yaml` 的 overrides 是行为的一部分。按 L006，配置文件不写注释，理由集中记录在这里。

## 单副本

- `@codemirror/state` 固定到 `^6.7.1`：`@milkdown/components` 原本解析到 6.7.1，而 `@codemirror/view` 与项目自身用 6.6.0，跨副本的 `Compartment` / `StateEffect` 不被识别，Crepe 的 `languageConf.reconfigure` 会静默失效。
- `katex` 固定到 `^0.19.0`：0.18.11 把破坏性变更发成补丁版，官方要求使用 0.19.0；Crepe 7.22.3 也声明 `^0.19.0`。mermaid 11.16.1 声明 `^0.16.45`，不 override 会出现两份 katex，样式与类名错配。
- `@types/katex` 刻意不 override：katex 自 0.16 起自带类型，DefinitelyTyped 停在 0.16.8；顶层的 `@types/katex` 不可解析，只嵌在 `micromark-extension-math` 目录里服务它自己。两个 tsconfig 都开 `skipLibCheck`，强行补一个不存在的 0.19 版类型只会掩盖问题。

## ProseMirror

- `prosemirror-model` `^1.25.12`：prosemirror-view 1.42.3 的 GHSA-c8x8-7fp4-3x9w 修复依赖 model 的属性校验；低于 1.25.12 时修复等于空转。
- `prosemirror-view` `^1.42.6`：1.42.3 起修复粘贴处理 XSS（GHSA-c8x8-7fp4-3x9w）。
- 其余 ProseMirror 包统一到兼容的补丁版，避免重复副本。

## 安全补丁

以下依赖升级用于清零 Dependabot 警报；`dompurify` 随 Milkdown / Mermaid 进入产物，其余只在开发 / 构建工具链或运行时传递链，不经项目代码直接使用：

- `nanoid@3` `^3.3.18`：只钉 3.x 线；Milkdown 自己使用 6.x，不能合并。
- `dompurify` `^3.5.2`：GHSA-qm7q-q8h9-jg8q / GHSA-hrxw-jjj6-2g2j（Dependabot #114 / #115），覆盖此前 ^3.4.17 所修项。
- `source-map-js` `^1.2.2`：GHSA-68fv-2mgg-jv7q。
- `brace-expansion` `^5.0.12`：GHSA-q2hr-2g5m-vwhr。
- `undici@8` `^8.12.3`：修复 8.x 线 undici 警报；vsce 4 起不再需要 `undici@7`。
- `qs` `^6.16.1`：GHSA-4mjr-xmp4-gh2g / GHSA-x5fp-wj9c-mxmx。
- `@azure/identity` `^4.14.1`：Dependabot #108；vsce 声明 `^4.13.2`，4.14.1 在范围内。
- `minimatch` `^11.0.31`：GHSA-cf2h-pxjq-68xw / GHSA-c859-jr93-m5j4 / GHSA-p9q2-3w37-w9wr（Dependabot #113 / #117 / #135）；vsce 声明 `^10.2.6`，11 仍导出同名函数。
- `cross-spawn` `^7.1.2`：GHSA-m6qr-m48x-3xhh / GHSA-w3gc-668g-rf8f / GHSA-ghv9-86vm-4v8m（Dependabot #116 / #119 / #127），7.x 线内升级。
- `es-toolkit` `^1.53.1`：GHSA-mc5p-3gj7-h877（Dependabot #125）；mermaid 声明 `^1.45.1`，解析到 1.54.0。
- `parse5` `^8.1.1`：GHSA-wp8c-jm64-5g84（Dependabot #126，已 auto-dismissed）；8.x 线内升级。
- `semver` `^7.8.6`：GHSA-rfgr-cjwv-66j6（Dependabot #128，已 auto-dismissed）；7.x 线内升级。

## 2026-12-31 告警清零

Dependabot 15 条开放告警（#111、#113–#117、#119、#121、#124、#125、#127、#129、#132、#133、#135）：

| 包 | 处理 | 结果 |
|---|---|---|
| `@vscode/vsce` | `^3.9.2` → `^4.1.1` | 移除 `cheerio` / `glob` 传递链；`domutils`（#129 / #132 / #133）、`css-what`（#121）、`glob`（#111）从依赖树消失 |
| `vite` | `^6.4.5` → `^6.4.6` | 修 GHSA-p4f5-76q4-ffq7（#124，critical） |
| `dompurify` | override `^3.4.17` → `^3.5.2`，3.4.17 → 3.5.2 | 修 #114 / #115（medium / high） |
| `minimatch` | override `^11.0.1` → `^11.0.31`，11.0.4 → 11.0.31 | 修 #113 / #117 / #135（high / medium） |
| `cross-spawn` | 新增 override `^7.1.2`，7.0.6 → 7.1.2 | 修 #116 / #119 / #127（high / high / critical） |
| `es-toolkit` | 新增 override `^1.53.1`，1.50.0 → 1.54.0 | 修 #125（high） |
| `parse5` | 新增 override `^8.1.1`，8.0.1 → 8.1.1 | 修 `pnpm audit` 残留告警 GHSA-wp8c-jm64-5g84（#126） |
| `semver` | 新增 override `^7.8.6`，7.8.5 → 7.8.6 | 修 `pnpm audit` 残留告警 GHSA-rfgr-cjwv-66j6（#128） |

随 `@vscode/vsce` 4 不再需要的旧 overrides 已移除：`fast-uri`、`js-yaml`、`markdown-it`、`undici@7`。

验证：`pnpm install` 后 `pnpm audit` 输出 `No known vulnerabilities found`；`pnpm run verify` 退出码 0（114 test files / 1002 tests、security-gate self-test 11/11、打包 249 files）；`pnpm run smoke` 15/15。

升级这些依赖时对照本文件与 `docs/upstream-limits.md` 逐项验证；已解决的安全条目从 overrides 与本文中移除，并写入 CHANGELOG 的修复项。
