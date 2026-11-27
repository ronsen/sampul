import type { AspectRatioId } from '#lib/types.ts';

export interface AspectRatio {
	id: AspectRatioId;
	/** Used in file names, e.g. "16x9". */
	slug: string;
	/** Output size in pixels. */
	width: number;
	height: number;
	maxTitleLines: number;
}

export const ASPECT_RATIOS: readonly AspectRatio[] = [
	{ id: '16:9', slug: '16x9', width: 1920, height: 1080, maxTitleLines: 3 },
	{ id: '4:3', slug: '4x3', width: 1600, height: 1200, maxTitleLines: 3 },
	{ id: '9:16', slug: '9x16', width: 1080, height: 1920, maxTitleLines: 5 },
	{ id: '3:4', slug: '3x4', width: 1200, height: 1600, maxTitleLines: 5 },
	{ id: '1:1', slug: '1x1', width: 1440, height: 1440, maxTitleLines: 4 }
];

export function getRatio(id: AspectRatioId): AspectRatio {
	return ASPECT_RATIOS.find((ratio) => ratio.id === id) ?? ASPECT_RATIOS[0];
}
