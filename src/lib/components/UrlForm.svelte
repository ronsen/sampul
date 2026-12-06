<script lang="ts">
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';

	interface Props {
		value: string;
		loading: boolean;
		error: string | null;
		onsubmit: () => void;
	}

	let { value = $bindable(), loading, error, onsubmit }: Props = $props();
</script>

<Card.Root>
	<Card.Header>
		<Card.Title>Source page</Card.Title>
		<Card.Description>
			Paste the URL whose Open Graph metadata you want to turn into a cover.
		</Card.Description>
	</Card.Header>
	<Card.Content>
		<form
			class="space-y-4"
			novalidate
			onsubmit={(event) => {
				event.preventDefault();
				onsubmit();
			}}
		>
			<div class="space-y-2">
				<Label for="page-url">Page URL</Label>
				<Input
					id="page-url"
					name="url"
					type="text"
					inputmode="url"
					autocomplete="url"
					autocapitalize="off"
					spellcheck="false"
					placeholder="https://example.com/blog/my-post"
					bind:value
					aria-invalid={error ? true : undefined}
					aria-describedby={error ? 'url-error' : undefined}
					class="h-11 text-base"
				/>
			</div>

			{#if error}
				<Alert.Root id="url-error" variant="destructive">
					<CircleAlert />
					<Alert.Description>{error}</Alert.Description>
				</Alert.Root>
			{/if}

			<Button type="submit" size="lg" disabled={loading} class="h-11 w-full text-base">
				{#if loading}
					<LoaderCircle class="size-4 animate-spin motion-reduce:animate-none" />
					Fetching page
				{:else}
					Generate cover
				{/if}
			</Button>
		</form>
	</Card.Content>
</Card.Root>
