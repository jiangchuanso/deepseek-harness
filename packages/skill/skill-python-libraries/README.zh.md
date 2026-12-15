---
description: "面向启用、使用或调试离线文档、PDF、图片和 HTML 工作流的 Python 文档库内置技能。"
kind: "package-reference"
---

# @deepseek-ai/dsh-skill-python-libraries

[English](README.md) | 中文

## 摘要

智能体可以从该内置提供器加载 `python-document-libraries` 技能，使用 DeepSeek Harness 随附的离线 Python 库完成文档转换、PDF 检查与渲染、本地 OCR、图片处理、图表生成和 HTML 解析。提供器从包内资产读取技能，并在末尾附加配置的 Python 环境说明。

## 目录

- [使用本包](#use-this-package)
- [理解实现](#understand-the-implementation)
- [延伸阅读](#further-exploration)
- [模型体验](#model-experience)
- [已知限制与后续工作](#known-limitations-and-deferred-work)

-----

<a id="use-this-package"></a>
## 使用本包

启用该插件后，`python-document-libraries` 会出现在会话技能目录中；模型可以按名称加载它，再使用随包 Python 库。

在插件页中，该组件名为 **DSH**，使用 DSH 标签图标。技能名为 `python-document-libraries`。

### 何时选择

当离线文档、PDF、图片或 HTML 工作应使用随包 Python 运行时和库而不是系统解释器时，选择该提供器。如果部署没有主运行时载荷，或所有此类工作都通过专用 Office 工具完成，则跳过它。

### 启用插件

将 `@deepseek-ai/dsh-skill-python-libraries` 安装到 profile，并插入插件行：

```yaml
- insert:
    - id: skill-python-libraries
      name: '@deepseek-ai/dsh-skill-python-libraries'
      config:
        pythonEnvironment: 'workspace-dependencies'
```

部署没有随包主运行时时，改用 `user`。

### Python 库技能提供什么

- **文档转换：** `anydoc` 将 Word、PowerPoint、Excel、OpenDocument、RTF、EPUB、CSV 和文本 PDF 转为 Markdown。
- **PDF 与 OCR：** `pikepdf`、`pymupdf`、`pypdfium2`、PDF Inspector 和随包 PP-OCRv6 Small 资源处理 PDF 结构、渲染和离线扫描页 OCR。
- **图片与 PDF：** Pillow 处理本地图片；`img2pdf` 不重新编码地将图片合并为 PDF。
- **图表与 HTML：** Matplotlib 使用非交互后端渲染图表；Beautiful Soup 解析本地 HTML。

### 可观察的成功与失败

启用行会让 `python-document-libraries` 出现在目录中并可按名称加载。包内 `SKILL.md` 缺失或格式错误时，该技能会从目录中省略并输出一条警告；瞬时读取失败会在下次发现时重试。

-----

<a id="understand-the-implementation"></a>
## 理解实现

### 设计概念

该插件把文档库指令与 Office 技能族分离，使上游 Office 改动和离线库改动可以独立演进。仅修改库指令时，技能名、描述、正文结构和 Python 环境尾注保持稳定。

### 源码映射

| 路径 | 用途 |
| --- | --- |
| `src/index.ts` | Cordis 插件、技能提供器、校验与错误报告 |
| `assets/python-document-libraries/SKILL.md` | 包内技能指令 |
| `locale/*.json` | 插件元信息标题与描述 |

-----

<a id="further-exploration"></a>
## 延伸阅读

参见 [tool-workspace-dependencies](../../skill/tool-workspace-dependencies/README.zh.md) 了解依赖查询工具，参见 [skill-office](../skill-office/README.zh.md) 了解 Office 技能族。

-----

<a id="model-experience"></a>
## 模型体验

模型会在会话技能目录中看到 `python-document-libraries`，并按需加载完整正文，因此目录文本保持精简。

### KV 缓存影响

保持目录摘要稳定后，库指令修订只会改变按需加载的技能正文。

-----

<a id="known-limitations-and-deferred-work"></a>
## 已知限制与后续工作

macOS Intel 没有本地 OCR。绝不使用 hosted OCR。浏览器渲染库和大型本地语义检索模型不属于该载荷。

### 开发说明

随包 Python 发行版版本来自共享主运行时锁；库集合变化时须更新第三方声明生成器。
