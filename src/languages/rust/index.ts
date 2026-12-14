import 'monaco-editor/languages/definitions/rust/register'
import type { LanguageSupport } from '..'

export default {
  extension: 'rs',
  keywords:
    'as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while bool char i32 i64 u32 u64 usize String Vec Option Result Some None Ok Err println format collect unwrap iter',
  members: {
    'std::': 'cmp collections env error fmt fs io iter mem net path process str string sync thread time vec',
    'String::': 'from from_utf8 new with_capacity',
    'Vec::': 'from new with_capacity',
  },
  snippets: {
    main: 'fn main() {\n\t$0\n}',
    println: 'println!("${1:{}}", ${2:value});',
    fn: 'fn ${1:name}($2) {\n\t$0\n}',
    let: 'let ${1:name} = ${2:value};',
  },
  loadRunner: async () => (await import('./run')).default(),
} satisfies LanguageSupport
