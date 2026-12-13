import 'monaco-editor/languages/definitions/typescript/register'
import 'monaco-editor/languages/features/typescript/register'
import type { LanguageSupport } from '..'

export default {
  extension: 'ts',
  snippets: {
    log: 'console.log($1)',
    interface: 'interface ${1:Name} {\n\t$0\n}',
  },
  loadRunner: async () => (await import('../../runtime/sandrun')).sandbox('typescript'),
} satisfies LanguageSupport
