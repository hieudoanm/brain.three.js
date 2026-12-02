// `.svelte` sources have no tsc-visible types — consumers' own Svelte
// tooling (svelte2tsx) resolves the real component. The wildcard keeps
// `import BrainPlot from './BrainPlot.svelte'` type-checkable here.
declare module '*.svelte' {
  import type { Component } from 'svelte';
  const component: Component<Record<string, unknown>>;
  export default component;
}
