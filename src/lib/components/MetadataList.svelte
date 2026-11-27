<script lang="ts">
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

<section aria-labelledby="meta-heading" aria-busy={loading}>
	<h2 id="meta-heading" class="mb-2 text-sm font-semibold">Open Graph details</h2>
	{#if metadata}
		<dl class="divide-y divide-line rounded-lg border border-line bg-panel text-sm {loading ? 'opacity-60' : ''}">
			{#each rows as row (row.field)}
				{@const missing = metadata.missing.includes(row.field)}
				{@const value = valueOf(metadata, row.field)}
				<div class="px-3.5 py-2.5">
					<dt class="text-xs text-muted">{row.property}</dt>
					<dd class="mt-0.5 line-clamp-3 break-words">
						{#if !missing && value}
							{value}
						{:else if (row.field === 'title' || row.field === 'siteName') && value}
							<span class="text-muted">Not set; using “{value}”</span>
						{:else if row.field === 'image'}
							<span class="text-muted">Not set; using a generated background</span>
						{:else}
							<span class="text-muted">Not set</span>
						{/if}
					</dd>
				</div>
			{/each}
		</dl>
	{:else}
		<p class="rounded-lg border border-dashed border-line px-3.5 py-4 text-sm text-muted">
			The title, site name, image, description and URL found on the page will be listed here.
		</p>
	{/if}
</section>
