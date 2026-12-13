import 'monaco-editor/languages/definitions/go/register'
import type { LanguageSupport } from '..'

export default {
  extension: 'go',
  keywords:
    'break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var bool byte error int int64 float64 rune string append cap close copy delete len make new nil panic print println recover fmt Println Printf Sprintf',
  members: {
    'fmt.': 'Errorf Fprint Fprintf Fprintln Print Printf Println Scan Scanf Scanln Sprint Sprintf Sprintln',
    'strings.': 'Contains Count HasPrefix HasSuffix Index Join Split ToLower ToUpper TrimSpace',
  },
  snippets: {
    main: 'func main() {\n\t$0\n}',
    func: 'func ${1:name}($2) $3 {\n\t$0\n}',
    println: 'fmt.Println($1)',
  },
  loadRunner: async () => (await import('../../runtime/sandrun')).sandbox('go'),
} satisfies LanguageSupport
