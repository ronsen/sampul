import { json, type RequestHandler } from '@sveltejs/kit';
import { normalizeUserUrl, safeGet, SafeFetchError } from '#lib/server/net-safety.ts';
import { buildMetadata, decodeHtml, parseOpenGraph } from '#lib/server/open-graph.ts';
import { errorResponse } from '#lib/server/respond.ts';

const MAX_HTML_BYTES = 2 * 1024 * 1024;

export const GET: RequestHandler = async ({ url }) => {
	const raw = url.searchParams.get('url')?.trim();
	if (!raw) return errorResponse(new SafeFetchError('invalid_url', 'Enter a page URL to continue.'));
	if (raw.length > 2048) return errorResponse(new SafeFetchError('invalid_url', 'That URL is too long.'));

	try {
		const page = await safeGet(normalizeUserUrl(raw), {
			accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
			maxBytes: MAX_HTML_BYTES,
			timeoutMs: 8000,
			overflow: 'truncate' // meta tags live in <head>, so a truncated document is fine
		});

		if (page.status >= 400) {
			throw new SafeFetchError('bad_status', `The website responded with an error (HTTP ${page.status}).`);
		}
		if (page.contentType && !/html|xml/i.test(page.contentType)) {
			throw new SafeFetchError('unsupported_type', 'That link doesn’t point to a web page.');
		}

		const parsed = parseOpenGraph(decodeHtml(page.body, page.contentType));
		return json(buildMetadata(parsed, page.url), { headers: { 'cache-control': 'no-store' } });
	} catch (err) {
		return errorResponse(err);
	}
};
