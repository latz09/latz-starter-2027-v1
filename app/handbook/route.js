import { readFile } from 'node:fs/promises';
import path from 'node:path';

// Serves HANDBOOK.html at /handbook in development only (404 in production),
// the same way app/start-here/route.js serves START-HERE.html.
export const dynamic = 'force-dynamic';

export async function GET() {
	if (process.env.NODE_ENV === 'production') {
		return new Response('Not found', { status: 404 });
	}

	try {
		const html = await readFile(
			path.join(process.cwd(), 'HANDBOOK.html'),
			'utf8'
		);
		return new Response(html, {
			headers: {
				'Content-Type': 'text/html; charset=utf-8',
				'X-Robots-Tag': 'noindex',
			},
		});
	} catch {
		return new Response('HANDBOOK.html not found', { status: 404 });
	}
}
