import 'monaco-editor/languages/definitions/cpp/register'
import type { LanguageSupport } from '..'

export default {
  extension: 'c',
  keywords:
    'auto break case char const continue default do double else enum extern float for goto if inline int long register restrict return short signed sizeof static struct switch typedef union unsigned void volatile while printf fprintf scanf fgets NULL malloc free memcpy strlen size_t',
  snippets: {
    main: 'int main(void) {\n\t$0\n\treturn 0;\n}',
    printf: 'printf("${1:%d}\\n", ${2:value});',
    include: '#include <${1:stdio.h}>',
  },
  loadRunner: async () => (await import('../../runtime/compiler')).clang('c'),
} satisfies LanguageSupport
