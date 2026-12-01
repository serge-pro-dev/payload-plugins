// Removes ./dist of the package the script runs in (pnpm runs scripts in the package folder).
import { rmSync } from 'node:fs'

rmSync('dist', { recursive: true, force: true })
