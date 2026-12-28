export interface AssetSource {
  /** Base URL containing models/<atlas>.glb. Defaults to the bundled assets directory. */
  baseUrl?: string;
}

/** Default asset base: <package>/assets/ relative to this module's dist output. */
export function defaultAssetBase(): string {
  const url = new URL(import.meta.url);
  const parts = url.pathname.split('/');
  parts.pop();
  parts.push('..', 'assets');
  url.pathname = parts.join('/');
  return url.href;
}

export function resolveAssetUrl(base: string, path: string): string {
  const abs =
    typeof location !== 'undefined' && base.startsWith('/')
      ? `${location.origin}${base}`
      : base;
  return new URL(path, abs.endsWith('/') ? abs : `${abs}/`).href;
}

export function assetBase(source: AssetSource = {}): string {
  return source.baseUrl ?? defaultAssetBase();
}
