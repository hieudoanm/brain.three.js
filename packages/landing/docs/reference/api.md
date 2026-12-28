## Plot

```ts
plotBrain(container, options?: BrainOptions): Promise<PlotHandle>
```

Renders the consolidated whole-brain GLB. Options are documented in [plotBrain](/docs/plots/core/brain/) and [shared options](/docs/reference/options/).

The returned `PlotHandle` exposes `update()`, `toPNG()`, `dispose()`, and camera-orbit methods:

```ts
handle.rotate({ yaw: 15 }); // incremental degrees
handle.setRotation({ yaw: 0, pitch: 0 }); // absolute degrees; omitted angles are preserved
```

## Resources

```ts
getAvailableResources(category?: 'brain' | 'colormaps', assets?): Promise<Record<string, string[]> | string[]>
getAtlasRegions(atlas?: string, category?: 'brain', assets?): Promise<string[]>
fetchLut(atlas?: string, assets?): Promise<LutTable>
```

Inspect available atlases, anatomical region order, and embedded lookup tables.

## GLB loading

```ts
loadGlbBrainAtlas(atlas?, baseUrl): Promise<GlbBrainAtlas>
parseGlbBrainAtlas(arrayBuffer): GlbBrainAtlas
parseGlb(arrayBuffer): GlbDocument
```

Dependency-free glTF Binary loading used internally and available for custom tooling. The parser reads the JSON chunk, binary accessors, `_REGION` labels, embedded LUT/metadata, positions, colors, and triangle indices. Structure positions are returned in atlas-centered anatomical RAS millimetres.

## Colormaps

```ts
availableColormaps(): string[]
loadColormap(name): Promise<ColormapTable>
sampleColormap(table, t, out, offset): void
```

Small built-in colormaps are bundled directly in TypeScript.

## Assets

```ts
defaultAssetBase(): string
resolveAssetUrl(baseUrl, path): string
```

Helpers used when the package and `assets/models/brain.glb` are served together.
