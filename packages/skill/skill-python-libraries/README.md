---
description: "The bundled Python document-library skill for users and maintainers enabling, using, or debugging offline document, PDF, image, and HTML workflows."
kind: "package-reference"
---

# @deepseek-ai/dsh-skill-python-libraries

English | [中文](README.zh.md)

## Summary

Agents can load the `python-document-libraries` skill from this bundled provider and use the offline Python libraries shipped with DeepSeek Harness for document conversion, PDF inspection and rendering, local OCR, image processing, chart generation, and HTML parsing. The provider reads its skill from packaged assets and appends the configured Python environment section.

## Table of Contents

- [Use this package](#use-this-package)
- [Understand the implementation](#understand-the-implementation)
- [Further Exploration](#further-exploration)
- [Model Experience](#model-experience)
- [Known Limitations and Deferred Work](#known-limitations-and-deferred-work)

-----

<a id="use-this-package"></a>
## Use this package

Enable the plugin to make the `python-document-libraries` skill available in the session skill catalog. The model can then load it by name before using the bundled Python libraries.

In Plugins, this component is named **DSH** and uses the DSH tag icon. Its skill is named `python-document-libraries`.

### When to choose it

Choose this provider when offline document, PDF, image, or HTML work should use the bundled Python runtime and libraries instead of a system interpreter. Skip it when the deployment has no primary runtime payload or when all such work happens through dedicated Office tools.

### Enable the plugin

Install `@deepseek-ai/dsh-skill-python-libraries` into the profile and insert its plugin row:

```yaml
- insert:
    - id: skill-python-libraries
      name: '@deepseek-ai/dsh-skill-python-libraries'
      config:
        pythonEnvironment: 'workspace-dependencies'
```

Use `user` instead of `workspace-dependencies` when the deployment has no bundled primary runtime.

### What the Python libraries skill provides

- **Document conversion:** `anydoc` converts Word, PowerPoint, Excel, OpenDocument, RTF, EPUB, CSV, and text-based PDF files to Markdown.
- **PDF and OCR:** `pikepdf`, `pymupdf`, `pypdfium2`, PDF Inspector, and bundled PP-OCRv6 Small assets handle PDF structure, rendering, and offline scanned-page OCR.
- **Images and PDFs:** Pillow handles local image processing; `img2pdf` combines images into PDFs without re-encoding.
- **Charts and HTML:** Matplotlib renders charts with a non-interactive backend; Beautiful Soup parses local HTML.

### Observable success and failures

An active row makes `python-document-libraries` visible in the catalog and loadable by name. A missing or malformed packaged `SKILL.md` omits the skill from the catalog and reports one warning; transient read failures retry on the next discovery.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

### Design concept

The plugin keeps document-library instructions separate from the Office skill family so upstream Office changes and offline library changes evolve independently. The skill name, description, body, and Python environment footer remain stable when only library guidance changes.

### Source map

| Path | Purpose |
| --- | --- |
| `src/index.ts` | Cordis plugin, skill provider, validation, and error reporting |
| `assets/python-document-libraries/SKILL.md` | Packaged skill instructions |
| `locale/*.json` | Plugin metadata titles and descriptions |

-----

<a id="further-exploration"></a>
## Further Exploration

See [tool-workspace-dependencies](../../skill/tool-workspace-dependencies/README.md) for the dependency query tool and [skill-office](../skill-office/README.md) for the Office skill family.

-----

<a id="model-experience"></a>
## Model Experience

The model sees `python-document-libraries` in the session skill catalog and loads the full body on demand, so the catalog text stays small.

### KV-cache effect

Keeping the catalog summary stable lets only the loaded skill body change when library guidance is revised.

-----

<a id="known-limitations-and-deferred-work"></a>
## Known Limitations and Deferred Work

Local OCR is unavailable on macOS Intel. Hosted OCR is never used. Browser-rendering libraries and large local semantic-search models are not part of this payload.

### Dev Note

Bundled Python distribution versions come from the shared primary-runtime lock; update the notices generator when the library set changes.
