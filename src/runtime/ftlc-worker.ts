import { ConsoleStdout, File, OpenFile, PreopenDirectory, WASI } from '@bjorn3/browser_wasi_shim'
import { fetchRuntime } from './files'
import { assets, type RunContext } from './types'
import { run } from './worker'

let compiler: WebAssembly.Module

async function execute(module: WebAssembly.Module, args: string[], root: PreopenDirectory, write: RunContext['write']) {
  const stdout = new TextDecoder()
  const stderr = new TextDecoder()
  const output = (decoder: TextDecoder) => new ConsoleStdout((bytes) => write(decoder.decode(bytes, { stream: true })))
  const fds = [new OpenFile(new File([])), output(stdout), output(stderr), root]
  const wasi = new WASI(args, [], fds, { debug: false })
  const instance = await WebAssembly.instantiate(module, { wasi_snapshot_preview1: wasi.wasiImport })
  try {
    return wasi.start(instance as Parameters<WASI['start']>[0])
  } finally {
    const tail = stdout.decode() + stderr.decode()
    if (tail) write(tail)
  }
}

run<{ language: 'c' | 'cpp' }>(async (code, write, { language }) => {
  compiler ??= await WebAssembly.compileStreaming(fetchRuntime(assets('ftlc/ftlc.wasm')))

  // FTLC selects the language from the extension and includes both standard libraries.
  const filename = `main.${language}`
  const source = new File(new TextEncoder().encode(code))
  const root = new PreopenDirectory('/', new Map([[filename, source]]))
  const status = await execute(compiler, ['ftlc', '-O0', filename, '-o', 'main.wasm'], root, write)
  if (status) return `FTLC exited with code ${status}`

  const binary = root.dir.contents.get('main.wasm')
  if (!(binary instanceof File)) throw new Error('FTLC did not produce main.wasm')
  const program = await WebAssembly.compile(binary.data.slice())
  // The program gets its own memory and cannot see the compiler's files.
  const exitCode = await execute(program, ['main.wasm'], new PreopenDirectory('/', new Map()), write)
  if (exitCode) return `Exited with code ${exitCode}`
})
