<script lang="ts">
	import { onMount } from 'svelte';
	import { getStoredTheme, setTheme, THEME_STORAGE_KEY, type ThemeChoice } from '#lib/theme.ts';

	const options: { value: ThemeChoice; label: string }[] = [
		{ value: 'system', label: 'System' },
		{ value: 'light', label: 'Light' },
		{ value: 'dark', label: 'Dark' }
	];

	let choice = $state<ThemeChoice>('system');

	onMount(() => {
		choice = getStoredTheme();
		const sync = (event: StorageEvent) => {
			if (event.key === null || event.key === THEME_STORAGE_KEY) choice = getStoredTheme();
		};
		window.addEventListener('storage', sync);
		return () => window.removeEventListener('storage', sync);
	});

	function choose(value: ThemeChoice) {
		choice = value;
		setTheme(value);
	}
</script>

<fieldset class="inline-flex items-center rounded-lg border border-line bg-panel p-1">
	<legend class="sr-only">Color theme</legend>
	{#each options as option (option.value)}
		<label
			class="cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-semibold text-muted transition-colors hover:text-ink has-checked:bg-surface has-checked:text-ink has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-accent"
		>
			<input
				type="radio"
				name="color-theme"
				value={option.value}
				checked={choice === option.value}
				onchange={() => choose(option.value)}
				class="sr-only"
			/>
			{option.label}
		</label>
	{/each}
</fieldset>
