import { renderToStaticMarkup } from 'react-dom/server'
import type { Plugin } from 'vite'
import { languageIds, languages, type LanguageId } from '../src/languages/metadata.ts'
import { languagePath, pageInfo, pageLanguage, previewImage, siteUrl } from '../src/site.ts'

function renderPage(template: string, base: string, id?: LanguageId) {
  const { title, heading, description, url, schema } = pageInfo(id)
  const head = renderToStaticMarkup(
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={url} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={url} />
      <meta property="og:image" content={siteUrl + previewImage} />
      <meta property="og:image:alt" content="Python code and a cycling distance chart in the PlayCode terminal" />
      <meta name="twitter:card" content="summary_large_image" />
      <link rel="sitemap" type="application/xml" href={siteUrl + 'sitemap.xml'} />
      <script type="application/ld+json">{schema}</script>
    </>,
  )
  const content = renderToStaticMarkup(
    <main className="overview">
      <a href={base}>PlayCode</a>
      <h1>{heading}</h1>
      <p>{description}</p>
      {id && (
        <pre>
          <code>{languages[id].example}</code>
        </pre>
      )}
      <nav aria-label="Languages">
        {languageIds.map((key) => (
          <a key={key} href={base + languagePath(key)} aria-current={id === key ? 'page' : undefined}>
            {languages[key].name}
          </a>
        ))}
      </nav>
      <noscript>Enable JavaScript to edit and run code.</noscript>
    </main>,
  )
  return template.replace('<!-- page-head -->', () => head).replace('<!-- page-content -->', () => content)
}

function renderSitemap() {
  const urls = [undefined, ...languageIds].map((id) => `  <url><loc>${pageInfo(id).url}</loc></url>`)
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`
}

export function staticPages(): Plugin {
  let base: string
  return {
    name: 'playcode-pages',
    enforce: 'post',
    configResolved(config) {
      base = config.base
    },
    configureServer(server) {
      server.middlewares.use(base + 'sitemap.xml', (_, res) => {
        res.setHeader('Content-Type', 'application/xml; charset=utf-8')
        res.end(renderSitemap())
      })
    },
    transformIndexHtml(html, { server, originalUrl, path }) {
      if (server) return renderPage(html, base, pageLanguage((originalUrl ?? path).split('?')[0], base))
    },
    generateBundle(_, bundle) {
      // Reuse Vite's final entry so each directory loads the same hashed JS and CSS.
      const entry = bundle['index.html']
      if (entry?.type !== 'asset') return
      const template = entry.source.toString()
      entry.source = renderPage(template, base)
      for (const id of languageIds) {
        this.emitFile({
          type: 'asset',
          fileName: languagePath(id) + 'index.html',
          source: renderPage(template, base, id),
        })
      }
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: renderSitemap() })
    },
  }
}
