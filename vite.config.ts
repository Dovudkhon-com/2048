import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Include every generated chunk (also lazily loaded motion code), font and public icon.
// A change to any file gives the new worker a separate cache.
function offline(): Plugin {
  return {
    name: '2048-offline',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const source = readFileSync('src/offline-worker.js', 'utf8')
      const hash = createHash('sha256').update(source)
      const paths = [...Object.keys(bundle), ...readdirSync('public')].sort()
      for (const name of paths) {
        const file = bundle[name]
        hash
          .update(name)
          .update(
            !file
              ? readFileSync('public/' + name)
              : file.type === 'chunk'
                ? file.code
                : file.source,
          )
      }
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: source
          .replace('__VERSION__', JSON.stringify(hash.digest('hex').slice(0, 16)))
          .replace('__ASSETS__', JSON.stringify(paths)),
      })
    },
  }
}

export default defineConfig({ plugins: [react(), offline()], base: './' })
