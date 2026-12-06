// Publishes every package whose current version is not on npm yet.
//
// `pnpm pack` builds the archive (it replaces `workspace:^` with the real version), and
// `npm publish` uploads it: pnpm 11 sends the request without the npm login/token, npm does not.
//
// Usage: node scripts/publish.mjs [--tag beta] [--dry-run]

import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

const args = process.argv.slice(2)
const tagIndex = args.indexOf('--tag')
const tag = tagIndex === -1 ? 'beta' : args[tagIndex + 1]
const dryRun = args.includes('--dry-run')

const root = resolve(import.meta.dirname, '..')
const packagesDir = join(root, 'packages')
const outDir = join(root, '.publish')
const isWindows = process.platform === 'win32'
const npm = isWindows ? 'npm.cmd' : 'npm'
const pnpm = isWindows ? 'pnpm.cmd' : 'pnpm'

const existsOnNpm = (name, version) =>
  spawnSync(npm, ['view', `${name}@${version}`, 'version'], { encoding: 'utf8', shell: isWindows })
    .stdout.trim() === version

rmSync(outDir, { recursive: true, force: true })
mkdirSync(outDir, { recursive: true })

const failed = []

for (const dir of readdirSync(packagesDir)) {
  const manifestPath = join(packagesDir, dir, 'package.json')
  let manifest

  try {
    manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  } catch {
    continue
  }

  if (manifest.private) continue

  const { name, version } = manifest

  if (existsOnNpm(name, version)) {
    console.log(`= ${name}@${version} is already on npm`)
    continue
  }

  console.log(`> publishing ${name}@${version} with tag "${tag}"`)

  try {
    const packDir = join(outDir, dir)
    mkdirSync(packDir, { recursive: true })

    execFileSync(pnpm, ['pack', '--pack-destination', packDir], {
      cwd: join(packagesDir, dir),
      stdio: 'inherit',
      shell: isWindows,
    })

    const archive = readdirSync(packDir).find((file) => file.endsWith('.tgz'))

    execFileSync(
      npm,
      ['publish', join(packDir, archive), '--access', 'public', '--tag', tag, ...(dryRun ? ['--dry-run'] : [])],
      { stdio: 'inherit', shell: isWindows },
    )

    // changesets/action pushes the tags it finds in these lines, so create them here
    // (changeset publish did it; this script does not).
    if (!dryRun) {
      execFileSync('git', ['tag', `${name}@${version}`], { stdio: 'inherit' })
      console.log(`New tag: ${name}@${version}`)
    }
  } catch (error) {
    console.error(`! ${name}@${version} failed: ${error.message}`)
    failed.push(`${name}@${version}`)
  }
}

rmSync(outDir, { recursive: true, force: true })

if (failed.length) {
  console.error(`Failed to publish: ${failed.join(', ')}`)
  process.exit(1)
}
