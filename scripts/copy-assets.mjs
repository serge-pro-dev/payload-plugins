// Copies the .css files of ./src to ./dist (the compiler only handles TypeScript).
import { cpSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'

const source = 'src'
const target = 'dist'

const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)

    if (statSync(path).isDirectory()) {
      walk(path)
    } else if (path.endsWith('.css')) {
      const destination = join(target, path.slice(source.length + 1))

      mkdirSync(dirname(destination), { recursive: true })
      cpSync(path, destination)
    }
  }
}

if (existsSync(source)) walk(source)
