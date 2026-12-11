---
description: "Progressively loaded Office and Python document-library skills, with authoring guidance and examples for bundled document processing libraries."
kind: "package-reference"
---

# @deepseek-ai/dsh-skill-office

English | [中文](README.zh.md)

## Summary

The catalog lists an `office` skill and a `python-document-libraries` skill. Their instructions load on demand, cover Office authoring and the bundled Python document-processing libraries, and end with the configured Python environment. The Web application and SDK profiles mount the provider; only Desktop, or an SDK with a primary runtime, also mounts the bundled dependency query.

## Table of Contents

- [Use this package](#use-this-package)
  - [Progressive loading](#progressive-loading)
- [Understand the implementation](#understand-the-implementation)
- [Further Exploration](#further-exploration)
- [Model Experience](#model-experience)
- [Known Limitations and Deferred Work](#known-limitations-and-deferred-work)
- [Dev Note](#dev-note)

-----

<a id="use-this-package"></a>
## Use this package

Mount the skill provider beside the skill registry and `dsh-tool-skill`. The provider supplies Office and Python document-library instructions and appends a Python environment section to each skill. Office preview, conversion, and recalculation still require [`tool-document`](../../document/tool-document/README.md).

```yaml
- name: '@deepseek-ai/dsh-skill-office'

```

| Field | Default | Meaning |
|---|---|---|
| `assetRoot` | Packaged `assets/` | Absolute directory containing the bundled skill folders, each with `SKILL.md`. |
| `pythonEnvironment` | `'workspace-dependencies'` | Python environment named by both skills; see below. |

`pythonEnvironment` selects one fixed section appended to both skills. Both values first defer to an explicit user or applicable AGENTS.md environment requirement. `'workspace-dependencies'` directs the model to call `load_workspace_dependencies` and use the bundled Python and libraries it returns; mount it only with `dsh-tool-workspace-dependencies`. A custom composition that mounts this package without `dsh-tool-workspace-dependencies` must configure `pythonEnvironment: user`. `'user'` directs the model to the project's or user's existing Python on PATH, to check that the required libraries import, and to name missing packages instead of installing them globally without the user's agreement.

A relative `assetRoot` rejects registration. Catalog discovery and loading read each bundled `SKILL.md`. A missing or invalid skill file omits only that skill from the catalog with a warning that names the path, and a file that disappears after discovery fails the load and removes that skill from the catalog. Other read errors, such as a locked file, leave discovery incomplete so the registry retries it. Loading instructions resolves no executable and prepares no engine; the Office tools report an unavailable LibreOffice Kit when called. Python examples run through the configured shell and do not install packages. AnyDoc handles text-based PDFs locally; scanned PDFs use the separately bundled PDF Inspector OCR path in offline mode only.

<a id="progressive-loading"></a>
### Progressive loading

The model chooses skills from the task; the host does not inject complete instructions based on file extensions. With complete resources, `office` and `python-document-libraries` are listed and loadable through `skill` or explicit user invocation. Loading `office` delivers concise Word, PowerPoint, and Excel guidance and makes the three Office tools available from the next step. Loading `python-document-libraries` provides basic examples for AnyDoc, pikepdf, PyMuPDF, pypdfium2, img2pdf, ReportLab, Matplotlib, and Beautiful Soup. The latter skill uses the configured Python environment and shell; it does not add direct tools. Legacy `.doc`, `.xls`, and `.ppt` files, which python-docx, openpyxl, and python-pptx cannot open, are converted with `document_convert` first.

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

The inline instructions state the silent data-loss pitfalls across formats: Word text edits change text inside runs because assigning `paragraph.text` drops run formatting, and CJK text needs a `w:eastAsia` font alongside `run.font.name`; PowerPoint edits render changed slides because python-pptx cannot measure whether text fits its box; Excel edits use `document_recalculate` when formula results must show because openpyxl writes formulas without calculated values, and avoid writing a pandas DataFrame over an existing workbook because that drops other sheets, formulas, and formatting; and the original file is kept unless the user asks to replace it. Preview images arrive in the `document_render` result, and converted and recalculated files arrive as temporary paths that the model copies into the workspace with `cp` or `Copy-Item`. Loaded instructions remain in session history after an operation finishes. The diagram describes ordinary presets across supported clients; it does not change the shell-only definition of minimal or sdk-minimal.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

The provider reads the description during catalog discovery and the body on demand. Registry precedence, scope, and invocation permissions apply to the skill, so a higher-precedence skill named `office` replaces the bundled instructions. The loaded skill includes its resource directory for relative references. Disposal unregisters the candidate.

The provider registers no tools or activation projection. Loaded skill results remain logged through the generic skill loader. In PTC programs, print or return the full `tools.skill(...)` result so its instructions reach the model. Resume and fork use existing session history and tool declaration reconciliation. Loading a skill resolves no executable.

| File | Responsibility |
|---|---|
| [`src/index.ts`](src/index.ts) | Provider registration, `SKILL.md` reads, and the appended Python environment section. |

| [`assets/office/`](assets/office/) | `SKILL.md` inline Office guidance and tool activation instructions. |
| [`assets/python-document-libraries/`](assets/python-document-libraries/) | `SKILL.md` basic calls for the bundled Python document libraries. |

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Skill registry](../skill/README.md) — discovery and precedence.
- [Skill tool](../tool-skill/README.md) — model catalogs and loaded bodies.
- [File delivery](../../deliverables/tool-present/README.md) — current source-path delivery.
- [Office tools](../../document/tool-document/README.md) — rendering, conversion, and recalculation.

-----

<a id="model-experience"></a>
## Model Experience

Indirectly, through `dsh-tool-skill`, which renders one-line summaries and returns the complete instructions from `skill(office)` or `skill(python-document-libraries)`. Each skill ends with a Python environment section that names either `load_workspace_dependencies` or the user's existing Python, according to `pythonEnvironment`.

#### KV Cache effect

Skill results append to history, and loaded text or images remain after an operation finishes. With `tool-document` mounted, the first successful `office` load enables the three tool declarations on the next step. The Python document-library skill adds no tool declarations. A skill omitted or removed for an unreadable skill file changes the catalog, which a later step publishes as a catalog update. Each skill body is loaded on demand, so the Python examples do not enter context unless selected.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- The provider does not install or update Python libraries.
- LibreOffice output can differ from native Office applications.
- Legacy, encrypted, and macro-enabled files need an appropriate separate workflow.
- Hosted OCR is never used. Scanned-page OCR is available through the bundled offline PDF Inspector runtime on Windows x64, Linux x64/ARM64, and macOS 14+ Apple Silicon; macOS Intel is unsupported.
- An omitted skill is reported only through `ctx.logger`; no product UI tells the user that installed resources are missing (tracking issue #7677).
- A skill whose `SKILL.md` is missing or whose metadata is invalid counts as a persistent failure, so the skill catalog is cached without it; restoring the file does not list the skill until the application restarts or the plugin reloads.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

None.

</details>
