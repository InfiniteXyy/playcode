import { create } from 'zustand'
import type { LanguageId } from '../languages'
import { languagePath, pageInfo, pageLanguage } from '../site'
import { useRunner } from './runner'
import { newRoomUrl, parseShare, type SharedPage } from './share-links'

const base = import.meta.env.BASE_URL
export const languageHref = (id: LanguageId) => base + languagePath(id)

// Incoming links have their own editor. Neither the seed nor received edits belong in runner-store.
export const useSharedPage = create<SharedPage | null>(() => null)

function syncPage(seed?: string) {
  const id = pageLanguage(location.pathname, base)
  const language = id ?? history.state?.language
  // Another tab may have changed a draft while this tab was sharing. Zustand's
  // localStorage adapter restores it synchronously before we resume autosave.
  if (useSharedPage.getState()) void useRunner.persist?.rehydrate()
  const runner = useRunner.getState()
  const share = parseShare(id ?? runner.language, location.hash)
  if (share?.kind === 'room' && seed !== undefined) share.seed = seed
  if (!share && language && language !== runner.language) runner.setLanguage(language)
  useSharedPage.setState(share, true)
  updatePageInfo(id)
}

export function updatePageInfo(id?: LanguageId) {
  const { title, description, url, schema } = pageInfo(id)
  document.title = title
  document.querySelector<HTMLLinkElement>('link[rel="canonical"]')!.href = url
  document.querySelector<HTMLMetaElement>('meta[name="description"]')!.content = description
  document.querySelector<HTMLMetaElement>('meta[property="og:title"]')!.content = title
  document.querySelector<HTMLMetaElement>('meta[property="og:description"]')!.content = description
  document.querySelector<HTMLMetaElement>('meta[property="og:url"]')!.content = url
  document.querySelector('script[type="application/ld+json"]')!.textContent = schema
}

export function initNavigation() {
  // Back to the home entry should restore the language it showed before the first switch.
  history.replaceState({ ...history.state, language: useRunner.getState().language }, '')
  syncPage()
  window.addEventListener('popstate', () => syncPage())
}

export function createRoom(language: LanguageId, code: string) {
  history.pushState({ language }, '', newRoomUrl(language))
  syncPage(code)
}

export function closeShare(language: LanguageId, saveCode?: string) {
  history.replaceState({ language }, '', languageHref(language))
  syncPage()
  if (saveCode !== undefined) useRunner.getState().setCode(language, saveCode)
}

export function selectLanguage(id: LanguageId) {
  if (location.pathname === languageHref(id)) return
  history.pushState({ language: id }, '', languageHref(id))
  syncPage()
}
