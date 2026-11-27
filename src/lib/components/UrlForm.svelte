<script lang="ts">
	interface Props {
		value: string;
		loading: boolean;
		error: string | null;
		onsubmit: () => void;
	}

	let { value = $bindable(), loading, error, onsubmit }: Props = $props();
</script>

<form
	class="space-y-2"
	novalidate
	onsubmit={(event) => {
		event.preventDefault();
		onsubmit();
	}}
>
	<label for="page-url" class="block text-sm font-semibold">Page URL</label>
	<input
		id="page-url"
		name="url"
		type="text"
		inputmode="url"
		autocomplete="url"
		autocapitalize="off"
		spellcheck="false"
		placeholder="https://example.com/blog/my-post"
		bind:value
		aria-invalid={error ? 'true' : undefined}
		aria-describedby={error ? 'url-error' : undefined}
		class="w-full rounded-lg border bg-white px-3.5 py-3 text-base shadow-xs placeholder:text-muted/70 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent {error
			? 'border-red-600'
			: 'border-line'}"
	/>
	{#if error}
		<p id="url-error" role="alert" class="text-sm font-medium text-red-700">{error}</p>
	{/if}
	<button
		type="submit"
		disabled={loading}
		class="flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-accent/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-wait disabled:opacity-70"
	>
		{#if loading}
			<svg class="size-4 animate-spin motion-reduce:animate-none" viewBox="0 0 24 24" fill="none" aria-hidden="true">
				<circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity="0.3" stroke-width="3" />
				<path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
			</svg>
			Fetching page
		{:else}
			Generate cover
		{/if}
	</button>
</form>
