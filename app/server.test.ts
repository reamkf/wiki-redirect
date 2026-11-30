import { afterEach, describe, expect, test, vi } from 'vitest'
import { getPageAddUrl, getPageHistoryUrl, getPageUrl } from 'seesaawiki-url'
import app from './server'
import { SEESAA_WIKI_BASE_URL } from './utils/seesaawiki-base-url'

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

		const response = await app.request('/joto')

		expect(response.status).toBe(302)
		expect(response.headers.get('location')).toBe(getPageUrl(SEESAA_WIKI_BASE_URL, name))
	})

	test.each([
		['/page/けものフレンズ', getPageUrl(SEESAA_WIKI_BASE_URL, 'けものフレンズ')],
		['/history/けものフレンズ', getPageHistoryUrl(SEESAA_WIKI_BASE_URL, 'けものフレンズ')],
		['/hist/けものフレンズ', getPageHistoryUrl(SEESAA_WIKI_BASE_URL, 'けものフレンズ')],
		['/add/けものフレンズ', getPageAddUrl(SEESAA_WIKI_BASE_URL, 'けものフレンズ')],
	] as const)('%s redirects to the wiki URL', async (path, expectedLocation) => {
		const response = await app.request(path)

		expect(response.status).toBe(302)
		expect(response.headers.get('location')).toBe(expectedLocation)
	})

	test('unknown paths redirect to the static home page', async () => {
		const response = await app.request('/unknown')

		expect(response.status).toBe(302)
		expect(response.headers.get('location')).toBe('/')
	})
})
