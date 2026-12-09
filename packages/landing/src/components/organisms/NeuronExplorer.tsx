'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { FC, UIEvent } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Points,
  PointsMaterial,
  Scene,
  PerspectiveCamera,
  Spherical,
  WebGLRenderer,
  Vector3,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  countColor,
  hashID,
  loadNeuronData,
  NT_COLORS,
  regionColor,
} from '@/lib/neuron-data';
import type { NeuronMeta, OverviewNeuron } from '@/lib/neuron-data';
import { PiEye, PiEyeSlash, PiSidebarSimple, PiX } from 'react-icons/pi';

type ColorMode = 'id' | 'region' | 'nt' | 'count';

const ROW_H = 48; // virtualized list row height (px)
const UNKNOWN: [number, number, number] = [0.45, 0.45, 0.5];

// soft round sprite — square PointsMaterial pixels look terrible up close
function dotTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.8, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

interface Loaded {
  meta: NeuronMeta;
  overview: OverviewNeuron;
  cloudPos: Float32Array;
}

interface NeuronRow {
  id: string;
  region: string | null;
  nt: string | null;
  pre: number;
  post: number;
  ri: number; // index into meta.neurons (-1 = centroid only, no cloud)
}

const baseColor = (
  mode: ColorMode,
  meta: NeuronMeta,
  rec: {
    id?: string;
    region: string | null;
    nt: string | null;
    pre: number;
    post: number;
  },
  maxLog: number,
  ri = 0
): [number, number, number] => {
  if (mode === 'id') return regionColor(rec.id ? hashID(rec.id) : ri);
  if (mode === 'nt') {
    const c = rec.nt ? NT_COLORS[rec.nt] : undefined;
    return c ?? UNKNOWN;
  }
  if (mode === 'count') {
    const t = Math.log1p(rec.pre + rec.post) / maxLog;
    return countColor(t);
  }
  if (rec.region) {
    const i = meta.regions.indexOf(rec.region);
    return i >= 0 ? regionColor(i) : UNKNOWN;
  }
  return UNKNOWN;
};

