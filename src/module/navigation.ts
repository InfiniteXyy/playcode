import type { LanguageId } from '../languages'
import { languagePath, pageInfo, pageLanguage } from '../site'
import { useRunner } from './runner'

const base = import.meta.env.BASE_URL
export const languageHref = (id: LanguageId) => base + languagePath(id)

function syncPage() {
  const id = pageLanguage(location.pathname, base)
  const language = id ?? history.state?.language
  const runner = useRunner.getState()
  if (language && language !== runner.language) runner.setLanguage(language)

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
  window.addEventListener('popstate', syncPage)
}

export function selectLanguage(id: LanguageId) {
  if (location.pathname === languageHref(id)) return
  history.pushState({ language: id }, '', languageHref(id))
  syncPage()
}
