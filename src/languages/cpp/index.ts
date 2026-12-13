import 'monaco-editor/languages/definitions/cpp/register'
import type { LanguageSupport } from '..'

export default {
  extension: 'cpp',
  keywords:
    'alignas auto bool break case catch char class const constexpr continue cout cin cerr decltype default delete double else enum false float for if int long namespace new nullptr private protected public return short sizeof static std string struct switch template this throw true try typename unsigned using vector virtual void while printf scanf size_t endl push_back',
  members: {
    'std::':
      'array cout cin cerr endl string vector pair map unordered_map set queue stack sort max min find size move make_unique make_shared getline to_string',
  },
  snippets: {
    main: 'int main() {\n\t$0\n\treturn 0;\n}',
    cout: 'std::cout << ${1:value} << std::endl;',
    include: '#include <${1:iostream}>',
    for: 'for (int ${1:i} = 0; $1 < ${2:n}; ++$1) {\n\t$0\n}',
  },
  loadRunner: async () => (await import('../../runtime/compiler')).clang('cpp'),
} satisfies LanguageSupport
