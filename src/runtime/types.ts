export interface RunContext {
  code: string
  signal: AbortSignal
  write: (text: string) => void
}

export type Runner = (context: RunContext) => void | Promise<void>

export type WorkerMessage = { type: 'write'; text: string } | { type: 'done' } | { type: 'error'; text: string }

export function assets(path: string) {
  return new URL(`${import.meta.env.BASE_URL}runtimes/${path}`, location.origin).href
}
