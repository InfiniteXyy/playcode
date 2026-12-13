import 'monaco-editor/languages/definitions/csharp/register'
import type { LanguageSupport } from '..'

export default {
  extension: 'cs',
  keywords:
    'abstract async await bool break byte case catch char class const continue decimal default delegate do double else enum false finally float for foreach if in int interface internal long namespace new null object override private protected public readonly ref return static string struct switch this throw true try using var virtual void while Console WriteLine Task List',
  members: {
    'Console.': 'Write WriteLine Read ReadLine ReadKey Clear Error Out',
    'Math.': 'Abs Ceiling Floor Max Min Pow Round Sqrt',
    'System.': 'Console Collections IO Linq Math Text Threading',
  },
  snippets: {
    cw: 'Console.WriteLine($1);',
    prop: 'public ${1:string} ${2:Name} { get; set; }',
    main: 'static void Main(string[] args) {\n\t$0\n}',
  },
  loadRunner: async () => (await import('./run')).default,
} satisfies LanguageSupport
