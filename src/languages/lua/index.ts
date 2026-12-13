import 'monaco-editor/languages/definitions/lua/register'
import type { LanguageSupport } from '..'

export default {
  extension: 'lua',
  keywords:
    'and break do else elseif end false for function goto if in local nil not or repeat return then true until while ipairs pairs print require string table math type tonumber tostring',
  members: {
    'math.': 'abs ceil cos floor huge log max min pi random randomseed sin sqrt',
    'string.': 'byte char find format gsub len lower match rep sub upper',
    'table.': 'concat insert remove sort unpack',
  },
  snippets: {
    function: 'function ${1:name}($2)\n\t$0\nend',
    print: 'print($1)',
    for: 'for ${1:i} = 1, ${2:n} do\n\t$0\nend',
  },
  loadRunner: async () =>
    (await import('../../runtime/client')).inWorker(
      () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
    ),
} satisfies LanguageSupport
