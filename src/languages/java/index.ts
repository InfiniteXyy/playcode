import 'monaco-editor/languages/definitions/java/register'
import type { LanguageSupport } from '..'

export default {
  extension: 'java',
  keywords:
    'abstract boolean break byte case catch char class const continue default do double else enum extends false final finally float for if implements import instanceof int interface long native new null package private protected public record return short static super switch this throw throws true try var void while String Integer System ArrayList List Map HashMap Math println',
  members: {
    'System.': 'arraycopy currentTimeMillis err exit getProperty in nanoTime out',
    'System.out.': 'print printf println format flush',
    'Math.': 'abs ceil floor max min pow random round sqrt',
  },
  snippets: {
    main: 'public static void main(String[] args) {\n\t$0\n}',
    sout: 'System.out.println($1);',
    class: 'public class ${1:Main} {\n\t$0\n}',
  },
  loadRunner: async () => (await import('../../runtime/sandrun')).sandbox('java'),
} satisfies LanguageSupport
