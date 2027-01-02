import { bindings, type CloudflareConfig } from 'cf/config'

export default {
	worker: {
		name: 'wiki-redirect',
		entrypoint: './app/server.ts',
		compatibilityDate: '2025-03-16',
		workersDev: true,
		previewUrls: false,
		env: {
			INGRESS_LIMIT: bindings.rateLimit({ namespace: '73421001', simple: { limit: 120, period: 60 } }),
			EDIT_LIMIT: bindings.rateLimit({ namespace: '73421002', simple: { limit: 20, period: 60 } }),
		},
		observability: { enabled: true },
	},
} satisfies CloudflareConfig
