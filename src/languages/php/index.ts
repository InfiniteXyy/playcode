import 'monaco-editor/languages/definitions/php/register'
import type { LanguageSupport } from '..'

export default {
  extension: 'php',
  keywords:
    'abstract array as break case catch class const continue declare default do echo else elseif empty endfor endforeach endif endwhile enum extends false final finally fn for foreach function global if implements include instanceof interface isset namespace new null print private protected public require return static switch throw true try use while count strlen var_dump',
  members: {
    'DateTime::': 'createFromFormat createFromImmutable getLastErrors',
  },
  snippets: {
    echo: 'echo $1;',
    function: 'function ${1:name}($2) {\n\t$0\n}',
    foreach: 'foreach (\\$${1:items} as \\$${2:item}) {\n\t$0\n}',
  },
  loadRunner: async () =>
    (await import('../../runtime/client')).reusableWorker(
      () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
    ),
} satisfies LanguageSupport
