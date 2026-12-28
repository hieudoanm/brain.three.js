<script lang="ts">
  import { onDestroy, writable } from 'svelte';
  import { createBrainPlot } from './create-brain-plot';
  import { resolveProp, type BrainPlotProps } from './brain-plot-props';

  let {
    kind = 'cortical',
    options,
    prepare,
    assets,
    active = false,
    onHandle,
    containerClass,
    fallback,
    errorFallback,
    class: cls,
    style,
    ...rest
  }: BrainPlotProps & Record<string, unknown> = $props();

  // bridge reactive props into stores — createBrainPlot subscribes to them
  const resolve = resolveProp;
  const kindS = writable<BrainPlotKind | undefined>(resolve(kind));
  const optionsS = writable<Record<string, unknown> | undefined>(resolve(options));
  const assetsS = writable<AssetSource | undefined>(resolve(assets));
  const activeS = writable<boolean | undefined>(resolve(active));
  $effect(() => {
    kindS.set(resolve(kind));
    optionsS.set(resolve(options));
    assetsS.set(resolve(assets));
    activeS.set(resolve(active));
  });

  const { boxRef, containerRef, ready, error, visible, active: activeNow, destroy } =
    createBrainPlot({
      kind: kindS,
      options: optionsS,
      prepare,
      assets: assetsS,
      active: activeS,
      onHandle,
    });

  onDestroy(destroy);

  const kebab = (k: string) => k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
  const inlineStyle = $derived.by(() => {
    const base = 'width: 100%; height: 100%; position: relative;';
    if (!style) return base;
    if (typeof style === 'string') return base + style;
    return (
      base +
      Object.entries(style)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => `${kebab(k)}: ${v};`)
        .join(' ')
    );
  });
</script>

<!-- childless of JSX nodes so the plot can clear it with innerHTML=''
     safely; column flex centers the fixed-width canvas -->
<div use:boxRef class={cls} style={inlineStyle()} {...rest}>
  <div
    use:containerRef
    class={containerClass}
    style="width: 100%; display: flex; flex-direction: column; align-items: safe center;"
  ></div>
  {#if ($visible || $activeNow) && !$ready && !$error}
    {#if fallback}{@render fallback()}{/if}
  {/if}
  {#if $error}
    {#if errorFallback}
      {@render errorFallback($error)}
    {:else}
      <div
        style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 16px; text-align: center; font-size: 14px;"
      >
        Failed to render plot: {$error}
      </div>
    {/if}
  {/if}
</div>
