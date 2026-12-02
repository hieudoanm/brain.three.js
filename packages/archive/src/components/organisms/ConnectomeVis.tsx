'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { FC } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  FrontSide,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Spherical,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadOverview, regionColor } from '@/lib/neuron-data';
import type { NeuronMeta, OverviewNeuron } from '@/lib/neuron-data';
import { PiBrain } from 'react-icons/pi';

// Port of Meta's universal-brain renderer (brain3d.js) to three.js:
// per-point vec4 colors crossfade via a c/c2 attribute pair + uMix uniform,
// points use a shader superellipse falloff (no texture), and the data volume
// sits inside a fresnel-rim glass ellipsoid.

const POINTS_VERT = /* glsl */ `
attribute vec4 aColor;
attribute vec4 aColor2;
attribute float aSize;
uniform float uMix;
uniform float uPixelScale;
varying vec4 vColor;
void main() {
  vColor = mix(aColor2, aColor, uMix);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = min(aSize * uPixelScale / max(-mv.z, 1.0), 64.0);
  gl_Position = projectionMatrix * mv;
}
`;

const POINTS_FRAG = /* glsl */ `
precision mediump float;
varying vec4 vColor;
void main() {
  vec4 c = vColor;
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  float r = length(d);
  if (r > 1.0 || c.a < 0.01) discard;
  vec3 col = mix(c.rgb, c.rgb * 0.3, smoothstep(0.72, 0.9, r));
  float a = c.a * (1.0 - smoothstep(0.88, 1.0, r));
  gl_FragColor = vec4(col * a, a);
}
`;

const SHELL_VERT = /* glsl */ `
varying vec3 vN;
void main() {
  vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SHELL_FRAG = /* glsl */ `
