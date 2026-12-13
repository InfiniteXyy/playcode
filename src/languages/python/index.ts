import 'monaco-editor/languages/definitions/python/register'
import type { LanguageSupport } from '..'

export default {
  extension: 'py',
  keywords:
    'and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield abs all any bool bytes dict enumerate filter float input int isinstance len list map max min open print range reversed set sorted str sum tuple type zip',
  members: {
    'math.': 'ceil comb cos exp fabs factorial floor log pi pow radians sin sqrt tan',
    'sys.': 'argv exit path platform stdin stdout stderr version',
    'os.': 'environ getcwd listdir makedirs path remove rename walk',
    'os.path.': 'abspath basename dirname exists isdir isfile join split splitext',
    'json.': 'dump dumps load loads',
  },
  snippets: {
    print: 'print($1)',
    def: 'def ${1:name}($2):\n\t$0',
    for: 'for ${1:item} in ${2:items}:\n\t$0',
    if: 'if ${1:condition}:\n\t$0',
    main: 'if __name__ == "__main__":\n\t$0',
  },
  loadRunner: async () =>
    (await import('../../runtime/client')).inWorker(
      () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
    ),
} satisfies LanguageSupport
