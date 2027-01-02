import { Hono } from 'hono'
import { getPageAddUrl, getPageHistoryUrl, getPageUrl } from 'seesaawiki-url'
import { getCurrentJotoSeasonName, getCurrentSeasonCount } from './utils/dojo-season'
import { SEESAA_WIKI_BASE_URL } from './utils/seesaawiki-base-url'
import { getPageEditUrl } from './utils/seesaawiki-edit-url'

type Limiter = { limit: (options: { key: string }) => Promise<{ success: boolean }> }
type Env = { Bindings: { INGRESS_LIMIT: Limiter; EDIT_LIMIT: Limiter } }

const app = new Hono<Env>()

app.use('*', async (c, next) => {
	const key = c.req.header('CF-Connecting-IP') ?? 'unknown'
	if (!(await c.env.INGRESS_LIMIT.limit({ key })).success) {
		return c.text('Too Many Requests', 429, { 'Retry-After': '60' })
	}
	await next()
})

app.get('/page/:name', (c) => {
	const name = c.req.param('name')
	return c.redirect(getPageUrl(SEESAA_WIKI_BASE_URL, name))
})

app.get('/history/:name', (c) => {
	const name = c.req.param('name')
	return c.redirect(getPageHistoryUrl(SEESAA_WIKI_BASE_URL, name))
})

app.get('/hist/:name', (c) => {
	const name = c.req.param('name')
	return c.redirect(getPageHistoryUrl(SEESAA_WIKI_BASE_URL, name))
})

app.get('/add/:name', (c) => {
	const name = c.req.param('name')
	return c.redirect(getPageAddUrl(SEESAA_WIKI_BASE_URL, name))
})

app.get('/edit/:name', async (c) => {
	const key = c.req.header('CF-Connecting-IP') ?? 'unknown'
	if (!(await c.env.EDIT_LIMIT.limit({ key })).success) {
		return c.text('Too Many Requests', 429, { 'Retry-After': '60' })
	}

	const cache = (caches as CacheStorage & { default: Cache }).default
	const cacheKey = new URL(c.req.url)
	cacheKey.search = ''
	const cached = await cache.match(cacheKey.toString())
		.then(response => response?.text())
		.catch(() => undefined)
	if (cached) return c.redirect(cached)

	const url = await getPageEditUrl(SEESAA_WIKI_BASE_URL, c.req.param('name'))
	if (!url) {
		return c.notFound()
	}

	c.executionCtx.waitUntil(
		cache.put(cacheKey.toString(), new Response(url, {
			headers: { 'Cache-Control': 'public, max-age=3600' },
		})).catch(error => console.warn('Edit URL cache write failed', error)),
	)
	return c.redirect(url)
})

app.get('/dojo', (c) => {
	const currentCount = getCurrentSeasonCount()
	const dojoUrl = getPageUrl(SEESAA_WIKI_BASE_URL, `シーサーバル道場（β2-${currentCount}）`)

	return c.redirect(dojoUrl)
})

app.get('/joto', (c) => {
	const name = getCurrentJotoSeasonName()
	return c.redirect(getPageUrl(SEESAA_WIKI_BASE_URL, name))
})

app.notFound((c) => c.redirect('/'))

export default app
