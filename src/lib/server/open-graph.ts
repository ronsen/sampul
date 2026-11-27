import type { OgField, OgMetadata } from '#lib/types.ts';

interface RawOg {
	title: string | null;
	image: string | null;
	siteName: string | null;
	description: string | null;
	url: string | null;
}

export interface ParsedPage {
	og: RawOg;
	htmlTitle: string | null;
}

const MAX_TAG_LENGTH = 8192;
/** Total characters we're willing to scan inside tags, so crafted markup can't burn CPU. */
const SCAN_BUDGET = 6_000_000;

const NAMED_ENTITIES: Record<string, string> = {
	amp: '&',
	lt: '<',
	gt: '>',
	quot: '"',
	apos: "'",
	nbsp: ' ',
	ndash: '–',
	mdash: '—',
	hellip: '…',
	lsquo: '‘',
	rsquo: '’',
	ldquo: '“',
	rdquo: '”',
	laquo: '«',
	raquo: '»',
	copy: '©',
	reg: '®',
	trade: '™',
	middot: '·',
	bull: '•'
};

function decodeEntities(value: string): string {
	return value.replace(
		/&(?:#(\d{1,7})|#[xX]([0-9a-fA-F]{1,6})|([a-zA-Z][a-zA-Z0-9]{1,8}));/g,
		(match, dec: string | undefined, hex: string | undefined, name: string | undefined) => {
			if (name) return NAMED_ENTITIES[name] ?? NAMED_ENTITIES[name.toLowerCase()] ?? match;
			const code = dec ? parseInt(dec, 10) : parseInt(hex ?? '', 16);
			const valid = code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff);
			return valid ? String.fromCodePoint(code) : match;
		}
	);
}

/** Decodes entities, strips control characters, collapses whitespace and caps length. Returns plain text. */
function clean(value: string | null | undefined, maxLength: number): string | null {
	if (!value) return null;
	const text = decodeEntities(value)
		// eslint-disable-next-line no-control-regex
		.replace(/[\u0000-\u001f\u007f]+/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
	if (!text) return null;
	return text.length > maxLength ? `${text.slice(0, maxLength - 1).trimEnd()}…` : text;
}

function findTagEnd(html: string, from: number, state: { budget: number }): number {
	const limit = Math.min(html.length, from + MAX_TAG_LENGTH);
	let quote: string | null = null;
	for (let i = from; i < limit; i++) {
		state.budget--;
		const ch = html[i];
		if (quote) {
			if (ch === quote) quote = null;
		} else if (ch === '"' || ch === "'") {
			quote = ch;
		} else if (ch === '>') {
			return i;
		}
	}
	return -1;
}

/** Case-insensitive search for `</name` starting at `from`. Linear time, no regex backtracking. */
function indexOfClosingTag(html: string, name: string, from: number): number {
	let pos = html.indexOf('</', from);
	while (pos !== -1) {
		if (html.slice(pos + 2, pos + 2 + name.length).toLowerCase() === name) return pos;
		pos = html.indexOf('</', pos + 2);
	}
	return -1;
}

const ATTR_RE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

function parseAttributes(rawTag: string): Record<string, string> {
	const attrs: Record<string, string> = {};
	const inner = rawTag.replace(/^<meta/i, '').replace(/\/?>$/, '');
	for (const match of inner.matchAll(ATTR_RE)) {
		const name = match[1].toLowerCase();
		if (name in attrs) continue;
		attrs[name] = match[2] ?? match[3] ?? match[4] ?? '';
	}
	return attrs;
}

/**
 * Single-pass scan of the document head. The HTML is never rendered or executed:
 * we only read <meta> and <title> tags, skip comments/script/style, and stop at
 * </head> or <body>. Values are treated as plain text everywhere they're used.
 */
export function parseOpenGraph(html: string): ParsedPage {
	const found: Partial<Record<string, string>> = {};
	let htmlTitle: string | null = null;
	let i = 0;
	const state = { budget: SCAN_BUDGET };

	while (i < html.length && state.budget > 0) {
		const lt = html.indexOf('<', i);
		if (lt === -1) break;

		if (html.startsWith('<!--', lt)) {
			const end = html.indexOf('-->', lt + 4);
			if (end === -1) break;
			i = end + 3;
			continue;
		}

		const nameMatch = /^<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)/.exec(html.slice(lt, lt + 64));
		if (!nameMatch) {
			i = lt + 1;
			continue;
		}
		const closing = nameMatch[1] === '/';
		const name = nameMatch[2].toLowerCase();
		const end = findTagEnd(html, lt + nameMatch[0].length, state);
		if (end === -1) {
			i = lt + nameMatch[0].length;
			continue;
		}
		const raw = html.slice(lt, end + 1);
		i = end + 1;

		if (closing) {
			if (name === 'head') break;
			continue;
		}
		if (name === 'body') break;

		if (name === 'script' || name === 'style') {
			const close = indexOfClosingTag(html, name, i);
			if (close === -1) break;
			i = close;
		} else if (name === 'title') {
			const close = indexOfClosingTag(html, 'title', i);
			if (close === -1) break; // unterminated: the rest of the document is title text
			if (htmlTitle === null) htmlTitle = clean(html.slice(i, close), 300);
			i = close;
		} else if (name === 'meta') {
			const attrs = parseAttributes(raw);
			const key = (attrs.property ?? attrs.name ?? '').toLowerCase().trim();
			if (key.startsWith('og:') && attrs.content !== undefined && found[key] === undefined) {
				found[key] = attrs.content;
			}
		}
	}

	return {
		og: {
			title: clean(found['og:title'], 300),
			image:
				clean(found['og:image'], 2048) ??
				clean(found['og:image:secure_url'], 2048) ??
				clean(found['og:image:url'], 2048),
			siteName: clean(found['og:site_name'], 120),
			description: clean(found['og:description'], 600),
			url: clean(found['og:url'], 2048)
		},
		htmlTitle
	};
}

