## Plot

```ts
plotCortical(container, options?: CorticalOptions): Promise<PlotHandle>
```

Renders the embedded surfaces of a GLB cortical atlas. Options are documented in [plotCortical](/docs/plots/core/cortical/) and [shared options](/docs/reference/options/).

## Resources

```ts
getAvailableResources(category?: 'cortical' | 'colormaps', assets?): Promise<Record<string, string[]> | string[]>
getAtlasRegions(atlas?: string, category?: 'cortical', assets?): Promise<string[]>
fetchLut(atlas?: string, assets?): Promise<LutTable>
```

Inspect available GLB atlases, region order, and embedded lookup tables.

## GLB loading

```ts
loadGlbCorticalAtlas(atlas?, baseUrl): Promise<GlbCorticalAtlas>
parseGlbCorticalAtlas(arrayBuffer): GlbCorticalAtlas
parseGlb(arrayBuffer): GlbDocument
```

Dependency-free glTF Binary loading used internally and available for custom tooling. The parser reads the JSON chunk, binary accessors, `_REGION` labels, embedded LUT/metadata, positions, and triangle indices.

## Colormaps

```ts
availableColormaps(): string[]
loadColormap(name): Promise<ColormapTable>
sampleColormap(table, t, out, offset): void
```

Built-in 256-entry RGBA tables: `coolwarm`, `viridis`, `plasma`, `greys`, `gray`.

## Asset URLs

```ts
assetBase(source?): string
defaultAssetBase(): string
resolveAssetUrl(base, path): string
```

Utilities for resolving static GLB assets under custom hosts and base paths.
