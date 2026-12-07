<script lang="ts">
	import { onDestroy } from 'svelte';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import Download from '@lucide/svelte/icons/download';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import AspectRatioSelector from '#lib/components/AspectRatioSelector.svelte';
	import CoverPreview from '#lib/components/CoverPreview.svelte';
	import ModeToggle from '#lib/components/ModeToggle.svelte';
	import { downloadCanvasAsPng, sanitizeFilename } from '#lib/cover/download.ts';
	import { getRatio } from '#lib/cover/ratios.ts';
	import type { AspectRatioId, ImageStatus } from '#lib/types.ts';

	let title = $state('');
	let siteName = $state('');
	let imageUrl = $state('');
	let ratioId = $state<AspectRatioId>('16:9');
	let canvas = $state<HTMLCanvasElement | null>(null);
	let imageStatus = $state<ImageStatus>('idle');
	let previewImageUrl = $state<string | null>(null);
	let downloadError = $state<string | null>(null);
	let imageUrlTimer: ReturnType<typeof setTimeout> | undefined;

	const ratio = $derived(getRatio(ratioId));
	const previewTitle = $derived(title.trim() || 'Your custom title appears here');
	const previewSiteName = $derived(siteName.trim() || 'yoursite.com');
	const seed = $derived(siteName.trim() || title.trim() || 'custom');
	const canDownload = $derived(imageStatus !== 'loading');

	// Wait briefly before swapping the preview image, so typing a URL doesn't fire a request per key.
	function updateImageUrl(value: string) {
		imageUrl = value;
		clearTimeout(imageUrlTimer);
		if (!value.trim()) {
			previewImageUrl = null;
			return;
		}
		imageUrlTimer = setTimeout(() => {
			try {
				const url = new URL(value.trim());
				previewImageUrl =
					url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
			} catch {
				previewImageUrl = null;
			}
		}, 450);
	}

	onDestroy(() => clearTimeout(imageUrlTimer));

	async function download() {
		if (!canvas) return;
		downloadError = null;
		try {
			const fallback = sanitizeFilename(siteName.trim() || 'cover');
			const name = sanitizeFilename(title.trim() || fallback);
			await downloadCanvasAsPng(canvas, `${name}-${ratio.slug}`);
		} catch {
			downloadError = 'The image couldn’t be exported. Try again.';
		}
	}
</script>

<svelte:head>
	<title>Custom cover: Sampul</title>
	<meta
		name="description"
		content="Build a share image with your own title, site name, and background image."
	/>
</svelte:head>

<div class="mx-auto max-w-7xl px-4 pb-16 sm:px-8">
	<header class="flex flex-wrap items-start justify-between gap-4 py-8 sm:py-10">
		<div class="space-y-2">
			<div class="flex items-center gap-3">
				<h1 class="text-3xl font-bold tracking-tight sm:text-4xl">Custom cover</h1>
				<Badge variant="outline">Manual</Badge>
			</div>
			<p class="max-w-xl text-base text-muted-foreground">
				Write your own title and site name, then add a background image URL.
			</p>
		</div>
		<div class="flex items-center gap-2">
			<Button href="/" variant="ghost" size="sm">
				<ArrowLeft />
				Home
			</Button>
			<ModeToggle />
		</div>
	</header>

	<Separator class="mb-8" />

	<main
		class="grid gap-6 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:grid-rows-[auto_auto_1fr] lg:gap-x-10"
	>
		<div class="lg:col-start-1">
			<Card.Root>
				<Card.Header>
					<Card.Title>Cover details</Card.Title>
					<Card.Description>
						Changes update the preview as you type. Empty fields use a placeholder.
					</Card.Description>
				</Card.Header>
				<Card.Content>
					<form
						id="custom-cover-form"
						class="space-y-4"
						onsubmit={(event) => {
							event.preventDefault();
							download();
						}}
					>
						<div class="space-y-2">
							<Label for="cover-title">Title</Label>
							<Input
								id="cover-title"
								name="title"
								bind:value={title}
								placeholder="A headline worth clicking"
								class="h-11 text-base"
							/>
						</div>

						<div class="space-y-2">
							<Label for="cover-site-name">Site name</Label>
							<Input
								id="cover-site-name"
								name="site_name"
								bind:value={siteName}
								placeholder="yoursite.com"
								class="h-11 text-base"
							/>
						</div>

						<div class="space-y-2">
							<Label for="cover-image">Image URL</Label>
							<Input
								id="cover-image"
								name="image"
								type="url"
								inputmode="url"
								autocomplete="url"
								autocapitalize="off"
								spellcheck="false"
								value={imageUrl}
								oninput={(event) => updateImageUrl(event.currentTarget.value)}
								placeholder="https://example.com/background.jpg"
								aria-describedby="cover-image-hint"
								class="h-11 text-base"
							/>
							<p id="cover-image-hint" class="text-xs text-muted-foreground">
								Use an http(s) image URL, or leave blank for a generated background.
							</p>
						</div>
					</form>
				</Card.Content>
			</Card.Root>
		</div>

		<section
			aria-label="Cover preview"
			class="lg:sticky lg:top-6 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:self-start"
		>
			<Card.Root class="bg-muted/40 p-4 sm:p-8">
				<CoverPreview
					{ratio}
					title={previewTitle}
					siteName={previewSiteName}
					{seed}
					imageSrc={previewImageUrl}
					bind:canvas
					bind:imageStatus
				/>
			</Card.Root>

			<div class="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
				<p class="text-sm text-muted-foreground">
					{ratio.width} × {ratio.height} px PNG
				</p>
				<Button type="submit" form="custom-cover-form" variant="secondary" disabled={!canDownload}>
					<Download />
					Download PNG
				</Button>
			</div>

			<div aria-live="polite" class="mt-3 space-y-2 text-sm">
				{#if imageStatus === 'failed'}
					<p class="text-muted-foreground">
						The image couldn’t be loaded, so the cover uses a generated background. You can still
						download it.
					</p>
				{/if}
				{#if downloadError}
					<Alert.Root variant="destructive">
						<CircleAlert />
						<Alert.Description>{downloadError}</Alert.Description>
					</Alert.Root>
				{/if}
			</div>
		</section>

		<div class="lg:col-start-1">
			<AspectRatioSelector bind:value={ratioId} />
		</div>
	</main>
</div>
