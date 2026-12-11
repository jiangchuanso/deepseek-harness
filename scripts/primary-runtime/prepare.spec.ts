import { readFileSync } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { zipSync } from 'fflate'
import { expect, it } from 'vitest'
import { primaryRuntimePayloadDigest, unpackPrimaryRuntimeWheel } from './prepare.ts'
import lock from './lock.json' with { type: 'json' }

it('covers every SDK wheel target with the shared interpreter lock', () => {
  const platforms = JSON.parse(readFileSync(new URL('../../python/sdk-runtime/platforms.json', import.meta.url), 'utf8')) as Record<string, unknown>
  expect(Object.keys(lock.targets).sort()).toEqual(Object.keys(platforms).map(target => target.replace('macos-', 'mac-')).sort())
})

it.each(Object.entries(lock.targets))('records every locked wheel distribution and version for %s', (_target, artifact) => {
  const normalize = (name: string): string => name.toLowerCase().replace(/[-_.]+/gu, '-')
  const distributions = [...artifact.wheels, ...lock.wheels].map(({ url }) => {
    const [name, version] = basename(new URL(url).pathname).split('-')
    return [normalize(name!), version] as const
  })
  const declared = Object.entries(lock.pythonPackages).map(([name, version]) => [normalize(name), version] as const)
  expect(new Set(distributions.map(([name]) => name)).size).toBe(distributions.length)
  expect(new Set(declared.map(([name]) => name)).size).toBe(declared.length)
  expect(Object.fromEntries(distributions)).toEqual(Object.fromEntries(declared))
})

it('pins offline OCR assets for every supported target and includes them in the payload identity', () => {
  const ocrTargets = Object.keys(lock.ocrRuntime.targets).sort()
  expect(ocrTargets).toEqual(Object.keys(lock.targets).filter(target => target !== 'mac-x64').sort())
  expect(lock.ocrRuntime.model.files.map(file => file.name)).toEqual([
    'pp-ocrv6_small_det.onnx', 'pp-ocrv6_small_rec.onnx', 'ppocrv6_dict.txt',
  ])
  for (const model of lock.ocrRuntime.model.files) expect(model.sha256).toMatch(/^[a-f0-9]{64}$/u)
  for (const artifact of Object.values(lock.ocrRuntime.targets)) {
    expect(artifact.pdfiumSha256).toMatch(/^[a-f0-9]{64}$/u)
    expect(artifact.onnxRuntimeSha256).toMatch(/^[a-f0-9]{64}$/u)
  }
  const original = primaryRuntimePayloadDigest('linux-x64', lock, undefined)
  const changed = structuredClone(lock)
  changed.ocrRuntime.model.files[0]!.sha256 = 'f'.repeat(64)
  expect(primaryRuntimePayloadDigest('linux-x64', changed, undefined)).not.toBe(original)
  expect(primaryRuntimePayloadDigest('mac-x64', changed, undefined))
    .toBe(primaryRuntimePayloadDigest('mac-x64', lock, undefined))
  const unrelatedTargetChanged = structuredClone(lock)
  unrelatedTargetChanged.ocrRuntime.targets['win-x64'].pdfiumSha256 = 'e'.repeat(64)
  expect(primaryRuntimePayloadDigest('linux-x64', unrelatedTargetChanged, undefined)).toBe(original)
})

it('keeps auxiliary wheel data files under the distribution data directory', async () => {
  const root = await mkdtemp(join(tmpdir(), 'desktop-wheel-data-'))
  try {
    const archive = join(root, 'data.whl')
    await writeFile(archive, zipSync({ 'sample-1.0.data/data/share/man/man1/ttx.1': Buffer.from('fonttools manual\n') }))
    const destination = join(root, 'site-packages')
    await unpackPrimaryRuntimeWheel(archive, destination)
    expect(await readFile(join(destination, 'sample-1.0.data/data/share/man/man1/ttx.1'), 'utf8')).toBe('fonttools manual\n')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
