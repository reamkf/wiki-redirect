import { afterEach, describe, expect, test, vi } from 'vitest'
import { getPageAddUrl, getPageHistoryUrl, getPageUrl } from 'seesaawiki-url'
import app from './server'
import { SEESAA_WIKI_BASE_URL } from './utils/seesaawiki-base-url'
import { getPageEditUrl } from './utils/seesaawiki-edit-url'

vi.mock('./utils/seesaawiki-edit-url', () => ({ getPageEditUrl: vi.fn() }))

const allow = { limit: async () => ({ success: true }) }
const env = { INGRESS_LIMIT: allow, EDIT_LIMIT: allow }
const ctx = { waitUntil: vi.fn(), passThroughOnException: vi.fn(), props: {} }

describe('redirect routes', () => {
	afterEach(() => vi.useRealTimers())

	test.each([
		['2026-10-01T00:00:00+09:00', 'じょーとー獅子道場（2026年10月～11月）'],
		['2026-11-30T23:59:59+09:00', 'じょーとー獅子道場（2026年10月～11月）'],
		['2026-12-01T00:00:00+09:00', 'じょーとー獅子道場（2026年12月～2027年1月）'],
		['2027-01-31T23:59:59+09:00', 'じょーとー獅子道場（2026年12月～2027年1月）'],
		['2027-02-01T00:00:00+09:00', 'じょーとー獅子道場（2027年2月～3月）'],
	])('/joto redirects to the season page at %s', async (time, name) => {
		vi.useFakeTimers()
		vi.setSystemTime(new Date(time))

		const response = await app.request('/joto', undefined, env)

		expect(response.status).toBe(302)
		expect(response.headers.get('location')).toBe(getPageUrl(SEESAA_WIKI_BASE_URL, name))
	})

	test.each([
		['/page/けものフレンズ', getPageUrl(SEESAA_WIKI_BASE_URL, 'けものフレンズ')],
		['/history/けものフレンズ', getPageHistoryUrl(SEESAA_WIKI_BASE_URL, 'けものフレンズ')],
		['/hist/けものフレンズ', getPageHistoryUrl(SEESAA_WIKI_BASE_URL, 'けものフレンズ')],
		['/add/けものフレンズ', getPageAddUrl(SEESAA_WIKI_BASE_URL, 'けものフレンズ')],
	] as const)('%s redirects to the wiki URL', async (path, expectedLocation) => {
		const response = await app.request(path, undefined, env)

		expect(response.status).toBe(302)
		expect(response.headers.get('location')).toBe(expectedLocation)
	})

	test('rejects ingress and edit requests before fetching', async () => {
		const deny = { limit: async () => ({ success: false }) }
		expect((await app.request('/joto', undefined, { ...env, INGRESS_LIMIT: deny })).status).toBe(429)
		expect((await app.request('/edit/test', undefined, { ...env, EDIT_LIMIT: deny })).status).toBe(429)
		expect(getPageEditUrl).not.toHaveBeenCalled()
	})

	test('caches successful edit lookups but not missing pages', async () => {
		const entries = new Map<string, Response>()
		vi.stubGlobal('caches', { default: {
			match: async (key: string) => entries.get(key)?.clone(),
			put: async (key: string, response: Response) => { entries.set(key, response.clone()) },
		} })
		try {
			vi.mocked(getPageEditUrl).mockReset()
				.mockResolvedValueOnce('https://seesaawiki.jp/example/e/edit?id=1')
				.mockResolvedValue(null)
			expect((await app.request('/edit/test?a=1', undefined, env, ctx)).status).toBe(302)
			await ctx.waitUntil.mock.lastCall?.[0]
			expect((await app.request('/edit/test?a=2', undefined, env, ctx)).status).toBe(302)
			expect(getPageEditUrl).toHaveBeenCalledTimes(1)
			await app.request('/edit/missing', undefined, env)
			await app.request('/edit/missing', undefined, env)
			expect(getPageEditUrl).toHaveBeenCalledTimes(3)
		} finally {
			vi.unstubAllGlobals()
		}
	})

	test('redirects even when the cache is unavailable', async () => {
		const url = 'https://seesaawiki.jp/example/e/edit?id=2'
		const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})
		const unavailable = async () => { throw new Error('cache unavailable') }
		vi.stubGlobal('caches', { default: { match: unavailable, put: unavailable } })
		try {
			vi.mocked(getPageEditUrl).mockResolvedValueOnce(url)
			ctx.waitUntil.mockClear()
			const response = await app.request('/edit/example', undefined, env, ctx)
			expect(response.status).toBe(302)
			expect(response.headers.get('location')).toBe(url)
			await expect(ctx.waitUntil.mock.lastCall?.[0]).resolves.toBeUndefined()
		} finally {
			warning.mockRestore()
			vi.unstubAllGlobals()
		}
	})

	test('unknown paths redirect to the static home page', async () => {
		const response = await app.request('/unknown', undefined, env)

		expect(response.status).toBe(302)
		expect(response.headers.get('location')).toBe('/')
	})
})
