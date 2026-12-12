import type { CloudflareConfig } from 'cf/config'

export default {
	worker: {
		name: 'wiki-redirect',
		entrypoint: './app/server.ts',
		compatibilityDate: '2025-03-16',
		workersDev: true,
		observability: { enabled: true },
	},
} satisfies CloudflareConfig
