import { languageIds, languages, type LanguageId } from './languages/metadata.ts'

export const siteUrl = 'https://infinitexyy.github.io/playcode/'
export const previewImage = 'docs/images/workspace.png'

export function pageLanguage(pathname: string, base: string) {
  const path = pathname.replace(/\/(?:index\.html)?$/, '')
  return languageIds.find((id) => path === base + id)
}

export function languagePath(id: LanguageId) {
  return `${id}/`
}

export function pageInfo(id?: LanguageId) {
  const language = id && languages[id]
  const heading = language ? `Online ${language.name} Editor` : 'Online Code Editor'
  const description =
    language?.description ??
    `Write and run code in ${languageIds.length} languages including Python, C++, Java and JavaScript. PlayCode runs in your browser and saves drafts locally.`
  const url = id ? siteUrl + languagePath(id) : siteUrl
  return {
    heading,
    title: `${heading} – PlayCode`,
    description,
    url,
    schema: JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'PlayCode',
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Any',
      screenshot: siteUrl + previewImage,
      url,
      description,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    }),
  }
}
