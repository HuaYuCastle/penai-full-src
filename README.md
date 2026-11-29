# PenAI 完整源码

有道词典笔 PenAI 的完整开发源码，包含调试版探针页、内部诊断工具与全部回归测试。
面向 Falcon mini-app 运行时（QuickJS），主要适配机型 YDX7P / Y02-1（RK3562，逻辑画布 936×280）。

**与发行版源码仓库的区别**：
- 发行版仓库：`HuaYuCastle/xiaobi-ai`（Apache-2.0，只含发行版源码，用于商店提交）
- 本仓库：完整源码，含调试探针、诊断钩子、内部测试脚本，供开发与研究者参考

## 密钥处理说明（重要）

本仓库是从内部开发源码净化而来的公开副本。以下敏感信息**已从本仓库全部抹除**：

1. 4 个服务商 API 密钥默认值 → 替换为 `__PUBLIC_NO_KEY__`
2. 1 个配置迁移比对用的旧密钥 → 替换为 `__PUBLIC_LEGACY_KEY__`
3. 测试脚本中的密钥字面量 → 替换为占位符
4. 设备 IP 地址、认证口令、USB 序列号 → 替换为占位符

因此本仓库中的 `conf_migrate_test.mjs` 等测试使用的是占位符而非真实密钥，
逻辑断言仍然成立（36 套测试全绿），但不能用于真实网络请求。
实际使用时请在设置页自行填写接口地址与密钥。

**原始密钥未在本仓库历史中出现**：本仓库是全新 git 仓库，不含旧提交历史，
不含历史配置文件（prefs JSON）。内部开发副本不在公开范围内。

## 目录结构

```
src/                    应用源码
  pages/                页面（含 chat/settings/keyboard 等正式页与 *probe 探针页）
  utils/                工具模块（公式/化学/物理/输入法/渲染等）
  data/                 词库与静态数据
tools/                  构建、测试与内部工具
  tests/                36 套回归测试
  gen_dict.py           拼音词库生成
  font_check2.py        字体字形覆盖检查
  make_release.mjs      发行版构建
docs/                   开发文档与路线图
```

## 运行测试

```bash
npm ci
for f in tools/tests/*.mjs; do node "$f"; done
```

## 构建发行版

```bash
node tools/make_release.mjs
```

产物输出到 `../penai-release/`。构建过程会自动抹除密钥明文、净化诊断门闩，
并通过自包含校验。

## P5 机型适配

P5（YDPP5-1 / Almond / RK3566）的专用适配版本在独立项目目录中，
核心差异是 `app.js` 的 `setViewPort(960)` 与按 960×266 屏宽调整的内容布局。

## 许可

主许可 Apache-2.0。第三方拼音/词频数据的来源、MIT 许可全文与 CC BY-SA
派生数据声明见 `THIRD_PARTY_NOTICES.md`；字体许可见 `OFL-1.1.txt`。
设备系统字体、小程序框架与 QuickJS 运行时由设备提供，不随源码分发。
