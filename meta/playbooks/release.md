# Release

> 何时用：准备发布版本、打 tag、发市场/registry/Pages。
> 何时不用：还在开发/验证阶段；发布是不可逆动作，不确定就停。

> 依赖：[rules/engineering.md](../rules/engineering.md)（E 段）、[rules/repo-settings.md](../rules/repo-settings.md)（F 段）、[rules/verification.md](../rules/verification.md)、[skills/review/SKILL.md](../skills/review/SKILL.md)、[playbooks/acceptance.md](acceptance.md)

## 发版前预检

- 重新读本文件，不要复用会话开始时读到的旧版本；
- 确认项目 `meta/SOURCE.md` 的提交就是本次要用的版本；
- 发版过程中同步过 meta，必须重新读本文件再继续；
- 把 meta 版本写进发布记录。
- 逐项核对本版的用户可见改动是否都有 [feature.md](feature.md) 第 8 步的重构结论（方案或「不适用：理由」）；结果写进发布 PR 的「发布前审计」。
- 核对本版 CHANGELOG：以该包上一个实际发布为基线，只写净变化，按「新增功能 / 缺陷修复 / 体验优化」分类，不含过程或内部实现细节。

## 步骤

1. **发布前验证**
   - 项目 `verify` 全绿；
   - 工作区无未提交改动。
   - 调用：[rules/engineering.md](../rules/engineering.md) E8；[rules/verification.md](../rules/verification.md) G8。

2. **用户可见验收**
   - 有用户可见改动：按 [playbooks/acceptance.md](acceptance.md) 执行；
   - 证据至少一种：截图 / DOM / 控制台 / 网络 / CLI 输出；
   - owner 已实测：记录环境、版本、操作步骤、结果；
   - 只有 `verify`、没有页面证据，不算验收；
   - 没有用户可见改动：写“无用户可见改动”；
   - 有用户可见改动但没有证据：停止，不发布。
   - 调用：[playbooks/acceptance.md](acceptance.md)；[rules/verification.md](../rules/verification.md) G8。

3. **准备内容**
   - 先确定每个包的上一个发布基线（上一个实际发布 tag；多包按包，正式版按项目约定覆盖其间预发布改动），只看该基线到本次的净变化，过滤中间尝试、回滚和内部实现；
   - 按本文件“文档写法”准备中英 CHANGELOG 新版本条目，只写用户可感知结果；无变化只写固定句；
   - 用 `node meta/lint/check-changelog.mjs <英文文件> <中文文件> <版本号>` 校验新版本条目的结构；
   - 版本号文件；
   - README 有行为变化则同步；
   - 依赖不进产物或没有用户可感知的变化时，只写“无用户可感知的变化”，不写依赖或内部细节。
   - 发布 PR 的 PR 说明按 E10 固定字段填写；`发布前审计` 写 meta 来源提交、本版重构结论、verify/验收证据、G1–G8 逐项证据、安全/CodeQL 结果、owner 当次确认。
   - 调用：本文件“文档写法”；[rules/engineering.md](../rules/engineering.md) E15。

4. **安全门禁**
   - 发布 workflow 在 `npm publish` 前用环境级只读 secret 查询 Dependabot / CodeQL / secret scanning；任一未处理告警非零或查询失败 → 停止；
   - 同一 workflow 必须先确认 `code-scanning/analyses` 有 `commit_sha` 等于待发布提交且无错误的 CodeQL analysis；未扫到本轮提交或查询失败 → 停止，不用上一轮代替；
   - agent 不拿自己的 token 查询告警，不把本地的 404 当通过；告警计数在确认本轮 analysis 之后执行。
   - 调用：[rules/repo-settings.md](../rules/repo-settings.md) 的 F 与 GitHub 控制映射。

5. **owner 当次确认**
   - 发布不可逆，每次都要 owner 明确同意；
   - 之前的批准不适用于本次；
   - 确认发布通道、版本、tag。
   - 把 owner 的确认原文、版本/通道/tag 范围，以及临时授权范围（如 owner 临时授权推 tag）写进发布 PR 的「发布前审计」。
   - 调用：AGENTS `## 1` 的 C8；发布门禁在本 playbook 的步骤 1–6。

