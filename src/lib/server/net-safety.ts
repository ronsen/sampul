import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { pipeline, type Readable } from 'node:stream';
import zlib from 'node:zlib';

export type SafeFetchErrorCode =
	| 'invalid_url'
	| 'blocked'
	| 'timeout'
	| 'unreachable'
	| 'bad_status'
	| 'unsupported_type'
	| 'too_large'
	| 'too_many_redirects';

export class SafeFetchError extends Error {
	readonly code: SafeFetchErrorCode;

	constructor(code: SafeFetchErrorCode, message: string) {
		super(message);
		this.name = 'SafeFetchError';
		this.code = code;
	}
}

const BLOCKED_MESSAGE = 'That address points to a private or internal network, which isn’t allowed.';
const ALLOWED_PORTS = new Set([80, 443, 8080, 8443]);
const MAX_REDIRECTS = 5;
const USER_AGENT = 'Mozilla/5.0 (compatible; SampulBot/1.0; +https://sampul.vercel.app)';

const BLOCKED_SUFFIXES = [
	'.localhost',
	'.local',
	'.internal',
	'.localdomain',
	'.lan',
	'.home',
	'.corp',
	'.intranet',
	'.private',
	'.home.arpa'
];

// Non-public address space. Anything matching is never contacted.
// v4 and v6 live in separate lists: Node matches IPv4 addresses against IPv6
// rules via their mapped form, so mixing them would also block public IPv4.
const blockedV4 = new net.BlockList();
const blockedV6 = new net.BlockList();
const V4_RANGES: [string, number][] = [
	['0.0.0.0', 8],
	['10.0.0.0', 8],
	['100.64.0.0', 10],
	['127.0.0.0', 8],
	['169.254.0.0', 16],
	['172.16.0.0', 12],
	['192.0.0.0', 24],
	['192.0.2.0', 24],
	['192.88.99.0', 24],
	['192.168.0.0', 16],
	['198.18.0.0', 15],
	['198.51.100.0', 24],
	['203.0.113.0', 24],
	['224.0.0.0', 4],
	['240.0.0.0', 4]
];
const V6_RANGES: [string, number][] = [
	['::', 96], // unspecified, loopback, IPv4-compatible
	['64:ff9b::', 96], // NAT64
	['100::', 64], // discard-only
	['2001::', 32], // Teredo
	['2001:db8::', 32], // documentation
	['2002::', 16], // 6to4
	['fc00::', 7], // unique local
	['fe80::', 10], // link-local
	['ff00::', 8] // multicast
];
for (const [address, prefix] of V4_RANGES) blockedV4.addSubnet(address, prefix, 'ipv4');
for (const [address, prefix] of V6_RANGES) blockedV6.addSubnet(address, prefix, 'ipv6');

/** Returns the IPv4 address embedded in an IPv4-mapped IPv6 address (::ffff:a.b.c.d), if any. */
function mappedIpv4(address: string): string | null {
	try {
		const host = new URL(`http://[${address}]/`).hostname; // normalized, e.g. [::ffff:7f00:1]
		const match = /^\[::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})\]$/.exec(host);
		if (!match) return null;
		const hi = parseInt(match[1], 16);
		const lo = parseInt(match[2], 16);
		return `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
	} catch {
		return null;
	}
}

export function isBlockedIp(address: string): boolean {
	const clean = address.split('%')[0];
	const family = net.isIP(clean);
	if (family === 4) return blockedV4.check(clean, 'ipv4');
	if (family === 6) {
		const mapped = mappedIpv4(clean);
		if (mapped) return blockedV4.check(mapped, 'ipv4');
		return blockedV6.check(clean, 'ipv6');
	}
	return true; // not an IP at all: treat as unsafe
}

/** Turns what a person typed into an absolute http(s) URL string (adds https:// when missing). */
export function normalizeUserUrl(raw: string): string {
	const value = raw.trim();
	if (/^https?:\/\//i.test(value)) return value;
	if (
		/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ||
		/^(javascript|data|file|mailto|tel|blob|ftp|ws|wss):/i.test(value)
	) {
		throw new SafeFetchError('invalid_url', 'Only http and https links are supported.');
	}
	if (!value || /\s/.test(value)) {
		throw new SafeFetchError('invalid_url', 'That doesn’t look like a valid URL.');
	}
	return `https://${value}`;
}

/** Validates a URL string for outbound fetching. Throws SafeFetchError when unsafe. */
export function parsePublicUrl(input: string): URL {
	let url: URL;
	try {
		url = new URL(input);
	} catch {
		throw new SafeFetchError('invalid_url', 'That doesn’t look like a valid URL.');
	}
	if (url.protocol !== 'http:' && url.protocol !== 'https:') {
		throw new SafeFetchError('invalid_url', 'Only http and https links are supported.');
	}
	if (url.username || url.password) {
		throw new SafeFetchError('invalid_url', 'Links with embedded credentials aren’t supported.');
	}
	const port = url.port ? Number(url.port) : url.protocol === 'https:' ? 443 : 80;
	if (!ALLOWED_PORTS.has(port)) {
		throw new SafeFetchError('blocked', 'That port isn’t allowed. Use a standard web address.');
	}

	const host = url.hostname.toLowerCase().replace(/\.$/, '');
	const bare = host.startsWith('[') ? host.slice(1, -1) : host;
	if (net.isIP(bare)) {
		if (isBlockedIp(bare)) throw new SafeFetchError('blocked', BLOCKED_MESSAGE);
		return url;
	}
	const internalName =
		!bare.includes('.') || BLOCKED_SUFFIXES.some((suffix) => bare.endsWith(suffix));
	if (internalName) throw new SafeFetchError('blocked', BLOCKED_MESSAGE);
	return url;
}

