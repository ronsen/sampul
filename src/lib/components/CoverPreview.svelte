<script lang="ts">
	import { loadImage, proxiedImageUrl, waitForFonts } from '#lib/cover/image.ts';
	import type { AspectRatio } from '#lib/cover/ratios.ts';
	import { renderCover } from '#lib/cover/render.ts';
	import type { ImageStatus } from '#lib/types.ts';
	import { Badge } from '#lib/components/ui/badge/index.js';

	interface Props {
		ratio: AspectRatio;
		title: string;
		siteName: string;
		/** Original (remote) OG image URL, or null to use the generated placeholder. */
		imageSrc: string | null;
		seed: string;
		busy?: boolean;
		canvas?: HTMLCanvasElement | null;
		imageStatus?: ImageStatus;
	}

	let {
		ratio,
		title,
		siteName,
		imageSrc,
		seed,
		busy = false,
		canvas = $bindable(null),
		imageStatus = $bindable('idle')
	}: Props = $props();

	let background = $state.raw<HTMLImageElement | null>(null);
	let fontsReady = $state(false);

	$effect(() => {
		let active = true;
		waitForFonts().then(() => {
			if (active) fontsReady = true;
		});
		return () => {
			active = false;
		};
	});

	// Load the background through the same-origin proxy whenever the OG image changes.
	$effect(() => {
		const src = imageSrc;
		background = null;
		if (!src) {
			imageStatus = 'idle';
			return;
		}
		imageStatus = 'loading';
		const controller = new AbortController();
		loadImage(proxiedImageUrl(src), controller.signal)
			.then((img) => {
				background = img;
				imageStatus = 'loaded';
			})
			.catch(() => {
				if (!controller.signal.aborted) imageStatus = 'failed';
			});
		return () => controller.abort();
	});

	// Redraw whenever anything that affects the design changes.
	$effect(() => {
		void fontsReady;
		if (canvas) renderCover(canvas, ratio, { title, siteName, seed }, background);
	});
</script>

<div class="relative mx-auto w-fit max-w-full">
	<canvas
		bind:this={canvas}
		width={ratio.width}
		height={ratio.height}
		aria-label="Cover preview: {title}"
		class="block h-auto w-auto max-w-full rounded-xl shadow-2xl shadow-black/25"
		style:aspect-ratio="{ratio.width} / {ratio.height}"
		style:max-height="min(74vh, 52rem)"
	>
		Cover preview: {title}
	</canvas>
	{#if busy || imageStatus === 'loading'}
		<div class="absolute inset-0 grid place-items-center rounded-xl bg-black/35 backdrop-blur-[2px]" role="status">
			<Badge variant="secondary" class="h-8 px-4 text-sm shadow-md">
				{busy ? 'Fetching page…' : 'Loading image…'}
			</Badge>
		</div>
	{/if}
</div>
