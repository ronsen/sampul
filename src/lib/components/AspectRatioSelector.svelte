<script lang="ts">
	import { ASPECT_RATIOS } from '#lib/cover/ratios.ts';
	import type { AspectRatioId } from '#lib/types.ts';

	interface Props {
		value: AspectRatioId;
	}

	let { value = $bindable() }: Props = $props();

	const ICON_BOX = 18;
	function icon(width: number, height: number) {
		const scale = ICON_BOX / Math.max(width, height);
		return { w: Math.round(width * scale), h: Math.round(height * scale) };
	}
</script>

<fieldset>
	<legend class="mb-2 text-sm font-semibold">Aspect ratio</legend>
	<div class="grid grid-cols-5 gap-1 rounded-xl bg-ink/8 p-1">
		{#each ASPECT_RATIOS as option (option.id)}
			{@const size = icon(option.width, option.height)}
			<label
				class="flex cursor-pointer flex-col items-center gap-1.5 rounded-lg px-1 py-2.5 text-xs font-semibold text-muted transition-colors hover:text-ink has-checked:bg-surface has-checked:text-ink has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-accent"
			>
				<input type="radio" name="aspect-ratio" value={option.id} bind:group={value} class="sr-only" />
				<span
					class="block rounded-[3px] border-2 border-current"
					style:width="{size.w}px"
					style:height="{size.h}px"
				></span>
				{option.id}
			</label>
		{/each}
	</div>
</fieldset>
