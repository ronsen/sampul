<script lang="ts">
	import AspectRatioSelector from '#lib/components/AspectRatioSelector.svelte';
	import CoverPreview from '#lib/components/CoverPreview.svelte';
	import MetadataList from '#lib/components/MetadataList.svelte';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import UrlForm from '#lib/components/UrlForm.svelte';
	import { downloadCanvasAsPng, sanitizeFilename } from '#lib/cover/download.ts';
	import { getRatio } from '#lib/cover/ratios.ts';
	import type { ApiErrorBody, AspectRatioId, ImageStatus, OgMetadata } from '#lib/types.ts';

	let urlInput = $state('');
	let ratioId = $state<AspectRatioId>('16:9');
	let status = $state<'idle' | 'loading' | 'success' | 'error'>('idle');
	let errorMessage = $state<string | null>(null);
	let metadata = $state<OgMetadata | null>(null);
	let canvas = $state<HTMLCanvasElement | null>(null);
	let imageStatus = $state<ImageStatus>('idle');
	let downloadError = $state<string | null>(null);
	let controller: AbortController | undefined;

	const ratio = $derived(getRatio(ratioId));
	const loading = $derived(status === 'loading');
	const title = $derived(metadata?.title ?? 'Your link’s cover appears here');
	const siteName = $derived(metadata?.siteName ?? 'yoursite.com');
	const seed = $derived(metadata?.siteName ?? 'placeholder');
	const canDownload = $derived(metadata !== null && !loading && imageStatus !== 'loading');

	async function generate() {
		const value = urlInput.trim();
		if (!value) {
			status = 'error';
			errorMessage = 'Enter a page URL to continue.';
			return;
		}

		controller?.abort();
		controller = new AbortController();
		status = 'loading';
		errorMessage = null;
		downloadError = null;

		try {
			const response = await fetch(`/api/og?url=${encodeURIComponent(value)}`, {
				signal: controller.signal
			});
			const body: OgMetadata | ApiErrorBody | null = await response.json().catch(() => null);
			if (!response.ok || !body || 'error' in body) {
				throw new Error((body as ApiErrorBody | null)?.error ?? 'That page couldn’t be read.');
			}
			metadata = body;
			status = 'success';
		} catch (err) {
			if (err instanceof DOMException && err.name === 'AbortError') return;
			status = 'error';
			errorMessage =
				err instanceof TypeError
					? 'Couldn’t reach the server. Check your connection and try again.'
					: err instanceof Error
						? err.message
						: 'Something went wrong. Try again.';
		}
	}

	async function download() {
		if (!canvas || !metadata) return;
		downloadError = null;
		try {
			const name = sanitizeFilename(metadata.title, sanitizeFilename(metadata.siteName));
			await downloadCanvasAsPng(canvas, `${name}-${ratio.slug}`);
		} catch {
			downloadError = 'The image couldn’t be exported. Try again.';
		}
	}
</script>

<svelte:head>
	<title>Sampul: cover images from Open Graph metadata</title>
	<meta
		name="description"
		content="Paste a page URL and download a ready-to-share cover image built from its Open Graph preview."
	/>
</svelte:head>

<div class="mx-auto max-w-7xl px-5 pb-16 sm:px-8">
	<header class="flex flex-wrap items-start justify-between gap-4 py-8 sm:py-10">
		<div>
			<h1 class="text-2xl font-extrabold tracking-tight sm:text-3xl">Sampul</h1>
			<p class="mt-1 max-w-xl text-base text-muted">
				Paste a page URL and download a cover built from its Open Graph image and title.
			</p>
		</div>
		<ThemeToggle />
	</header>

	<main
		class="grid gap-8 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:grid-rows-[auto_auto_1fr] lg:gap-x-14"
	>
		<div class="lg:col-start-1">
			<UrlForm bind:value={urlInput} {loading} error={errorMessage} onsubmit={generate} />
		</div>

		<section aria-label="Cover preview" class="lg:sticky lg:top-6 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:self-start">
			<div class="rounded-2xl bg-ink/6 p-4 sm:p-8">
				<CoverPreview
					{ratio}
					{title}
					{siteName}
					{seed}
					imageSrc={metadata?.image ?? null}
					busy={loading}
					bind:canvas
					bind:imageStatus
				/>
			</div>

			<div class="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
				<p class="text-sm text-muted">
					{#if metadata}
						{ratio.width} × {ratio.height} px PNG
					{:else}
						Generate a cover to enable the download.
					{/if}
				</p>
				<button
					type="button"
					onclick={download}
					disabled={!canDownload}
					class="rounded-lg bg-ink px-5 py-3 text-base font-semibold text-paper transition-colors hover:bg-ink/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-40"
				>
					Download PNG
				</button>
			</div>

			<div aria-live="polite" class="mt-3 space-y-1 text-sm">
				{#if imageStatus === 'failed'}
					<p class="text-muted">
						The page’s image couldn’t be loaded, so the cover uses a generated background. You can still
						download it.
					</p>
				{:else if metadata && !metadata.image}
					<p class="text-muted">This page has no Open Graph image, so the cover uses a generated background.</p>
				{/if}
				{#if downloadError}
					<p role="alert" class="font-medium text-danger">{downloadError}</p>
				{/if}
			</div>
		</section>

		<div class="lg:col-start-1">
			<AspectRatioSelector bind:value={ratioId} />
		</div>

		<div class="lg:col-start-1">
			<MetadataList {metadata} {loading} />
		</div>
	</main>
</div>