const NeuronExplorerView: FC<{ className?: string }> = ({ className }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<ColorMode>('id');
  const [showOverview, setShowOverview] = useState(true);
  const [hiddenRegions, setHiddenRegions] = useState<ReadonlySet<string>>(
    new Set()
  );
  const [selected, setSelected] = useState<NeuronRow | null>(null);
  const [query, setQuery] = useState('');
  const [panelOpen, setPanelOpen] = useState(true);
  const [tab, setTab] = useState<'neurons' | 'regions'>('neurons');
  const listRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ start: 0, count: 24 });

  // three.js objects live in refs; React state only mirrors UI choices.
  const sceneRef = useRef<{
    overview: Points;
    detail: Points;
    overviewColors: Float32Array;
    detailColors: Float32Array;
    maxLog: number;
    controls: OrbitControls;
    camera: PerspectiveCamera;
  } | null>(null);

  // ---------- load data + build scene ----------
  useEffect(() => {
    let cancelled = false;
    let renderer: WebGLRenderer | null = null;
    let raf = 0;

    const el0 = containerRef.current;
    const build = async () => {
      const data = await loadNeuronData();
      if (cancelled || !el0) return;
      const { meta, overview, cloud } = data;
      setLoaded({ meta, overview, cloudPos: cloud.pos });

      const el = el0;
      const scene = new Scene();
      const camera = new PerspectiveCamera(
        50,
        el.clientWidth / el.clientHeight,
        1,
        1e8
      );
      const min = meta.bbox.min;
      const max = meta.bbox.max;
      const center = new Vector3(
        (min[0] + max[0]) / 2,
        (min[1] + max[1]) / 2,
        (min[2] + max[2]) / 2
      );
      const radius = Math.max(
        max[0] - min[0],
        max[1] - min[1],
        max[2] - min[2]
      );
      camera.position.set(
        center.x + radius * 0.9,
        center.y + radius * 0.55,
        center.z + radius * 0.9
      );
      camera.lookAt(center);

      renderer = new WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(el.clientWidth, el.clientHeight);
      el.appendChild(renderer.domElement);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.copy(center);
      controls.enableDamping = true;

      // overview: one centroid per proofread neuron
      const ovGeo = new BufferGeometry();
      ovGeo.setAttribute('position', new BufferAttribute(overview.pos, 3));
      const ovColors = new Float32Array(overview.pos.length);
      ovGeo.setAttribute('color', new BufferAttribute(ovColors, 3));
      const dotMap = dotTexture();
      const ovMat = new PointsMaterial({
        size: radius / 150,
        map: dotMap,
        vertexColors: true,
        transparent: true,
        opacity: 0.5,
        sizeAttenuation: true,
        depthWrite: false,
      });
      const ovPts = new Points(ovGeo, ovMat);
      scene.add(ovPts);

      // detail: sampled synapse clouds for the top neurons
      const detGeo = new BufferGeometry();
      detGeo.setAttribute('position', new BufferAttribute(cloud.pos, 3));
      const detColors = new Float32Array((cloud.pos.length / 3) * 4);
      detGeo.setAttribute('color', new BufferAttribute(detColors, 4));
      const detMat = new PointsMaterial({
        size: radius / 240,
        map: dotMap,
        alphaTest: 0.2,
        vertexColors: true,
        transparent: true,
        opacity: 0.6,
        sizeAttenuation: true,
        depthWrite: false,
      });
      const detPts = new Points(detGeo, detMat);
      detPts.renderOrder = 1;
      scene.add(detPts);

      // log-count range over ALL neurons so 'count' colors compare fairly
      let maxLog = 1;
      for (let i = 0; i < overview.pre.length; i++) {
        const v = Math.log1p(overview.pre[i] + overview.post[i]);
        if (v > maxLog) maxLog = v;
      }
      sceneRef.current = {
        overview: ovPts,
        detail: detPts,
        overviewColors: ovColors,
        detailColors: detColors,
        maxLog,
        controls,
        camera,
      };

      const loop = () => {
        raf = requestAnimationFrame(loop);
        controls.update();
        renderer!.render(scene, camera);
      };
      loop();

      const ro = new ResizeObserver(() => {
        const w = el.clientWidth;
        const h = el.clientHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer!.setSize(w, h);
      });
      ro.observe(el);
      (el as HTMLDivElement & { __cleanup?: () => void }).__cleanup = () => {
        ro.disconnect();
        controls.dispose();
        ovGeo.dispose();
        ovMat.dispose();
        detGeo.dispose();
        detMat.dispose();
        renderer!.dispose();
        renderer!.domElement.remove();
      };
    };

    build().catch((e) => {
      if (!cancelled) setError(String(e));
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      (
        el0 as (HTMLDivElement & { __cleanup?: () => void }) | null
      )?.__cleanup?.();
      sceneRef.current = null;
    };
  }, []);

  // arrow-key orbit while the pointer is over the canvas
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let hot = false;
    const enter = () => {
      hot = true;
    };
    const leave = () => {
      hot = false;
    };
    el.addEventListener('pointerenter', enter);
    el.addEventListener('pointerleave', leave);

    const onKey = (e: KeyboardEvent) => {
      if (!hot) return;
      const s = sceneRef.current;
      if (!s) return;
      const step = e.shiftKey ? 0.3 : 0.12;
      const off = s.camera.position.clone().sub(s.controls.target);
      const sph = new Spherical().setFromVector3(off);
      if (e.key === 'ArrowLeft') sph.theta += step;
      else if (e.key === 'ArrowRight') sph.theta -= step;
      else if (e.key === 'ArrowUp') sph.phi = Math.max(0.05, sph.phi - step);
      else if (e.key === 'ArrowDown')
        sph.phi = Math.min(Math.PI - 0.05, sph.phi + step);
      else return;
      e.preventDefault();
      off.setFromSpherical(sph);
      s.camera.position.copy(s.controls.target).add(off);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      el.removeEventListener('pointerenter', enter);
      el.removeEventListener('pointerleave', leave);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // ---------- repaint helpers ----------
  const repaintOverview = (m: Loaded, modeNow: ColorMode) => {
    const s = sceneRef.current;
    if (!s) return;
    const { pos, region, nt, pre, post } = m.overview;
    const n = region.length;
    const colors = s.overviewColors;
    for (let i = 0; i < n; i++) {
      const finite =
        Number.isFinite(pos[i * 3]) &&
        Number.isFinite(pos[i * 3 + 1]) &&
        Number.isFinite(pos[i * 3 + 2]);
      let c: [number, number, number] = UNKNOWN;
      if (finite) {
        if (modeNow === 'id') {
          c = regionColor(m.overview.idhash[i]);
        } else if (modeNow === 'nt') {
          const name = nt[i] < m.meta.nts.length ? m.meta.nts[nt[i]] : null;
          c = (name && NT_COLORS[name]) || UNKNOWN;
        } else if (modeNow === 'count') {
          c = countColor(Math.log1p(pre[i] + post[i]) / s.maxLog);
        } else {
          const ri = region[i];
          c =
            ri < 255 && ri < m.meta.regions.length ? regionColor(ri) : UNKNOWN;
        }
      }
      colors[i * 3] = c[0];
      colors[i * 3 + 1] = c[1];
      colors[i * 3 + 2] = c[2];
    }
    (s.overview.geometry.getAttribute('color') as BufferAttribute).needsUpdate =
      true;
  };

  const repaintDetail = (
    m: Loaded,
    modeNow: ColorMode,
    hidRegions: ReadonlySet<string>,
    sel: number | null
  ) => {
    const s = sceneRef.current;
    if (!s) return;
    const colors = s.detailColors;
    const npts = colors.length / 4;
    const records = m.meta.neurons;
    for (let r = 0; r < records.length; r++) {
      const rec = records[r];
      const isHidden = rec.region != null && hidRegions.has(rec.region);
      const isSel = r === sel;
      const c = baseColor(modeNow, m.meta, rec, s.maxLog, r);
      // selection pops to white-hot; hidden collapses to alpha 0
      const mul = isSel ? 1.6 : 1;
      const alpha = isHidden ? 0 : isSel ? 1 : 0.85;
      for (let i = rec.offset; i < rec.offset + rec.count && i < npts; i++) {
        colors[i * 4] = Math.min(1, c[0] * mul + (isSel ? 0.35 : 0));
        colors[i * 4 + 1] = Math.min(1, c[1] * mul + (isSel ? 0.35 : 0));
        colors[i * 4 + 2] = Math.min(1, c[2] * mul + (isSel ? 0.35 : 0));
        colors[i * 4 + 3] = alpha;
      }
    }
    (s.detail.geometry.getAttribute('color') as BufferAttribute).needsUpdate =
      true;
  };

  useEffect(() => {
    if (loaded && sceneRef.current) {
      repaintOverview(loaded, mode);
      repaintDetail(
        loaded,
        mode,
        hiddenRegions,
        selected && selected.ri >= 0 ? selected.ri : null
      );
      sceneRef.current.overview.visible = showOverview;
    }
  }, [mode, hiddenRegions, selected, showOverview, loaded]);

  // ---------- UI state helpers ----------
  const records = useMemo(() => loaded?.meta.neurons ?? [], [loaded]);

  // every proofread neuron; ri >= 0 marks the ones with synapse clouds
  const rows = useMemo<NeuronRow[]>(() => {
    if (!loaded) return [];
    const { meta, overview } = loaded;
    const riOf = new Map<string, number>();
    meta.neurons.forEach((r, i) => riOf.set(r.id, i));
    const out: NeuronRow[] = new Array(overview.ids.length);
    for (let i = 0; i < overview.ids.length; i++) {
      const ri = riOf.get(overview.ids[i]) ?? -1;
      const reg = overview.region[i];
      const ntI = overview.nt[i];
      out[i] = {
        id: overview.ids[i],
        region:
          reg < 255 && reg < meta.regions.length ? meta.regions[reg] : null,
        nt: ntI < 255 && ntI < meta.nts.length ? meta.nts[ntI] : null,
        pre: overview.pre[i],
        post: overview.post[i],
        ri,
      };
    }
    out.sort((a, b) => b.pre + b.post - (a.pre + a.post));
    return out;
  }, [loaded]);

  const maxLog = useMemo(() => {
    if (!loaded) return 1;
    let m = 1;
    const { pre, post } = loaded.overview;
    for (let i = 0; i < pre.length; i++) {
      const v = Math.log1p(pre[i] + post[i]);
      if (v > m) m = v;
    }
    return m;
  }, [loaded]);
  const filtered = query ? rows.filter((r) => r.id.includes(query)) : rows;

  // virtualization: measure the list viewport once mounted, then track scroll
  useEffect(() => {
    const el = listRef.current;
    if (el) {
      setView((v) => ({
        ...v,
        count: Math.ceil(el.clientHeight / ROW_H) + 6,
      }));
    }
  }, [loaded, panelOpen]);

  const onListScroll = (e: UIEvent<HTMLDivElement>) => {
    const start = Math.max(
      0,
      Math.floor(e.currentTarget.scrollTop / ROW_H) - 3
    );
    setView((v) => (v.start === start ? v : { ...v, start }));
  };

  const toggleRegion = (name: string) => {
    setHiddenRegions((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  // isolate = hide every region except the selected neuron's
  const isolate = () => {
    if (!selected?.region) return;
    setHiddenRegions(
      new Set(loaded!.meta.regions.filter((r) => r !== selected.region))
    );
  };

  // region -> cloud-neuron count, for the groups tab
  const regionGroups = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of records) {
      if (r.region) map.set(r.region, (map.get(r.region) ?? 0) + 1);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [records]);

  return (
    <div className={className ?? 'relative h-full w-full'}>
      <div id="neuron-canvas" ref={containerRef} className="absolute inset-0" />

      {error && (
        <div
          id="neuron-error"
          className="absolute inset-0 flex items-center justify-center">
          <p className="text-error text-sm">{error}</p>
        </div>
      )}
      {!loaded && !error && (
        <div
          id="neuron-loading"
          className="absolute inset-0 flex items-center justify-center">
          <span className="loading loading-spinner loading-lg text-primary" />
        </div>
      )}

      {loaded && (
        <>
          {/* control panel */}
          {panelOpen ? (
            <div
              id="neuron-panel"
              className="card border-base-300 bg-base-100/90 absolute top-3 right-3 flex max-h-[calc(100%-1.5rem)] w-72 flex-col rounded-xl border shadow-lg backdrop-blur">
              <div className="flex items-center justify-between px-3 pt-3 pb-2">
                <span className="text-xs font-semibold tracking-wide uppercase">
                  FlyWire · {loaded.meta.neurons_total.toLocaleString()} neurons
                </span>
                <button
                  className="btn btn-ghost btn-xs btn-square"
                  onClick={() => setPanelOpen(false)}
                  title="Hide panel">
                  <PiSidebarSimple className="h-4 w-4" />
                </button>
              </div>

              <div className="tabs tabs-border mx-3 mb-2 w-[calc(100%-1.5rem)]">
                {(
                  [
                    ['neurons', 'Neurons'],
                    ['regions', 'Regions'],
                  ] as const
                ).map(([t, label]) => (
                  <button
                    key={t}
                    role="tab"
                    className={`tab tab-xs flex-1 justify-center ${tab === t ? 'tab-active' : ''}`}
                    onClick={() => setTab(t)}>
                    {label}
                  </button>
                ))}
              </div>

              {tab === 'neurons' && (
                <>
                  <div className="mx-3 mb-1.5 grid grid-cols-4 gap-1.5">
                    {(['id', 'region', 'nt', 'count'] as const).map((m) => (
                      <button
                        key={m}
                        className={`btn btn-xs ${mode === m ? 'btn-primary' : 'btn-ghost'}`}
                        onClick={() => setMode(m)}>
                        {m === 'id'
                          ? 'Neuron'
                          : m === 'nt'
                            ? 'Type'
                            : m === 'count'
                              ? 'Count'
                              : 'Region'}
                      </button>
                    ))}
                  </div>

                  <label className="label cursor-pointer justify-start gap-2 px-3 py-1.5">
                    <input
                      type="checkbox"
                      className="checkbox checkbox-xs"
                      checked={showOverview}
                      onChange={(e) => setShowOverview(e.target.checked)}
                    />
                    <span className="label-text text-xs">
                      All neuron centroids
                    </span>
                  </label>

                  <div className="mt-1 px-3 pb-1.5">
                    <input
                      type="search"
                      placeholder="Search root ID…"
                      className="input input-bordered input-xs w-full"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </div>
                </>
              )}

              {tab === 'regions' && (
                <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-2">
                  <div className="flex items-center justify-between px-1.5 pt-1 pb-1.5">
                    <span className="text-base-content/50 text-[10px]">
                      {hiddenRegions.size} of {regionGroups.length} hidden
                    </span>
                    <div className="flex gap-1">
                      <button
                        className="btn btn-ghost btn-xs"
                        onClick={() => setHiddenRegions(new Set())}>
                        Show all
                      </button>
                      <button
                        className="btn btn-ghost btn-xs"
                        onClick={() =>
                          setHiddenRegions(
                            new Set(regionGroups.map(([n]) => n))
                          )
                        }>
                        Hide all
                      </button>
                    </div>
                  </div>
                  {regionGroups.map(([name, count]) => {
                    const isHidden = hiddenRegions.has(name);
                    const ci = loaded.meta.regions.indexOf(name);
                    const c = ci >= 0 ? regionColor(ci) : UNKNOWN;
                    return (
                      <div
                        key={name}
                        className="flex items-center gap-2 rounded-lg px-1.5 py-1.5">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{
                            background: `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`,
                            opacity: isHidden ? 0.25 : 1,
                          }}
                        />
                        <span className="min-w-0 flex-1 truncate text-xs">
                          {name}
                        </span>
                        <span className="text-base-content/40 text-[10px]">
                          {count}
                        </span>
                        <button
                          className="btn btn-ghost btn-xs btn-square shrink-0"
                          onClick={() => toggleRegion(name)}
                          title={isHidden ? 'Show region' : 'Hide region'}>
                          {isHidden ? (
                            <PiEyeSlash className="h-3.5 w-3.5" />
                          ) : (
                            <PiEye className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {tab === 'neurons' &&
                (filtered.length === 0 ? (
                  <div className="text-base-content/50 flex-1 px-3 py-2 text-xs">
                    No neurons match.
                  </div>
                ) : (
                  <div
                    ref={listRef}
                    onScroll={onListScroll}
                    className="relative min-h-0 flex-1 overflow-y-auto px-1 pb-2">
                    <div
                      className="relative"
                      style={{ height: filtered.length * ROW_H }}>
                      {filtered
                        .slice(view.start, view.start + view.count)
                        .map((row, k) => {
                          const isSel = row === selected;
                          const isHidden =
                            row.region != null && hiddenRegions.has(row.region);
                          const c = baseColor(
                            mode,
                            loaded.meta,
                            row,
                            maxLog,
                            row.ri
                          );
                          return (
                            <div
                              key={row.id}
                              className={`absolute right-1 left-1 flex items-center gap-2 rounded-lg px-1.5 ${isSel ? 'bg-primary/15' : ''}`}
                              style={{
                                top: (view.start + k) * ROW_H,
                                height: ROW_H,
                              }}>
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{
                                  background: `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`,
                                  opacity: isHidden ? 0.25 : 1,
                                  boxShadow:
                                    row.ri < 0
                                      ? 'inset 0 0 0 1px rgba(128,128,128,0.6)'
                                      : undefined,
                                }}
                                title={
                                  row.ri >= 0
                                    ? 'has synapse cloud'
                                    : 'centroid only'
                                }
                              />
                              <button
                                className="min-w-0 flex-1 text-left"
                                onClick={() => setSelected(isSel ? null : row)}
                                title={`${row.id} — ${row.pre.toLocaleString()} pre / ${row.post.toLocaleString()} post synapses`}>
                                <span className="block truncate font-mono text-[11px]">
                                  {row.id.slice(-9)}
                                </span>
                                <span className="text-base-content/50 block truncate text-[10px]">
                                  {row.region ?? '—'}
                                  {row.nt ? ` · ${row.nt}` : ''}
                                </span>
                              </button>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                ))}

              {tab === 'neurons' && (
                <div className="border-base-300 mx-3 mt-2 border-t px-1 pt-2 pb-1">
                  {mode === 'region' && (
                    <div className="flex flex-wrap gap-x-3 gap-y-1">
                      {regionGroups.slice(0, 8).map(([name]) => {
                        const ci = loaded.meta.regions.indexOf(name);
                        const c = ci >= 0 ? regionColor(ci) : UNKNOWN;
                        return (
                          <span
                            key={name}
                            className="text-base-content/60 flex items-center gap-1 text-[10px]">
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{
                                background: `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`,
                              }}
                            />
                            {name}
                          </span>
                        );
                      })}
                      {regionGroups.length > 8 && (
                        <span className="text-base-content/40 text-[10px]">
                          +{regionGroups.length - 8} more
                        </span>
                      )}
                    </div>
                  )}
                  {mode === 'nt' && (
                    <div className="flex flex-wrap gap-x-3 gap-y-1">
                      {loaded.meta.nts.map((name) => {
                        const c = NT_COLORS[name] ?? UNKNOWN;
                        return (
                          <span
                            key={name}
                            className="text-base-content/60 flex items-center gap-1 text-[10px]">
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{
                                background: `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`,
                              }}
                            />
                            {name}
                          </span>
                        );
                      })}
                    </div>
                  )}
                  {mode === 'count' && (
                    <div className="flex items-center gap-2">
                      <div
                        className="h-1.5 w-24 rounded-full"
                        style={{
                          background:
                            'linear-gradient(90deg, rgb(38,89,230), rgb(51,204,230), rgb(242,217,51), rgb(242,51,38))',
                        }}
                      />
                      <span className="text-base-content/50 text-[10px]">
                        few → many synapses
                      </span>
                    </div>
                  )}
                  {mode === 'id' && (
                    <span className="text-base-content/50 text-[10px]">
                      unique color per neuron
                    </span>
                  )}
                </div>
              )}

              <div className="border-base-300 text-base-content/50 flex items-center justify-between border-t px-3 py-1.5 text-[10px]">
                <span>
                  {tab === 'neurons'
                    ? `${filtered.length.toLocaleString()} neurons`
                    : `${regionGroups.length} regions`}
                </span>
                {hiddenRegions.size > 0 && (
                  <button
                    className="link link-hover"
                    onClick={() => setHiddenRegions(new Set())}>
                    show all ({hiddenRegions.size} hidden)
                  </button>
                )}
              </div>
            </div>
          ) : (
            <button
              id="neuron-panel"
              className="btn btn-neutral btn-sm absolute top-3 right-3 shadow-lg"
              onClick={() => setPanelOpen(true)}
              title="Show neuron panel">
              <PiSidebarSimple className="h-4 w-4" /> Neurons
            </button>
          )}

          {/* selection info */}
          {selected && (
            <div
              id="neuron-info"
              className="card border-base-300 bg-base-100/90 absolute top-3 left-3 w-64 rounded-xl border p-3 shadow-lg backdrop-blur">
              <div className="mb-1 flex items-start justify-between gap-2">
                <code className="text-xs break-all">{selected.id}</code>
                <button
                  className="btn btn-ghost btn-xs btn-square"
                  onClick={() => setSelected(null)}>
                  <PiX className="h-3.5 w-3.5" />
                </button>
              </div>
              <dl className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px]">
                <dt className="text-base-content/50">Region</dt>
                <dd>{selected.region ?? '—'}</dd>
                <dt className="text-base-content/50">Type (NT)</dt>
                <dd>{selected.nt ?? '—'}</dd>
                <dt className="text-base-content/50">Pre / Post</dt>
                <dd>
                  {selected.pre.toLocaleString()} /{' '}
                  {selected.post.toLocaleString()}
                </dd>
                <dt className="text-base-content/50">Synapses</dt>
                <dd>
                  {selected.ri >= 0
                    ? records[selected.ri].count.toLocaleString() + ' pts'
                    : '—'}
                </dd>
              </dl>
              <div className="mt-2 flex gap-1">
                <button
                  className="btn btn-xs btn-neutral flex-1"
                  onClick={isolate}>
                  Isolate
                </button>
                {selected.region && (
                  <button
                    className="btn btn-xs btn-ghost"
                    onClick={() => toggleRegion(selected.region!)}>
                    {hiddenRegions.has(selected.region) ? 'Show' : 'Hide'}
                  </button>
                )}
              </div>
            </div>
          )}

          <p
            id="neuron-hint"
            className="text-base-content/40 pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 font-mono text-xs">
            drag to orbit · arrows to orbit · scroll to zoom · click a neuron to
            inspect
          </p>
        </>
      )}
    </div>
  );
};

export default NeuronExplorerView;
