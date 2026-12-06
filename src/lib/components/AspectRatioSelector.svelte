<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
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

<Card.Root>
	<Card.Header>
		<Card.Title>Aspect ratio</Card.Title>
		<Card.Description>Choose the size used for the downloaded cover.</Card.Description>
	</Card.Header>
	<Card.Content>
		<ToggleGroup.Root
			type="single"
			{value}
			onValueChange={(next) => {
				if (next) value = next as AspectRatioId;
			}}
			variant="outline"
			class="grid w-full grid-cols-5"
			aria-label="Aspect ratio"
		>
			{#each ASPECT_RATIOS as option (option.id)}
				{@const size = icon(option.width, option.height)}
				<ToggleGroup.Item
					value={option.id}
					class="h-auto min-h-16 flex-col gap-1.5 px-1 py-2.5 text-xs font-semibold"
				>
					<span
						class="block rounded-[3px] border-2 border-current"
						style:width="{size.w}px"
						style:height="{size.h}px"
					></span>
					{option.id}
				</ToggleGroup.Item>
			{/each}
		</ToggleGroup.Root>
	</Card.Content>
</Card.Root>
