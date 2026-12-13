import 'monaco-editor/languages/definitions/javascript/register'
import 'monaco-editor/languages/features/typescript/register'
import type { LanguageSupport } from '..'

export default {
  extension: 'js',
  snippets: {
    log: 'console.log($1)',
    function: 'function ${1:name}($2) {\n\t$0\n}',
  },
  loadRunner: async () => (await import('../../runtime/sandrun')).sandbox('javascript'),
} satisfies LanguageSupport
