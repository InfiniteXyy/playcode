import 'monaco-editor/languages/definitions/ruby/register'
import type { LanguageSupport } from '..'

export default {
  extension: 'rb',
  keywords:
    'alias and begin break case class def defined do else elsif end ensure false for if in module next nil not or puts print raise redo require rescue retry return self super then true undef unless until when while yield each map select attr_reader attr_accessor',
  members: {
    'Math.': 'cos exp log sin sqrt tan',
    'File.': 'basename dirname expand_path join open read write',
  },
  snippets: {
    def: 'def ${1:name}($2)\n\t$0\nend',
    each: 'each do |${1:item}|\n\t$0\nend',
    puts: 'puts $1',
  },
  loadRunner: async () => (await import('../../runtime/sandrun')).sandbox('ruby'),
} satisfies LanguageSupport
