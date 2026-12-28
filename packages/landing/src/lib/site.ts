/**
 * Base URL for the brain.three.js binary assets served from this site.
 *
 * `public/assets/` is synced from `packages/models/atlases` by
 * `scripts/sync-assets.mjs` (runs as part of dev/build). In production the
 * site is deployed under Next's `basePath` (`/brain.three.js`), which is
 * inlined into client bundles as `__NEXT_ROUTER_BASEPATH`.
 */
const BASE_PATH =
  (process.env as Record<string, string | undefined>).__NEXT_ROUTER_BASEPATH ??
  '';

export function moduleAssetBase(): string {
  return `${BASE_PATH}/assets/`;
}
