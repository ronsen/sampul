<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import type { OgField, OgMetadata } from '#lib/types.ts';

	interface Props {
		metadata: OgMetadata | null;
		loading: boolean;
	}

	let { metadata, loading }: Props = $props();

	const rows: { field: OgField; label: string; property: string }[] = [
		{ field: 'title', label: 'Title', property: 'og:title' },
		{ field: 'siteName', label: 'Site name', property: 'og:site_name' },
		{ field: 'image', label: 'Image', property: 'og:image' },
		{ field: 'description', label: 'Description', property: 'og:description' },
		{ field: 'url', label: 'URL', property: 'og:url' }
	];

	function valueOf(m: OgMetadata, field: OgField): string | null {
		const values: Record<OgField, string | null> = {
			title: m.title,
			siteName: m.siteName,
			image: m.image,
			description: m.description,
			url: m.url
		};
		return values[field];
	}
</script>

<Card.Root aria-busy={loading}>
	<Card.Header>
		<Card.Title>Open Graph details</Card.Title>
		<Card.Description>The fields found on the page, and where the cover gets its content.</Card.Description>
	</Card.Header>
	<Card.Content>
		{#if metadata}
			<dl class="divide-y divide-border text-sm {loading ? 'opacity-60' : ''}">
				{#each rows as row (row.field)}
					{@const missing = metadata.missing.includes(row.field)}
					{@const value = valueOf(metadata, row.field)}
					<div class="px-0.5 py-3 first:pt-0 last:pb-0">
						<dt class="text-xs text-muted-foreground">{row.property}</dt>
						<dd class="mt-1 line-clamp-3 break-words">
							{#if !missing && value}
								{value}
							{:else if (row.field === 'title' || row.field === 'siteName') && value}
								<span class="text-muted-foreground">Not set; using “{value}”</span>
							{:else if row.field === 'image'}
								<span class="text-muted-foreground">Not set; using a generated background</span>
							{:else}
								<span class="text-muted-foreground">Not set</span>
							{/if}
						</dd>
					</div>
				{/each}
			</dl>
		{:else if loading}
			<div class="space-y-4">
				{#each rows as row (row.field)}
					<div class="space-y-2">
						<Skeleton class="h-3 w-20" />
						<Skeleton class="h-4 w-full" />
					</div>
				{/each}
			</div>
		{:else}
			<p class="rounded-lg border border-dashed px-4 py-6 text-sm text-muted-foreground">
				The title, site name, image, description and URL found on the page will be listed here.
			</p>
		{/if}
	</Card.Content>
</Card.Root>
