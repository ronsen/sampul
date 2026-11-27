const RESERVED_NAMES = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

/** Makes a string safe to use as a file name on Windows, macOS and Linux. */
export function sanitizeFilename(value: string, fallback = 'cover'): string {
	const name = value
		.normalize('NFC')
		// eslint-disable-next-line no-control-regex
		.replace(/[\u0000-\u001f\u007f<>:"/\\|?*%]+/g, ' ')
		.replace(/\s+/g, '-')
		.replace(/^[-.]+|[-.]+$/g, '')
		.slice(0, 80)
		.replace(/[-.]+$/g, '');
	if (!name) return fallback;
	return RESERVED_NAMES.test(name) ? `${name}_` : name;
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
	return new Promise((resolve, reject) => {
		canvas.toBlob(
			(blob) => (blob ? resolve(blob) : reject(new Error('Could not encode the image'))),
			'image/png'
		);
	});
}

/** Saves the canvas as a PNG file. Throws if the canvas can't be exported. */
export async function downloadCanvasAsPng(canvas: HTMLCanvasElement, filename: string): Promise<void> {
	const blob = await canvasToBlob(canvas);
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = `${filename}.png`;
	document.body.append(link);
	link.click();
	link.remove();
	setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
