import 'monaco-editor/languages/definitions/swift/register'
import type { LanguageSupport } from '..'

export default {
  extension: 'swift',
  keywords:
    'associatedtype break case class continue default defer do else enum false for func guard if import in init let nil private protocol public return self static struct switch throw throws true try var while Int String Bool print',
  members: {
    'String.': 'init localizedStringWithFormat repeating',
    'Int.': 'max min random',
    'Double.': 'infinity nan pi random',
  },
  snippets: {
    func: 'func ${1:name}($2) {\n\t$0\n}',
    print: 'print($1)',
  },
  loadRunner: async () => (await import('./run')).default(),
} satisfies LanguageSupport
