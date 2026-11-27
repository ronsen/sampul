import type { AspectRatio } from './ratios';
import { ellipsize, fitText } from './text';

export const FONT_FAMILY =
	'"Bricolage Grotesque", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif';

export interface CoverContent {
	title: string;
	siteName: string;
	/** Drives the generated placeholder colors so each site gets its own look. */
	seed: string;
}

/** Draws the full cover. The same function feeds the on-screen preview and the PNG export. */
export function renderCover(
	canvas: HTMLCanvasElement,
	ratio: AspectRatio,
	content: CoverContent,
	background: HTMLImageElement | null
): void {
	const { width: w, height: h } = ratio;
	if (canvas.width !== w) canvas.width = w;
	if (canvas.height !== h) canvas.height = h;
	const ctx = canvas.getContext('2d');
	if (!ctx) return;

	const base = Math.min(w, h);
	const pad = Math.round(base * 0.075);

	ctx.clearRect(0, 0, w, h);
	if (background && background.naturalWidth > 0) {
		drawImageCover(ctx, background, w, h);
	} else {
		drawPlaceholder(ctx, w, h, base, content.seed);
	}
	drawOverlay(ctx, w, h);
	drawSiteName(ctx, w, base, pad, content.siteName);
	drawTitle(ctx, ratio, base, pad, content.title);
}

/** object-fit: cover, centered. */
function drawImageCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number) {
	ctx.fillStyle = '#1c2230'; // shows through transparent PNGs
	ctx.fillRect(0, 0, w, h);
	const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
	const dw = img.naturalWidth * scale;
	const dh = img.naturalHeight * scale;
	ctx.save();
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
	ctx.restore();
}

function hashString(value: string): number {
	let hash = 2166136261;
	for (let i = 0; i < value.length; i++) {
		hash ^= value.charCodeAt(i);
		hash = Math.imul(hash, 16777619);
	}
	return hash >>> 0;
}

function drawPlaceholder(ctx: CanvasRenderingContext2D, w: number, h: number, base: number, seed: string) {
	const hue = hashString(seed || 'placeholder') % 360;
	const hue2 = (hue + 48) % 360;
	ctx.save();

	const fill = ctx.createLinearGradient(0, 0, w, h);
	fill.addColorStop(0, `hsl(${hue}, 46%, 33%)`);
	fill.addColorStop(1, `hsl(${hue2}, 52%, 15%)`);
	ctx.fillStyle = fill;
	ctx.fillRect(0, 0, w, h);

	const glow = (x: number, y: number, radius: number, color: string) => {
		const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
		g.addColorStop(0, color);
		g.addColorStop(1, 'rgba(0,0,0,0)');
		ctx.fillStyle = g;
		ctx.fillRect(0, 0, w, h);
	};
	const reach = Math.max(w, h) * 0.6;
	glow(w * 0.8, h * 0.2, reach, `hsla(${hue2}, 85%, 62%, 0.38)`);
	glow(w * 0.1, h * 0.9, reach * 0.9, `hsla(${hue}, 80%, 55%, 0.28)`);

	ctx.strokeStyle = 'rgba(255,255,255,0.055)';
	ctx.lineWidth = Math.max(1, base * 0.0012);
	const step = base * 0.07;
	ctx.beginPath();
	for (let x = step; x < w; x += step) {
		ctx.moveTo(x, 0);
		ctx.lineTo(x, h);
	}
	for (let y = step; y < h; y += step) {
		ctx.moveTo(0, y);
		ctx.lineTo(w, y);
	}
	ctx.stroke();
	ctx.restore();
}

function drawOverlay(ctx: CanvasRenderingContext2D, w: number, h: number) {
	ctx.save();
	ctx.fillStyle = 'rgba(8, 10, 16, 0.16)';
	ctx.fillRect(0, 0, w, h);

	const top = ctx.createLinearGradient(0, 0, 0, h * 0.28);
	top.addColorStop(0, 'rgba(8, 10, 16, 0.5)');
	top.addColorStop(1, 'rgba(8, 10, 16, 0)');
	ctx.fillStyle = top;
	ctx.fillRect(0, 0, w, h * 0.28);

	const bottom = ctx.createLinearGradient(0, h * 0.3, 0, h);
	bottom.addColorStop(0, 'rgba(8, 10, 16, 0)');
	bottom.addColorStop(0.55, 'rgba(8, 10, 16, 0.55)');
	bottom.addColorStop(1, 'rgba(8, 10, 16, 0.9)');
	ctx.fillStyle = bottom;
	ctx.fillRect(0, h * 0.3, w, h * 0.7);
	ctx.restore();
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
	ctx.beginPath();
	ctx.moveTo(x + r, y);
	ctx.arcTo(x + w, y, x + w, y + h, r);
	ctx.arcTo(x + w, y + h, x, y + h, r);
	ctx.arcTo(x, y + h, x, y, r);
	ctx.arcTo(x, y, x + w, y, r);
	ctx.closePath();
}

function drawSiteName(ctx: CanvasRenderingContext2D, w: number, base: number, pad: number, name: string) {
	const fontSize = Math.round(base * 0.03);
	const padX = fontSize * 0.85;
	const pillH = fontSize * 2;

	ctx.save();
	ctx.font = `600 ${fontSize}px ${FONT_FAMILY}`;
	ctx.letterSpacing = '0px';
	const text = ellipsize(ctx, name, w - pad * 2 - padX * 2);
	const pillW = ctx.measureText(text).width + padX * 2;
	const x = w - pad - pillW;
	const y = pad;

	roundedRect(ctx, x, y, pillW, pillH, pillH / 2);
	ctx.fillStyle = 'rgba(10, 12, 18, 0.5)';
	ctx.fill();
	ctx.lineWidth = Math.max(1, base * 0.0012);
	ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
	ctx.stroke();

	ctx.fillStyle = '#ffffff';
	ctx.textAlign = 'left';
	ctx.textBaseline = 'middle';
	ctx.fillText(text, x + padX, y + pillH / 2 + fontSize * 0.04);
	ctx.restore();
}

function drawTitle(ctx: CanvasRenderingContext2D, ratio: AspectRatio, base: number, pad: number, title: string) {
	const { width: w, height: h } = ratio;
	const maxWidth = Math.min(w - pad * 2, base * 1.5);

	ctx.save();
	const setFont = (size: number) => {
		ctx.font = `800 ${size}px ${FONT_FAMILY}`;
		ctx.letterSpacing = `${(-size * 0.018).toFixed(2)}px`;
	};
	const { fontSize, lines } = fitText(ctx, title, {
		maxWidth,
		maxLines: ratio.maxTitleLines,
		startSize: Math.round(base * 0.092),
		minSize: Math.round(base * 0.05),
		setFont
	});

	setFont(fontSize);
	const lineHeight = fontSize * 1.1;
	const lastBaseline = h - pad - fontSize * 0.2;

	ctx.textAlign = 'center';
	ctx.textBaseline = 'alphabetic';
	ctx.fillStyle = '#ffffff';
	ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
	ctx.shadowBlur = base * 0.022;
	ctx.shadowOffsetY = base * 0.004;
	lines.forEach((line, index) => {
		ctx.fillText(line, w / 2, lastBaseline - (lines.length - 1 - index) * lineHeight);
	});
	ctx.restore();
}