6. **合并发布 PR 并打 tag**
   - PR 由 owner 合并；agent 不自合并，也不把“已审批”当合并授权；
   - 有集成分支的项目：发布 PR 用 **merge commit** 合并，不用 squash；合并后确认 `git merge-base --is-ancestor origin/<集成分支> origin/<默认分支>` 为真（否则下一次发布 PR 会冲突）；没有集成分支的项目跳过本条（没有发布 PR）；
   - tag 从默认分支提交打 annotated tag，说明用 `git tag -a --cleanup=verbatim -F <说明文件>`，保留以 `#` 开头的双语小标题；
   - 单次推送不超过 3 个 tag；
   - 发布 workflow 挂 environment；凭据用环境级 secret；
   - 确认 workflow 真的启动。
   - 调用：[rules/repo-settings.md](../rules/repo-settings.md) 的 tag / environment 设置；[rules/engineering.md](../rules/engineering.md) E19、E20；[skills/github/SKILL.md](../skills/github/SKILL.md)。

7. **发布后**
   - 已发布版本/tag 不覆盖、不移动；
   - 坏版本用 deprecate 或新版本修正，不 unpublish（npm 24h 窗口例外）；
   - 切回开发分支；
   - 确认同一 tag 的 GitHub Release 已创建、正文含 English 与 中文、预发布标记正确；缺失时由 owner 补建或重跑失败步骤，已发布 tag 不改写；
   - 把 GitHub Release URL 和 npm 通道结果写进发布 PR 的「发布前审计」，记录发布结果和告警状态。
   - 调用：[rules/engineering.md](../rules/engineering.md) E21。

8. **收尾**
   - 按 [rules/engineering.md](../rules/engineering.md) 的「任务收尾」执行：清理本地/远端已合并分支、临时 worktree、TEMP 与后台进程，并运行 `node meta/scripts/check-closeout.mjs`；
   - 证据：收尾检查输出。

## 文档写法

README 与 CHANGELOG 中英双份，英文为默认，顶部互链。只针对项目实际存在的文档；不存在的文档不适用。

- README：面向用户，写安装、使用、配置；有已知限制或安全隐患时一并写明。
- CHANGELOG：读者是用户。每个版本标题 `## [x.y.z] - YYYY-MM-DD`，从新到旧，日期取发版当日。
  - 基线：只写「该包上一个已发布版本 → 本次」的净变化；默认看 `git diff <上次发布tag>..HEAD`（多包按该包目录）。正式版按项目约定覆盖其间预发布改动。不回写过程中被替换、回滚或上版已出现的内容。
  - 只写用户能看到、用到、感受到的结果；不写文件名、函数/类名、配置键、依赖包名、CSS/实现方案、CI/lint/测试/重构等内部细节，也不写中间尝试、回滚、未发布的中间版本说明。用户必须知道的限制或升级要求，用用户语言写。
  - 固定三类，按此顺序：`### 新增功能`（EN `### Added`）、`### 缺陷修复`（EN `### Fixed`）、`### 体验优化`（EN `### Improved`）。没有内容的类别不写；同一项只归一类。
  - 无用户可感知的变化：版本标题下只写 `无用户可感知的变化。`（EN `No user-perceivable changes.`），不写分类标题或内部事项。
  - 中英两份的分类集合和每类条目数必须一致。项目 `lint:policy` 用 `node meta/lint/check-changelog.mjs <英文文件> <中文文件> <版本号>` 校验结构；它不判断用户视角和基线。
  - 旧版本条目保持原样，不回改。

## 硬门禁

- `verify` 失败：不发布；
- 有用户可见改动但没有验收证据：不发布；
- `meta/SOURCE` 与本次要用的版本不一致：不发布；
- 告警非零/查询失败：不发布；
- CodeQL 未扫描待发布提交：不发布；
- 没有 owner 当次确认：不发布；
- 发布 PR 用 squash 合并、集成分支没有成为默认分支祖先：不发布；
- tag 不在默认分支：不发布；
- 发布凭据不是环境级 secret：不发布；
- PR 说明缺 E10 固定字段（含「发布前审计」）：不合并、不发布；
- `npm publish` 成功后没有对应 GitHub Release，或正文缺中/英：不算发布完成；
- CHANGELOG 未以上次发布为基线、未按固定三类、含过程或内部实现细节，或结构校验失败：不发布；
- 收尾检查未通过：不算完成。

## 输出

```text
版本：
tag：
发布通道：
meta 版本：
verify：
验收证据：
告警：
owner 确认：
GitHub Release：
发布结果：
回滚/后续：
收尾：
```

## 停止 / 询问

- 任何不可逆步骤前；
- 有用户可见改动但没有验收证据；
- `meta/SOURCE` 与本次要用的版本不一致；
- 告警无法清零；
- 发布 workflow 失败且原因不明；
- 版本内容与 CHANGELOG 不一致。
