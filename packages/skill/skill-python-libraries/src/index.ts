/** Bundled Python document-library skill provider. */

import { readFile } from 'node:fs/promises'
import { isAbsolute, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Context } from '@deepseek-ai/cordis'
import { BUNDLED_SKILL_RANK, type SkillCandidate } from '@deepseek-ai/dsh-skill'
import { parse as parseYaml } from 'yaml'

const SKILL_NAME = 'python-document-libraries'
const PROVIDER_NAME = 'dsh-python-libraries'

/**
 * Python source for bundled document scripts: `'workspace-dependencies'` directs the model to the bundled interpreter and libraries
 * returned by `load_workspace_dependencies`; `'user'` directs it to an existing project or user Python.
 */
export type PythonEnvironment = 'workspace-dependencies' | 'user'

const PYTHON_ENVIRONMENT_SECTIONS: Readonly<Record<PythonEnvironment, string>> = {
  'workspace-dependencies': 'Follow an explicit user or applicable AGENTS.md requirement for a Python environment. Otherwise call `load_workspace_dependencies` and run scripts with its Python executable and bundled libraries. Do not install packages or search for a system Python for the default workflow. If the tool is unavailable, use an already configured environment and report a missing dependency only when it prevents the requested operation.',
  user: 'Follow an explicit user or applicable AGENTS.md requirement for a Python environment. Otherwise use the project\'s or user\'s existing Python, such as `python3` or `python` on PATH. Before the first script, check that this Python can import the libraries the workflow needs. If Python or a library is missing, tell the user which packages to install; do not install packages into a global environment without the user\'s agreement.',
}

/** Document-library skill resources and Python environment. */
export interface Config {
  /** Absolute assets directory containing the bundled skill folder; defaults to packaged assets. */
  assetRoot?: string
  /** Python environment named at the end of the skill. */
  pythonEnvironment?: PythonEnvironment
}

/** Resolve the Python environment section with an explicit default. */
function resolvePythonEnvironment(value: PythonEnvironment | undefined): PythonEnvironment {
  if (value === undefined) return 'workspace-dependencies'
  if (value !== 'workspace-dependencies' && value !== 'user') {
    throw new Error('skill-python-libraries: pythonEnvironment must be workspace-dependencies or user')
  }
  return value
}

/** Cordis plugin name. */
export const name = 'skill-python-libraries'
/** Registry used by the bundled provider. */
export const inject = ['skills']

function parseSkill(raw: string, path: string): { description: string; content: string } {
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(raw)
  if (frontmatter?.[1] === undefined) throw new Error(`skill-python-libraries: ${path} has no YAML frontmatter`)
  const metadata: unknown = parseYaml(frontmatter[1])
  const description = typeof metadata === 'object' && metadata !== null && 'description' in metadata
    ? metadata.description : undefined
  if (typeof description !== 'string' || description.length === 0) throw new Error(`skill-python-libraries: ${path} has no description`)
  return { description, content: raw.slice(frontmatter[0].length).trim() }
}

/** Outcome of reading the skill file: parsed metadata, or a failure that may clear on a later read. */
type SkillRead =
  | { readonly kind: 'loaded'; readonly description: string; readonly content: string }
  | { readonly kind: 'failed'; readonly error: unknown; readonly persistent: boolean }

/** Missing paths persist until the file appears; other read errors, such as locks, may clear. */
function persistentReadFailure(error: unknown): boolean {
  const code = error instanceof Error && 'code' in error ? error.code : undefined
  return code === 'ENOENT' || code === 'ENOTDIR'
}

/**
 * Register the bundled Python document-library skill whose `SKILL.md` the provider reads from `assetRoot` during
 * catalog discovery and loading. A distinct failure is reported once as a warning. A missing or invalid skill file
 * omits it from a complete catalog; its failed load returns `undefined` and invalidates the catalog.
 * @param ctx - Context carrying the skill registry.
 * @param config - Resolved configuration; `assetRoot` falls back to the packaged assets.
 * @throws When `assetRoot` is not absolute.
 */
export function apply(ctx: Context, config: Config = {}): void {
  const assetRoot = config.assetRoot ?? fileURLToPath(new URL('../assets/', import.meta.url))
  const pythonEnvironment = resolvePythonEnvironment(config.pythonEnvironment)
  if (!isAbsolute(assetRoot)) throw new Error('skill-python-libraries: assetRoot must be an absolute directory')
  let reportedFailure: string | undefined
  async function readSkill(signal: AbortSignal | undefined): Promise<SkillRead> {
    const path = join(assetRoot, SKILL_NAME, 'SKILL.md')
    let raw: string
    try {
      raw = await readFile(path, { encoding: 'utf8', signal })
    } catch (error) {
      if (signal?.aborted === true) throw error
      return failed(error, persistentReadFailure(error))
    }
    try {
      return { kind: 'loaded', ...parseSkill(raw, path) }
    } catch (error) {
      // Invalid metadata, including YAML errors that carry their own codes, persists until the file changes.
      return failed(error, true)
    }
  }
  function failed(error: unknown, persistent: boolean): SkillRead {
    const failure = String(error)
    if (reportedFailure !== failure) {
      reportedFailure = failure
      ctx.logger.warn(`skill-python-libraries: skill "${SKILL_NAME}" is unavailable: ${failure}`)
    }
    return { kind: 'failed', error, persistent }
  }
  ctx.skills.registerProvider(control => ({
    name: PROVIDER_NAME,
    async list(options) {
      const read = await readSkill(options.signal)
      if (read.kind === 'failed') return { candidates: [], complete: read.persistent }
      const directory = join(assetRoot, SKILL_NAME)
      const candidate: SkillCandidate = {
        name: SKILL_NAME, description: read.description,
        invocation: { modelInvocable: true, userInvocable: true },
        provider: PROVIDER_NAME, source: 'bundled', rank: BUNDLED_SKILL_RANK,
        resourceBase: { kind: 'directory', path: directory.split(sep).join('/') }, locator: join(directory, 'SKILL.md'),
      }
      return { candidates: [candidate], complete: true }
    },
    async get(candidate, options) {
      const { rank: _rank, locator: _locator, ...summary } = candidate
      const read = await readSkill(options.signal)
      if (read.kind === 'failed') {
        if (!read.persistent) throw read.error
        control.invalidate()
        return undefined
      }
      const content = `${read.content}\n\n## Python environment\n\n${PYTHON_ENVIRONMENT_SECTIONS[pythonEnvironment]}`
      return { ...summary, content }
    },
  }))
}
