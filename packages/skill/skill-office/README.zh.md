---
description: "渐进加载 Office 与 Python 文档库技能，提供创作指导及内置文档处理库的调用示例。"
kind: "package-reference"
---

# @deepseek-ai/dsh-skill-office

[English](README.md) | 中文

## 概述

目录列出 `office` 技能。Python 文档库指引现由 [`@deepseek-ai/dsh-skill-python-libraries`](../skill-python-libraries/README.zh.md) 提供。Web 应用和 SDK profile 挂载两个提供器；只有 Desktop 或带主运行时的 SDK 还挂载内置依赖查询。

## 目录

- [使用本包](#use-this-package)
  - [渐进加载](#progressive-loading)
- [理解实现](#understand-the-implementation)
- [进一步探索](#further-exploration)
- [模型体验](#model-experience)
- [已知限制与后续工作](#known-limitations-and-deferred-work)
- [开发备注](#dev-note)

-----

<a id="use-this-package"></a>
## 使用本包

在技能注册表和 `dsh-tool-skill` 旁挂载技能提供者。提供者负责 Office 与 Python 文档库说明，并为每个技能追加 Python 环境说明。Office 预览、转换和重算仍需组合 [`tool-document`](../../document/tool-document/README.zh.md)。

```yaml
- name: '@deepseek-ai/dsh-skill-office'

```

| 字段 | 默认值 | 含义 |
|---|---|---|
| `assetRoot` | 包内 `assets/` | 包含各技能目录（内有 `SKILL.md`）的绝对路径。 |
| `pythonEnvironment` | `'workspace-dependencies'` | 两个技能指引模型使用的 Python 环境；见下文。 |

`pythonEnvironment` 选择追加到两个技能末尾的固定说明。两个取值都先遵守用户或适用 AGENTS.md 明确要求的环境。`'workspace-dependencies'` 指引模型调用 `load_workspace_dependencies`，使用其返回的内置 Python 与库；仅在同时挂载 `dsh-tool-workspace-dependencies` 时使用。只挂载本包而不挂载 `dsh-tool-workspace-dependencies` 的自定义组合必须配置 `pythonEnvironment: user`。`'user'` 指引模型使用项目或用户已有的 PATH 上的 Python，先检查所需库能否 import，缺少时说明需要安装的包，未经用户同意不向全局环境安装。

相对路径的 `assetRoot` 会阻止注册。目录发现和加载时读取各个技能的 `SKILL.md`。技能文件缺失或无效时，只省略该技能并记录给出路径的警告；发现之后文件消失时，加载失败并从目录移除。其他读取错误（例如文件被锁）会使本次发现不完整，由注册表重试。加载说明时不解析可执行文件，也不准备引擎；调用 Office 工具时才会报告 LibreOffice Kit 不可用。Python 示例通过已配置的 shell 运行，不安装库。AnyDoc 在本地处理文本型 PDF；扫描件使用单独内置的 PDF Inspector OCR，且仅离线运行。

<a id="progressive-loading"></a>
### 渐进加载

模型依据任务选择技能；宿主不会根据文件扩展名注入完整说明。资源完整时，`office` 和 `python-document-libraries` 都列入目录，可通过 `skill` 加载或由用户显式调用。加载 `office` 会返回 Word、PowerPoint 和 Excel 的精简说明，并使三个 Office 工具从下一步开始可用；加载 `python-document-libraries` 则提供 AnyDoc、pikepdf、PyMuPDF、pypdfium2、img2pdf、ReportLab、Matplotlib 和 Beautiful Soup 的基础示例。后者通过配置的 Python 环境和 shell 调用库，不增加专用工具。python-docx、openpyxl 和 python-pptx 无法打开的旧格式 `.doc`、`.xls`、`.ppt` 文件，先用 `document_convert` 转换。

```mermaid
flowchart TD
    A["Initial catalog: Office and Python library summaries"]
    A -->|Non-Office task| N["Continue without loading Office instructions"]
    A -->|Office task| B["skill(office): inline guidance and tool activation"]
    A -->|Document extraction or Python library use| L["skill(python-document-libraries): local Python examples"]

    B -->|Create or edit| D["Author and validate content, structure and data"]
    D -->|No additional operation needed| F["Deliver"]

    B -->|Render or inspect| R["document_render: images in the tool result"]
    D -->|Changed slides or visual inspection| R
    R --> V["Inspect rendered images"]
    V --> F

    B -->|Formula recalculation| X["document_recalculate, shell copy"]
    D -->|Formula recalculation| X
    X --> F

    B -->|Format conversion or PDF export| P["document_convert, shell copy"]
    D -->|Format conversion or PDF export| P
    P --> F
```

内联说明列出了各格式容易导致静默数据丢失的要点：Word 文本编辑在 run 内部修改文字，因为直接给 `paragraph.text` 赋值会丢弃段落内 run 的格式，且中日韩文字除设置 `run.font.name` 外还需设置 `w:eastAsia` 字体；PowerPoint 编辑后渲染修改过的幻灯片，因为 python-pptx 无法测量文字是否超出文本框；Excel 编辑在需要显示公式结果时调用 `document_recalculate`，因为 openpyxl 写入公式时不计算结果，且不要将 pandas DataFrame 直接覆盖写入已有工作簿，否则会丢失其他工作表、公式和格式；除非用户要求覆盖，否则保留原文件。预览图片直接出现在 `document_render` 结果中，转换和重算的文件以临时路径返回，由模型用 `cp` 或 `Copy-Item` 复制进工作区。操作结束后，已加载的说明仍属于会话历史。图中描述各端常规预设，不改变 minimal 或 sdk-minimal 的纯 shell 定义。

-----

<a id="understand-the-implementation"></a>
## 理解实现

<details>
<summary>实现细节 — 点击展开</summary>

提供者在目录发现时读取摘要，按需读取正文。注册表优先级、作用域和调用权限适用于该技能，因此优先级更高的同名 `office` 技能会替换内置说明。加载结果包含用于解析相对引用的资源目录。卸载提供者会移除该候选技能。

提供者不注册工具或激活投影。通用技能加载器记录已加载技能的结果。PTC 程序需输出或返回完整的 `tools.skill(...)` 结果，使说明进入模型上下文。恢复和 fork 使用现有会话历史及工具声明更新机制。加载技能时不解析任何可执行文件。

| 文件 | 职责 |
|---|---|
| [`src/index.ts`](src/index.ts) | 注册提供者、读取 `SKILL.md`，并追加 Python 环境说明。 |

| [`assets/office/`](assets/office/) | `SKILL.md` 内联 Office 说明与工具激活指引。 |
| [`assets/python-document-libraries/`](assets/python-document-libraries/) | `SKILL.md` 内置 Python 文档库的基础调用方法。 |

</details>

-----

<a id="further-exploration"></a>
## 进一步探索

- [技能注册表](../skill/README.zh.md) — 发现和优先级。
- [技能工具](../tool-skill/README.zh.md) — 模型目录和加载正文。
- [文件交付](../../deliverables/tool-present/README.zh.md) — 当前源文件路径交付。
- [Office 工具](../../document/tool-document/README.zh.md) — 渲染、转换和重算。

-----

<a id="model-experience"></a>
## 模型体验

间接影响：`dsh-tool-skill` 在目录中渲染技能摘要，并通过 `skill(office)` 或 `skill(python-document-libraries)` 返回完整说明。每个技能末尾的 Python 环境部分按 `pythonEnvironment` 指向 `load_workspace_dependencies` 或用户已有的 Python。

#### KV Cache 影响

技能结果追加到历史中，操作完成后已加载文本或图片仍保留在历史中。挂载 `tool-document` 时，首次成功加载 `office` 会在下一步启用三个工具声明。Python 文档库技能不增加工具声明。因技能文件不可读而省略或移除的技能会改变目录，后续步骤会将其作为目录更新发布。技能正文按需加载，未选择时 Python 调用示例不会进入上下文。

## 已知限制与后续工作

<a id="known-limitations-and-deferred-work"></a>

- 提供者不安装或更新 Python 库。
- LibreOffice 输出可能不同于原生 Office 应用。
- 旧格式、加密和启用宏的文件需要适用的独立工作流。
- 不使用云端 OCR。Windows x64、Linux x64/ARM64 和 macOS 14+ Apple 芯片可通过内置离线 PDF Inspector 处理扫描页；Intel macOS 不支持扫描页 OCR。
- 被省略的技能只通过 `ctx.logger` 报告；产品界面不会提示用户已安装资源缺失（跟踪 issue #7677）。
- `SKILL.md` 缺失或元数据无效的技能被判为持久失败，技能目录会在不含它的状态下被缓存；补回文件后，需要重启应用或重新加载插件，该技能才会出现。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者工作上下文 — 点击展开</summary>

无。

</details>
