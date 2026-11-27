export type AspectRatioId = '16:9' | '4:3' | '9:16' | '3:4' | '1:1';

export type OgField = 'title' | 'image' | 'siteName' | 'description' | 'url';

/** Metadata returned by `/api/og`, with all fallbacks already applied. */
export interface OgMetadata {
	/** URL after following redirects. */
	finalUrl: string;
	title: string;
	siteName: string;
	description: string | null;
	url: string;
	/** Absolute http(s) URL of the OG image, or null when missing. */
	image: string | null;
	/** Open Graph properties that were not present on the page. */
	missing: OgField[];
}

export interface ApiErrorBody {
	error: string;
	code?: string;
}

export type ImageStatus = 'idle' | 'loading' | 'loaded' | 'failed';
