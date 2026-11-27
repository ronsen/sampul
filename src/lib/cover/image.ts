import { FONT_FAMILY } from './render';

/** Same-origin URL for a remote image, so the export canvas is never tainted. */
export function proxiedImageUrl(src: string): string {
	return `/api/image?url=${encodeURIComponent(src)}`;
}

export function loadImage(src: string, signal?: AbortSignal): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		const img = new Image();
		img.crossOrigin = 'anonymous';
		img.decoding = 'async';
		const abort = () => {
			img.src = '';
			reject(new DOMException('Aborted', 'AbortError'));
		};
		if (signal?.aborted) return abort();
		signal?.addEventListener('abort', abort, { once: true });
		img.onload = () => {
			signal?.removeEventListener('abort', abort);
			if (img.naturalWidth > 0 && img.naturalHeight > 0) resolve(img);
			else reject(new Error('Image has no size'));
		};
		img.onerror = () => {
			signal?.removeEventListener('abort', abort);
			reject(new Error('Image failed to load'));
		};
		img.src = src;
	});
}

/** Waits (briefly) for the cover font so the first canvas render uses it instead of the fallback. */
export async function waitForFonts(): Promise<void> {
	if (typeof document === 'undefined' || !('fonts' in document)) return;
	const family = FONT_FAMILY.split(',')[0];
	const timeout = new Promise<void>((resolve) => setTimeout(resolve, 2500));
	try {
		await Promise.race([
			Promise.all([
				document.fonts.load(`800 48px ${family}`),
				document.fonts.load(`600 24px ${family}`)
			]),
			timeout
		]);
	} catch {
		// fall back to system fonts
	}
}
