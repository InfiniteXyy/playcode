import { LuaFactory } from 'wasmoon'
import { fetchRuntime } from '../../runtime/files'
import { assets } from '../../runtime/types'
import { run } from '../../runtime/worker'

run(async (code, write) => {
  const response = await fetchRuntime(assets('lua/glue.wasm'))
  const wasm = URL.createObjectURL(await response.blob())
  const lua = await new LuaFactory(wasm).createEngine().finally(() => URL.revokeObjectURL(wasm))
  try {
    lua.global.set('print', (...args: unknown[]) => write(args.join('\t') + '\n'))
    await lua.doString(code)
  } finally {
    lua.global.close()
  }
})