/**
 * DNS lookup used at connect time. Checking here (instead of resolving beforehand)
 * means the address we validate is the address we actually connect to, which
 * closes the DNS-rebinding gap.
 */
const safeLookup: net.LookupFunction = (hostname, options, callback) => {
	dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
		if (err) return callback(err, '', 0);
		if (addresses.length === 0 || addresses.some((entry) => isBlockedIp(entry.address))) {
			const blocked = new SafeFetchError('blocked', BLOCKED_MESSAGE);
			return callback(blocked as unknown as NodeJS.ErrnoException, '', 0);
		}
		if (options.all) return callback(null, addresses);
		return callback(null, addresses[0].address, addresses[0].family);
	});
};

function toSafeError(err: unknown, signal: AbortSignal): SafeFetchError {
	if (err instanceof SafeFetchError) return err;
	const e = err as NodeJS.ErrnoException | undefined;
	if (
		signal.aborted ||
		e?.name === 'AbortError' ||
		e?.name === 'TimeoutError' ||
		e?.code === 'ABORT_ERR'
	) {
		return new SafeFetchError('timeout', 'The website took too long to respond.');
	}
	if (e?.code === 'ENOTFOUND' || e?.code === 'EAI_AGAIN') {
		return new SafeFetchError('unreachable', 'We couldn’t find that website. Check the address.');
	}
	if (e?.code?.startsWith('ERR_TLS') || /certificate|ssl|tls/i.test(e?.message ?? '')) {
		return new SafeFetchError('unreachable', 'The website’s secure connection couldn’t be verified.');
	}
	return new SafeFetchError('unreachable', 'We couldn’t reach that website.');
}

function requestOnce(url: URL, accept: string, signal: AbortSignal): Promise<http.IncomingMessage> {
	return new Promise((resolve, reject) => {
		const transport = url.protocol === 'https:' ? https : http;
		const req = transport.request(
			url,
			{
				method: 'GET',
				agent: false,
				signal,
				lookup: safeLookup,
				headers: {
					'user-agent': USER_AGENT,
					accept,
					'accept-language': 'en;q=0.9,*;q=0.5',
					'accept-encoding': 'gzip, deflate, br'
				}
			},
			resolve
		);
		req.on('error', (err) => reject(toSafeError(err, signal)));
		req.end();
	});
}

async function readBody(
	res: http.IncomingMessage,
	maxBytes: number,
	overflow: 'truncate' | 'error',
	signal: AbortSignal
): Promise<{ body: Buffer; truncated: boolean }> {
	const encoding = String(res.headers['content-encoding'] ?? '')
		.trim()
		.toLowerCase();
	const noop = () => {};
	let stream: Readable = res;
	if (encoding === 'gzip' || encoding === 'x-gzip' || encoding === 'deflate') {
		stream = pipeline(res, zlib.createUnzip(), noop);
	} else if (encoding === 'br') {
		stream = pipeline(res, zlib.createBrotliDecompress(), noop);
	}

	const chunks: Buffer[] = [];
	let total = 0;
	let truncated = false;
	try {
		for await (const chunk of stream) {
			const buf = chunk as Buffer;
			if (total + buf.length > maxBytes) {
				if (overflow === 'error') {
					throw new SafeFetchError('too_large', 'That file is too large to use.');
				}
				chunks.push(buf.subarray(0, maxBytes - total));
				total = maxBytes;
				truncated = true;
				break;
			}
			chunks.push(buf);
			total += buf.length;
		}
	} catch (err) {
		throw toSafeError(err, signal);
	} finally {
		stream.destroy();
		res.destroy();
	}
	return { body: Buffer.concat(chunks, total), truncated };
}

export interface SafeGetOptions {
	accept: string;
	/** Maximum decompressed body size. */
	maxBytes: number;
	/** Deadline for the whole operation, redirects and body included. */
	timeoutMs: number;
	/** What to do when the body exceeds maxBytes. */
	overflow: 'truncate' | 'error';
}

export interface SafeGetResult {
	url: URL;
	status: number;
	contentType: string;
	body: Buffer;
	truncated: boolean;
}

/**
 * GET a user-supplied URL with SSRF protection: only public http(s) destinations,
 * every redirect is re-validated, connections are pinned to validated addresses,
 * and time and size are capped.
 */
export async function safeGet(input: string, options: SafeGetOptions): Promise<SafeGetResult> {
	const signal = AbortSignal.timeout(options.timeoutMs);
	let url = parsePublicUrl(input);

	for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
		const res = await requestOnce(url, options.accept, signal);
		const status = res.statusCode ?? 0;
		const location = res.headers.location;

		if (status >= 300 && status < 400 && location) {
			res.destroy();
			let next: URL;
			try {
				next = new URL(location, url);
			} catch {
				throw new SafeFetchError('unreachable', 'The website redirected to an invalid address.');
			}
			url = parsePublicUrl(next.href); // revalidate every hop
			continue;
		}

		const { body, truncated } = await readBody(res, options.maxBytes, options.overflow, signal);
		return {
			url,
			status,
			contentType: String(res.headers['content-type'] ?? ''),
			body,
			truncated
		};
	}
	throw new SafeFetchError('too_many_redirects', 'The website redirected too many times.');
}
