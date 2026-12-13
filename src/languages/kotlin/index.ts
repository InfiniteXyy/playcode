import 'monaco-editor/languages/definitions/kotlin/register'
import type { LanguageSupport } from '..'

export default {
  extension: 'kt',
  keywords:
    'as break by class companion constructor continue data do else false for fun if import in interface is object override package private public return sealed super suspend this throw true try typealias val var when while Int String Boolean List println listOf',
  members: {
    'Int.': 'MAX_VALUE MIN_VALUE SIZE_BITS SIZE_BYTES',
    'Double.': 'MAX_VALUE MIN_VALUE NaN NEGATIVE_INFINITY POSITIVE_INFINITY',
    'kotlin.': 'collections io math random ranges sequences text time',
  },
  snippets: {
    fun: 'fun ${1:name}($2) {\n\t$0\n}',
    main: 'fun main() {\n\t$0\n}',
    println: 'println($1)',
  },
  loadRunner: async () => (await import('../../runtime/compiler')).compiler('kotlin', { target: 'js' }),
} satisfies LanguageSupport
