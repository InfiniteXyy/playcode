import { expect, test } from '@playwright/test'
import { languageIds, languages } from '../src/languages/metadata'
import { siteUrl } from '../src/site'

test.describe('static pages', () => {
  test.use({ javaScriptEnabled: false })

  test('the sitemap, links and HTML cover every editor without JavaScript', async ({ page, request, baseURL }) => {
    const sitemap = await request.get('sitemap.xml')
    expect(sitemap.ok()).toBe(true)
    const urls = await page.evaluate(
      (xml) => {
        const doc = new DOMParser().parseFromString(xml, 'application/xml')
        return [...doc.querySelectorAll('urlset > url > loc')].map((loc) => loc.textContent)
      },
      await sitemap.text(),
    )
    expect(urls).toEqual([siteUrl, ...languageIds.map((id) => siteUrl + id + '/')])

    await page.goto('./')
    await expect(page.locator('h1')).toHaveText('Online Code Editor')
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', siteUrl)
    const preview = await page.locator('meta[property="og:image"]').getAttribute('content')
    expect(preview).toMatch(/^https:\/\//)
    const image = await request.get(preview!.slice(siteUrl.length))
    expect(image.headers()['content-type']).toContain('image/png')
    const links = page.getByRole('navigation').getByRole('link')
    await expect(links).toHaveText(languageIds.map((id) => languages[id].name))
    expect(await links.evaluateAll((nodes: HTMLAnchorElement[]) => nodes.map((link) => link.href))).toEqual(
      languageIds.map((id) => new URL(id + '/', baseURL).href),
    )

    for (const id of languageIds) {
      const { name, description, example } = languages[id]
      const url = siteUrl + id + '/'
      const response = await page.goto(`./${id}/`)
      expect(response?.status()).toBe(200)
      await expect(page).toHaveTitle(`Online ${name} Editor – PlayCode`)
      await expect(page.locator('h1')).toContainText(name)
      await expect(page.locator('meta[name=description]')).toHaveAttribute('content', description)
      await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', url)
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', url)
      const schema = await page.locator('script[type="application/ld+json"]').textContent()
      expect(JSON.parse(schema!)).toMatchObject({ '@type': 'WebApplication', url, description })
      expect(await page.locator('pre code').textContent()).toBe(example)
    }
  })
})

test('language URLs, history and metadata stay in sync with the local drafts', async ({ page, baseURL }) => {
  await page.goto('./')
  await expect(page.locator('.choice')).toHaveText('C++')
  await page.locator('.choice').click()
  const python = page.getByRole('option', { name: 'Python', exact: true })
  await expect(python).toHaveAttribute('href', new URL('python/', baseURL).pathname)
  await python.click()
  await expect(page).toHaveURL('./python/')
  await expect(page).toHaveTitle('Online Python Editor – PlayCode')
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', siteUrl + 'python/')
  await page.goBack()
  await expect(page.locator('.choice')).toHaveText('C++')
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', siteUrl)
  await page.goForward()
  await expect(page.locator('.choice')).toHaveText('Python')
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', siteUrl + 'python/')
  await page.locator('.source .view-line').first().click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText('print(9876)')
  await page.goto('./javascript/')
  await expect(page.locator('.choice')).toHaveText('JavaScript')
  await page.goto('./python/')
  await expect(page.locator('.source')).toContainText('print(9876)')
  await page.reload()
  await expect(page.locator('.source')).toContainText('print(9876)')
  await expect(page.locator('head')).not.toContainText('9876')
})
