const wordSegmenter =
	typeof Intl !== 'undefined' && 'Segmenter' in Intl
		? new Intl.Segmenter(undefined, { granularity: 'word' })
		: null;
const graphemeSegmenter =
	typeof Intl !== 'undefined' && 'Segmenter' in Intl
		? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
		: null;

function graphemes(text: string): string[] {
	if (graphemeSegmenter) return Array.from(graphemeSegmenter.segment(text), (s) => s.segment);
	return Array.from(text);
}

function wordParts(text: string): string[] {
	if (wordSegmenter) return Array.from(wordSegmenter.segment(text), (s) => s.segment);
	return [text];
}

/**
 * Greedy line wrap using the context's current font. Lines break at spaces. A word
 * that is too wide for a line on its own (a long URL, or CJK text with no spaces)
 * is split at word boundaries inside it, and finally between characters.
 */
export function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
	const lines: string[] = [];
	let line = '';
	const fits = (value: string) => ctx.measureText(value).width <= maxWidth;

	for (const part of text.split(/(\s+)/)) {
		if (!part || (!line && !part.trim())) continue;
		const candidate = line + part;
		if (fits(candidate.trimEnd())) {
			line = candidate;
			continue;
		}
		if (line.trim()) {
			lines.push(line.trimEnd());
			line = '';
		}
		const word = part.trimStart();
		if (!word) continue;
		if (fits(word)) {
			line = word;
			continue;
		}

		const pieces = wordParts(word).flatMap((piece) => (fits(piece) ? [piece] : graphemes(piece)));
		for (const piece of pieces) {
			const next = line + piece;
			if (!line || fits(next)) {
				line = next;
			} else {
				lines.push(line);
				line = piece;
			}
		}
	}
	if (line.trim()) lines.push(line.trimEnd());
	return lines;
}

/** Shortens text with an ellipsis so it fits maxWidth. */
export function ellipsize(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
	if (ctx.measureText(text).width <= maxWidth) return text;
	const chars = graphemes(text);
	while (chars.length > 1) {
		chars.pop();
		const candidate = `${chars.join('').trimEnd()}…`;
		if (ctx.measureText(candidate).width <= maxWidth) return candidate;
	}
	return '…';
}

export interface FittedText {
	fontSize: number;
	lines: string[];
}

interface FitOptions {
	maxWidth: number;
	maxLines: number;
	startSize: number;
	minSize: number;
	/** Applies the font for a given size to the context. */
	setFont: (size: number) => void;
}

/**
 * Finds the largest font size at which the text fits in maxLines, then balances
 * the line lengths. If it still doesn't fit at the minimum size, the last line
 * is truncated with an ellipsis.
 */
export function fitText(ctx: CanvasRenderingContext2D, text: string, o: FitOptions): FittedText {
	let size = o.startSize;
	while (size >= o.minSize) {
		o.setFont(size);
		const lines = wrapText(ctx, text, o.maxWidth);
		if (lines.length <= o.maxLines) return { fontSize: size, lines: balance(ctx, text, lines, o.maxWidth) };
		size = Math.floor(size * 0.94);
	}

	o.setFont(o.minSize);
	const lines = wrapText(ctx, text, o.maxWidth);
	const kept = lines.slice(0, o.maxLines);
	kept[o.maxLines - 1] = ellipsize(ctx, lines.slice(o.maxLines - 1).join(' '), o.maxWidth);
	return { fontSize: o.minSize, lines: kept };
}

/** Narrows the wrap width while the line count stays the same, so lines come out similar in length. */
function balance(ctx: CanvasRenderingContext2D, text: string, lines: string[], maxWidth: number): string[] {
	if (lines.length < 2) return lines;
	let best = lines;
	for (let width = maxWidth * 0.96; width > maxWidth * 0.5; width *= 0.96) {
		const next = wrapText(ctx, text, width);
		if (next.length !== lines.length) break;
		best = next;
	}
	return best;
}
