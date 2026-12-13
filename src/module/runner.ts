import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { getLanguage, type LanguageId } from '../languages'

interface Drafts {
  language: LanguageId
  codeMap: Partial<Record<LanguageId, string>>
}

interface Store extends Drafts {
  setLanguage: (language: LanguageId) => void
  setCode: (language: LanguageId, code: string) => void
}

export const useRunner = create<Store>()(
  persist(
    (set) => ({
      language: 'cpp',
      codeMap: {},
      setLanguage: (language) => set({ language }),
      setCode: (language, code) => set(({ codeMap }) => ({ codeMap: { ...codeMap, [language]: code } })),
    }),
    {
      name: 'runner-store',
      version: 2,
      partialize: ({ language, codeMap }) => ({ language, codeMap }),
      merge(saved, state) {
        const drafts = saved as Partial<Drafts> | undefined
        // Read v2 drafts without reviving workerMap or stale actions.
        const codeMap = Object.fromEntries(
          Object.entries(drafts?.codeMap ?? {}).filter(([, value]) => typeof value === 'string'),
        )
        return { ...state, language: getLanguage(drafts?.language ?? '').id, codeMap }
      },
    },
  ),
)