function resolveHttpUrl(value: string | null, base: URL): string | null {
	if (!value) return null;
	try {
		const resolved = new URL(value, base);
		return resolved.protocol === 'http:' || resolved.protocol === 'https:' ? resolved.href : null;
	} catch {
		return null;
	}
}

/** Applies the fallbacks: site name → hostname, title → <title> → hostname, relative image/url → absolute. */
export function buildMetadata(parsed: ParsedPage, finalUrl: URL): OgMetadata {
	const { og, htmlTitle } = parsed;
	const image = resolveHttpUrl(og.image, finalUrl);
	const ogUrl = resolveHttpUrl(og.url, finalUrl);

	const missing: OgField[] = [];
	if (!og.title) missing.push('title');
	if (!image) missing.push('image');
	if (!og.siteName) missing.push('siteName');
	if (!og.description) missing.push('description');
	if (!ogUrl) missing.push('url');

	return {
		finalUrl: finalUrl.href,
		title: og.title ?? htmlTitle ?? finalUrl.hostname,
		siteName: og.siteName ?? finalUrl.hostname,
		description: og.description,
		url: ogUrl ?? finalUrl.href,
		image,
		missing
	};
}

/** Decodes the response body using the declared charset, falling back to UTF-8. */
export function decodeHtml(body: Buffer, contentType: string): string {
	let label = /charset\s*=\s*["']?([\w-]+)/i.exec(contentType)?.[1];
	if (!label) {
		const head = body.subarray(0, 2048).toString('latin1');
		label = /<meta[^>]+charset\s*=\s*["']?([\w-]+)/i.exec(head)?.[1];
	}
	try {
		return new TextDecoder(label ?? 'utf-8').decode(body);
	} catch {
		return new TextDecoder('utf-8').decode(body);
	}
}
