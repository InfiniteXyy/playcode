import type { Language } from '@browserrun/sandrun'
import { reusable } from './reusable'
import { assets, type Runner } from './types'

async function createSandbox() {
  // Sandrun serializes its worker with Function.toString(). Keep the upstream
  // ESM intact so dev-server import helpers don't leak into the sandbox.
  const { createRunner }: typeof import('@browserrun/sandrun') = await import(
    /* @vite-ignore */ assets('sandrun/index.js')
  )
  return createRunner({
    ruby: 'cruby',
    runtimes: {
      sucrase: assets('sandrun/sucrase.js'),
      wasi: assets('sandrun/wasi.js'),
      go: assets('go/'),
      java: assets('java/'),
      ruby: assets('ruby/'),
      rubyjs: assets('ruby/'),
    },
  })
}

export function sandbox(language: Language): Runner {
  // Sandrun keeps compiled modules in the frame, with a fresh VM per run
  // and disposable workers for JavaScript and TypeScript.
  return reusable(
    createSandbox,
    async (runner, { code, write }) => {
      const result = await runner.run({ language, code, onOutput: (_, text) => write(text) })
      if (result.error) throw new Error(result.error)
      if (result.exitCode !== 0) return `Exited with code ${result.exitCode}`
    },
    (runner) => runner.dispose(),
  )
}