precision mediump float;
varying vec3 vN;
void main() {
  if (vN.z < 0.0) discard;
  float rim = pow(1.0 - clamp(vN.z, 0.0, 1.0), 3.0);
  float a = 0.04 + 0.5 * rim;
  vec3 col = mix(vec3(0.45, 0.5, 0.62), vec3(0.85, 0.9, 1.0), rim);
  gl_FragColor = vec4(col * a, a);
}
`;

type RGB = [number, number, number];
const GRAY: RGB = [0.34, 0.36, 0.4];
const NONE_DIM: RGB = [0.3, 0.32, 0.36];

// Meta's ramp(): dark base -> colour -> bright highlight over t in [0,1]
function ramp(c: RGB, t: number): RGB {
  const lo = c.map((v) => v * 0.22 + 0.1) as RGB;
  const hi = c.map((v) => v + (1 - v) * 0.75) as RGB;
  const mix = (a: RGB, b: RGB, k: number): RGB => [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ];
  return t < 0.55 ? mix(lo, c, t / 0.55) : mix(c, hi, (t - 0.55) / 0.45);
}

interface Loaded {
  meta: NeuronMeta;
  overview: OverviewNeuron;
}

interface VisApi {
  setRow: (regionIdx: number | null) => void;
}

interface OrbitApi {
  nudge: (dx: number, dy: number) => void;
}

const FADE_MS = 450;
const TOP_REGIONS = 10;

const ConnectomeVis: FC<{ className?: string }> = ({ className }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<number | null>(null); // null = all
  const apiRef = useRef<VisApi | null>(null);
  const orbitRef = useRef<OrbitApi | null>(null);

  // region chips: All + top neuropils by neuron count
  const rows = useMemo(() => {
    if (!loaded) return [];
    const counts = new Map<number, number>();
    for (const r of loaded.overview.region) {
      if (r < 255) counts.set(r, (counts.get(r) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, TOP_REGIONS)
      .map(([idx, count]) => ({
        idx,
        name: loaded.meta.regions[idx] ?? `#${idx}`,
        count,
      }));
  }, [loaded]);

  useEffect(() => {
    const el0 = hostRef.current;
    if (!el0) return;
    let cancelled = false;
    let raf = 0;

    const build = async () => {
      const data = await loadOverview();
      if (cancelled) return;
      setLoaded(data);

      const { meta, overview } = data;
      const n = overview.pos.length / 3;

      // centre the connectome at the origin; shell ellipsoid = bbox radii
      const [bx0, by0, bz0] = meta.bbox.min;
      const [bx1, by1, bz1] = meta.bbox.max;
      const cx = (bx0 + bx1) / 2;
      const cy = (by0 + by1) / 2;
      const cz = (bz0 + bz1) / 2;
      const rx = Math.max((bx1 - bx0) / 2, 1);
      const ry = Math.max((by1 - by0) / 2, 1);
      const rz = Math.max((bz1 - bz0) / 2, 1);
      const radius = Math.max(rx, ry, rz);

      const pos = new Float32Array(n * 3);
      let maxLog = 1;
      for (let i = 0; i < n; i++) {
        pos[i * 3] = overview.pos[i * 3] - cx;
        pos[i * 3 + 1] = overview.pos[i * 3 + 1] - cy;
        pos[i * 3 + 2] = overview.pos[i * 3 + 2] - cz;
        const v = Math.log1p(overview.pre[i] + overview.post[i]);
        if (v > maxLog) maxLog = v;
      }

      // per-point size: hub neurons (more synapses) render larger
      const sizes = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const t = Math.log1p(overview.pre[i] + overview.post[i]) / maxLog;
        sizes[i] = radius * (0.006 + 0.014 * t);
      }

      const geo = new BufferGeometry();
      geo.setAttribute('position', new BufferAttribute(pos, 3));
      geo.setAttribute('aSize', new BufferAttribute(sizes, 1));
      const colorAttr = new BufferAttribute(new Float32Array(n * 4), 4);
      const color2Attr = new BufferAttribute(new Float32Array(n * 4), 4);
      geo.setAttribute('aColor', colorAttr);
      geo.setAttribute('aColor2', color2Attr);

      const reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)')
        .matches;

      // fill a color buffer for a given region selection
      const fill = (arr: Float32Array, sel: number | null) => {
        for (let i = 0; i < n; i++) {
          const ridx = overview.region[i];
          const h = (overview.idhash[i] % 1000) / 1000;
          const t = Math.min(
            1,
            Math.log1p(overview.pre[i] + overview.post[i]) / maxLog
          );
          let rgb: RGB;
          let a: number;
          if (sel === null) {
            const base = ridx < 255 ? regionColor(ridx) : GRAY;
            rgb = ramp(base, 0.3 + 0.55 * h + 0.35 * t);
            a = ridx < 255 ? 0.85 : 0.4;
          } else if (ridx === sel) {
            const base = regionColor(sel);
            const hot = ramp(base, 0.55 + 0.45 * h);
            rgb = [
              Math.min(1, hot[0] * 0.7 + 0.3),
              Math.min(1, hot[1] * 0.7 + 0.3),
              Math.min(1, hot[2] * 0.7 + 0.3),
            ];
            a = 1;
          } else {
            rgb = ridx < 255 ? NONE_DIM : GRAY;
            a = 0.14;
          }
          arr[i * 4] = rgb[0];
          arr[i * 4 + 1] = rgb[1];
          arr[i * 4 + 2] = rgb[2];
          arr[i * 4 + 3] = a;
        }
      };

      fill(colorAttr.array as Float32Array, null);
      colorAttr.needsUpdate = true;

      const pointsMat = new ShaderMaterial({
        vertexShader: POINTS_VERT,
        fragmentShader: POINTS_FRAG,
        uniforms: {
          uMix: { value: 1 },
          uPixelScale: { value: 1 },
        },
        transparent: true,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        side: FrontSide,
      });
      const points = new Points(geo, pointsMat);
      points.renderOrder = 1;

      // fresnel rim shell around the data volume
      const shellGeo = new SphereGeometry(1, 64, 48);
      const shellMat = new ShaderMaterial({
        vertexShader: SHELL_VERT,
        fragmentShader: SHELL_FRAG,
        uniforms: {},
        transparent: true,
        depthWrite: false,
        side: FrontSide,
      });
      const shell = new Mesh(shellGeo, shellMat);
      shell.scale.set(rx * 1.12, ry * 1.12, rz * 1.12);
      shell.renderOrder = 2;

      const scene = new Scene();
      scene.add(points);
      scene.add(shell);

      const camera = new PerspectiveCamera(40, 1, 1, 1e8);
      const dist = radius * 2.3;
      camera.position.set(0, 0, dist);

      const renderer = new WebGLRenderer({
        antialias: true,
        alpha: true,
      });
      renderer.setClearColor(0x000000, 0);
      el0.appendChild(renderer.domElement);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.autoRotate = !reduced;
      controls.autoRotateSpeed = 0.4;
      controls.addEventListener('start', () => {
        controls.autoRotate = false;
      });

      const el = el0 as HTMLDivElement & { __cleanup?: () => void };
      const ro = new ResizeObserver(() => {
        const w = el.clientWidth;
        const h = el.clientHeight;
        if (!w || !h) return; // hidden tab
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        pointsMat.uniforms.uPixelScale.value =
          h / (2 * Math.tan((camera.fov * Math.PI) / 360));
      });
      ro.observe(el);

      // crossfade state
      let fading = false;
      let fadeStart = 0;
      const setRow = (sel: number | null) => {
        // source colours = previous target; target = new selection
        (color2Attr.array as Float32Array).set(colorAttr.array as Float32Array);
        color2Attr.needsUpdate = true;
        fill(colorAttr.array as Float32Array, sel);
        colorAttr.needsUpdate = true;
        if (reduced) {
          pointsMat.uniforms.uMix.value = 1;
        } else {
          fading = true;
          fadeStart = performance.now();
          pointsMat.uniforms.uMix.value = 0;
        }
      };
      apiRef.current = { setRow };
      orbitRef.current = {
        nudge: (dx, dy) => {
          const off = camera.position.clone().sub(controls.target);
          const sph = new Spherical().setFromVector3(off);
          sph.theta += dx;
          sph.phi = Math.min(Math.PI - 0.05, Math.max(0.05, sph.phi + dy));
          off.setFromSpherical(sph);
          camera.position.copy(controls.target).add(off);
          controls.update();
        },
      };

      const tick = () => {
        raf = requestAnimationFrame(tick);
        if (fading) {
          const k = Math.min(1, (performance.now() - fadeStart) / FADE_MS);
          const s = k * k * (3 - 2 * k);
          pointsMat.uniforms.uMix.value = s;
          if (k >= 1) fading = false;
        }
        controls.update();
        renderer.render(scene, camera);
      };
      tick();
      if (reduced) {
        cancelAnimationFrame(raf);
        controls.update();
        renderer.render(scene, camera);
      }

      el.__cleanup = () => {
        ro.disconnect();
        cancelAnimationFrame(raf);
        controls.dispose();
        geo.dispose();
        pointsMat.dispose();
        shellGeo.dispose();
        shellMat.dispose();
        renderer.dispose();
        renderer.domElement.remove();
        apiRef.current = null;
        orbitRef.current = null;
      };
    };

    build().catch((e) => {
      if (!cancelled) setError(String(e));
    });

    return () => {
      cancelled = true;
      (
        el0 as (HTMLDivElement & { __cleanup?: () => void }) | null
      )?.__cleanup?.();
    };
  }, []);

  // arrow-key orbit while the pointer is over the canvas
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    let hot = false;
    const onKey = (e: KeyboardEvent) => {
      if (!hot) return;
      const step = e.shiftKey ? 0.3 : 0.12;
      let dx = 0;
      let dy = 0;
      if (e.key === 'ArrowLeft') dx = step;
      else if (e.key === 'ArrowRight') dx = -step;
      else if (e.key === 'ArrowUp') dy = -step;
      else if (e.key === 'ArrowDown') dy = step;
      else return;
      e.preventDefault();
      orbitRef.current?.nudge(dx, dy);
    };
    const enter = () => {
      hot = true;
    };
    const leave = () => {
      hot = false;
    };
    el.addEventListener('pointerenter', enter);
    el.addEventListener('pointerleave', leave);
    window.addEventListener('keydown', onKey);
    return () => {
      el.removeEventListener('pointerenter', enter);
      el.removeEventListener('pointerleave', leave);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const select = (idx: number | null) => {
    setActive(idx);
    apiRef.current?.setRow(idx);
  };

  return (
    <div ref={hostRef} className={className ?? 'absolute inset-0'}>
      {!loaded && !error && (
        <div
          id="vis-loading"
          className="absolute inset-0 flex items-center justify-center">
          <span className="loading loading-spinner loading-lg text-primary" />
        </div>
      )}
      {error && (
        <div
          id="vis-error"
          className="absolute inset-0 flex items-center justify-center">
          <p className="text-error text-sm">{error}</p>
        </div>
      )}

      {loaded && (
        <>
          <div
            id="vis-title"
            className="card border-base-300 bg-base-100/85 absolute top-3 left-3 rounded-xl border px-3 py-2 shadow backdrop-blur">
            <div className="flex items-center gap-2">
              <PiBrain className="text-primary h-4 w-4" />
              <span className="text-xs font-semibold tracking-wide uppercase">
                Connectome view
              </span>
            </div>
            <p className="text-base-content/60 mt-0.5 text-[11px]">
              {loaded.overview.ids.length.toLocaleString()} neurons ·{' '}
              {loaded.meta.regions.length} neuropils · crossfading regions
            </p>
          </div>

          <div
            id="vis-chips"
            className="border-base-300 bg-base-100/70 absolute bottom-3 left-1/2 flex max-w-[92%] -translate-x-1/2 gap-1.5 overflow-x-auto rounded-full border p-1.5 shadow backdrop-blur">
            <button
              className={`btn btn-xs shrink-0 rounded-full ${active === null ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => select(null)}>
              All
            </button>
            {rows.map((r) => {
              const c = regionColor(r.idx);
              const css = `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`;
              return (
                <button
                  key={r.idx}
                  className={`btn btn-xs shrink-0 gap-1.5 rounded-full ${active === r.idx ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => select(r.idx)}
                  title={`${r.name} — ${r.count.toLocaleString()} neurons`}>
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ background: css }}
                  />
                  {r.name}
                </button>
              );
            })}
          </div>

          <div
            id="vis-hint"
            className="text-base-content/40 absolute right-3 bottom-3 text-[10px]">
            drag to orbit · scroll to zoom · arrows orbit
          </div>
        </>
      )}
    </div>
  );
};

export default ConnectomeVis;
