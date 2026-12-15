import { readdir, readFile } from 'node:fs/promises'
import { join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Context } from '@deepseek-ai/cordis'
import SkillRegistry from '@deepseek-ai/dsh-skill'
import * as SkillPythonLibraries from '@deepseek-ai/dsh-skill-python-libraries'
import { describe, expect, it } from 'vitest'

const assets = fileURLToPath(new URL('../assets/', import.meta.url))
const skillDirectory = join(assets, 'python-document-libraries').split(sep).join('/')
const description = 'Extract or convert documents, inspect or render PDFs, create PDFs and charts, and parse HTML with the bundled Python libraries. Load for these operations.'
const userPython = 'Follow an explicit user or applicable AGENTS.md requirement for a Python environment. Otherwise use the project\'s or user\'s existing Python, such as `python3` or `python` on PATH. Before the first script, check that this Python can import the libraries the workflow needs. If Python or a library is missing, tell the user which packages to install; do not install packages into a global environment without the user\'s agreement.'
const workspacePython = 'Follow an explicit user or applicable AGENTS.md requirement for a Python environment. Otherwise call `load_workspace_dependencies` and run scripts with its Python executable and bundled libraries. Do not install packages or search for a system Python for the default workflow. If the tool is unavailable, use an already configured environment and report a missing dependency only when it prevents the requested operation.'

describe('dsh-skill-python-libraries', () => {
  it('packages one directory skill and removes it on disposal', async () => {
    const ctx = new Context()
    try {
      await ctx.plugin(SkillRegistry)
      const fiber = await ctx.plugin(SkillPythonLibraries)
      expect(await ctx.skills.list()).toEqual([{
        name: 'python-document-libraries',
        description,
        invocation: { modelInvocable: true, userInvocable: true },
        provider: 'dsh-python-libraries',
        source: 'bundled',
        resourceBase: { kind: 'directory', path: skillDirectory },
      }])
      const loaded = (await ctx.skills.get('python-document-libraries'))!
      expect(loaded.resourceBase).toEqual({ kind: 'directory', path: skillDirectory })
      expect(loaded.content).toBe(`${(await readFile(join(assets, 'python-document-libraries', 'SKILL.md'), 'utf8'))
        .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/u, '').trim()}\n\n## Python environment\n\n${workspacePython}`)
      await fiber.dispose()
      expect(await ctx.skills.list()).toEqual([])
    } finally { await ctx.fiber.dispose() }
  })

  it('packages only the skill directory and supports the user Python footer', async () => {
    expect(await readdir(assets)).toEqual(['python-document-libraries'])
    expect(await readdir(join(assets, 'python-document-libraries'))).toEqual(['SKILL.md'])
    const ctx = new Context()
    try {
      await ctx.plugin(SkillRegistry)
      await ctx.plugin(SkillPythonLibraries, { pythonEnvironment: 'user' })
      const content = (await ctx.skills.get('python-document-libraries'))!.content
      expect(content.endsWith(`\n\n## Python environment\n\n${userPython}`)).toBe(true)
      for (const library of ['anydoc', 'pikepdf', 'fitz', 'pypdfium2', 'img2pdf', 'reportlab', 'matplotlib', 'bs4', 'PIL']) {
        expect(content).toContain(library)
      }
    } finally { await ctx.fiber.dispose() }
  })
})
