import type { RequestHandler } from '@sveltejs/kit';
import { parsePublicUrl, safeGet, SafeFetchError } from '#lib/server/net-safety.ts';
import { errorResponse } from '#lib/server/respond.ts';

const MAX_IMAGE_BYTES = 12 * 1024 * 1024;

/** Identifies raster image formats from magic bytes. SVG and anything else is rejected. */
function sniffImageType(b: Buffer): string | null {
	if (b.length < 12) return null;
	if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
	if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
	if (b.toString('latin1', 0, 4) === 'GIF8') return 'image/gif';
	if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
	if (b.toString('latin1', 4, 8) === 'ftyp' && /^avi[fs]$/.test(b.toString('latin1', 8, 12))) return 'image/avif';
	if (b[0] === 0x42 && b[1] === 0x4d) return 'image/bmp';
	return null;
}

/**
 * Same-origin image proxy. Serving the OG image from our own origin keeps the
 * export canvas untainted, so the finished cover can be saved as a PNG.
 */
export const GET: RequestHandler = async ({ url }) => {
	const raw = url.searchParams.get('url')?.trim();
	if (!raw) return errorResponse(new SafeFetchError('invalid_url', 'Missing image URL.'));

	try {
		const target = parsePublicUrl(raw);
		const image = await safeGet(target.href, {
			accept: 'image/avif,image/webp,image/png,image/jpeg,image/gif,*/*;q=0.5',
			maxBytes: MAX_IMAGE_BYTES,
			timeoutMs: 10000,
			overflow: 'error'
		});

		if (image.status >= 400) {
			throw new SafeFetchError('bad_status', `The image host responded with HTTP ${image.status}.`);
		}
		const type = sniffImageType(image.body);
		if (!type) throw new SafeFetchError('unsupported_type', 'That file isn’t a supported image.');

		return new Response(new Uint8Array(image.body), {
			headers: {
				'content-type': type,
				'cache-control': 'public, max-age=3600',
				'x-content-type-options': 'nosniff',
				'content-security-policy': "default-src 'none'; sandbox"
			}
		});
	} catch (err) {
		return errorResponse(err);
	}
};
