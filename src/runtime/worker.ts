import type { WorkerMessage } from './types'

type Program<Options> = (code: string, write: (text: string) => void, options: Options) => Promise<void | string>

export function run<Options>(program: Program<Options>) {
  const send = (message: WorkerMessage) => self.postMessage(message)
  self.onmessage = async ({ data: { code, ...options } }) => {
    try {
      const error = await program(code, (text) => send({ type: 'write', text }), options)
      send({ type: 'done', error: error || undefined })
    } catch (error) {
      send({ type: 'error', text: error instanceof Error ? error.message : String(error) })
    }
  }
}
