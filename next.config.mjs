// next.config.mjs

import { readFileSync } from 'node:fs';
import { redirects } from './data/config/redirects.mjs';

// Client Insights (decision 0018): the site's own hostnames, so a referrer
// from one of them never counts as a new source. Read at build time from
// NEXT_PUBLIC_SITE_URL and Vercel's system variables; never secret.
const hostOf = (value) => {
	if (!value) return null;
	try {
		return new URL(/^https?:\/\//.test(value) ? value : `https://${value}`).hostname
			.toLowerCase()
			.replace(/^www\./, '');
	} catch {
		return null;
	}
};
const ownHosts = [
	process.env.NEXT_PUBLIC_SITE_URL,
	process.env.VERCEL_URL,
	process.env.VERCEL_BRANCH_URL,
	process.env.VERCEL_PROJECT_PRODUCTION_URL,
]
	.map(hostOf)
	.filter(Boolean);
// This project's *.vercel.app names start with the project name (usually the
// package name new-client sets): <project>.vercel.app, <project>-<hash>-<team>.vercel.app.
let packageName = '';
try {
	packageName = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).name || '';
} catch {
	// no package name: the env hostnames still apply
}
const vercelPrefixes = [
	packageName,
	...ownHosts.filter((h) => h.endsWith('.vercel.app')).map((h) => h.split('.')[0]),
].filter(Boolean);

// SVG handling (Turbopack, the Next 16 default bundler):
//   import Icon from './icon.svg'       → React component (SVGR)
//   import iconUrl from './icon.svg?url' → static asset, use iconUrl.src
// The ?url form is for <img src>, CSS backgrounds, or next/image.
const svgrLoader = {
	loader: '@svgr/webpack',
	options: {
		svgoConfig: {
			plugins: [
				{
					name: 'preset-default',
					params: { overrides: { removeViewBox: false } },
				},
				'removeDimensions',
			],
		},
	},
};

/** @type {import('next').NextConfig} */
const nextConfig = {
	reactStrictMode: true,
	env: {
		NEXT_PUBLIC_INSIGHTS_OWN_HOSTS: [...new Set(ownHosts)].join(','),
		NEXT_PUBLIC_INSIGHTS_VERCEL_PREFIXES: [...new Set(vercelPrefixes)].join(','),
	},
	images: {
		remotePatterns: [
			{
				protocol: 'https',
				hostname: 'cdn.sanity.io',
				pathname: '/**',
			},
		],
	},
	async redirects() {
		return redirects;
	},
	turbopack: {
		rules: {
			'*.svg': {
				condition: { not: { query: /[?&]url(?=&|$)/ } },
				loaders: [svgrLoader],
				as: '*.js',
			},
		},
	},
};

export default nextConfig;
