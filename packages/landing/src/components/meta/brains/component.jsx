import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { brainShared, rowData, rotation, smooth } from './data.js';
import { VS_SURF, FS_SURF, VS_PT, FS_PT } from './glsl.js';

const FADE_MS = 450;

const blend = {
  transparent: true,
  depthTest: true,
  depthFunc: THREE.LessEqualDepth,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
};

/** @param {{ index: number, colour?: string }} props */
export default function BrainViewer({ index, colour = null }) {
  const ref = useRef(null);
  const applyRef = useRef(null);

  useEffect(() => {
    const mount = ref.current,
      S = brainShared();
    if (!mount || !S) return;
    const rows = S.B.rows || [];

    const canvas = document.createElement('canvas');
    canvas.id = `brain-viewer-${index}`;
    canvas.style.cssText =
      'display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab;user-select:none';
    mount.appendChild(canvas);
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      depth: true,
      powerPreference: 'high-performance',
    });
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(); // shaders compute clip position themselves
    const reduced =
      !!window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const surfMat = new THREE.ShaderMaterial({
      vertexShader: VS_SURF,
      fragmentShader: FS_SURF,
      uniforms: {
        R: { value: new THREE.Matrix3() },
        C: { value: new THREE.Vector3(...S.M.center) },
        S: { value: new THREE.Vector2(1, 1) },
        mx: { value: 1 },
        shell: { value: 0 },
      },
      ...blend,
    });
    const shellMat = new THREE.ShaderMaterial({
      vertexShader: VS_SURF,
      fragmentShader: FS_SURF,
      uniforms: {
        R: { value: new THREE.Matrix3() },
        C: { value: new THREE.Vector3(...S.M.center) },
        S: { value: new THREE.Vector2(1, 1) },
        mx: { value: 1 },
        shell: { value: 1 },
      },
      ...blend,
      depthWrite: false,
    });

    const colA = new Float32Array(S.nv * 4),
      colB = new Float32Array(S.nv * 4),
      shA = new Float32Array(S.shellNv * 4),
      shB = new Float32Array(S.shellNv * 4);
    const surfGeom = new THREE.BufferGeometry();
    surfGeom.setAttribute('p', new THREE.BufferAttribute(S.pos, 3));
    surfGeom.setAttribute('n', new THREE.BufferAttribute(S.nrm, 3));
    const colAAttr = new THREE.BufferAttribute(colA, 4),
      colBAttr = new THREE.BufferAttribute(colB, 4);
    surfGeom.setAttribute('c', colAAttr);
    surfGeom.setAttribute('c2', colBAttr);
    surfGeom.setIndex(new THREE.BufferAttribute(S.idx, 1));
    const shellGeom = new THREE.BufferGeometry();
    shellGeom.setAttribute('p', new THREE.BufferAttribute(S.shellPos, 3));
    shellGeom.setAttribute('n', new THREE.BufferAttribute(S.shellNrm, 3));
    const shAAttr = new THREE.BufferAttribute(shA, 4),
      shBAttr = new THREE.BufferAttribute(shB, 4);
    shellGeom.setAttribute('c', shAAttr);
    shellGeom.setAttribute('c2', shBAttr);
    shellGeom.setAttribute('e', new THREE.BufferAttribute(S.shellEdge, 1));
    shellGeom.setIndex(new THREE.BufferAttribute(S.shellIdx, 1));
    const surfMesh = new THREE.Mesh(surfGeom, surfMat),
      shellMesh = new THREE.Mesh(shellGeom, shellMat);
    surfMesh.frustumCulled = shellMesh.frustumCulled = false;
    surfMesh.renderOrder = 0;
    shellMesh.renderOrder = 1;
    scene.add(surfMesh, shellMesh);

    const mkPtMat = () =>
      new THREE.ShaderMaterial({
        vertexShader: VS_PT,
        fragmentShader: FS_PT,
        uniforms: {
          R: { value: new THREE.Matrix3() },
          C: { value: new THREE.Vector3(...S.M.center) },
          S: { value: new THREE.Vector2(1, 1) },
          px: { value: 1 },
          O: { value: new THREE.Vector3(...S.M.shell.center) },
          fade: { value: 0 },
          al: { value: 1 },
          sq: { value: 0 },
        },
        ...blend,
      });
    const mkPts = () => {
      const p = new THREE.Points(new THREE.BufferGeometry(), mkPtMat());
      p.frustumCulled = false;
      p.renderOrder = 2;
      p.visible = false;
      scene.add(p);
      return p;
    };
    const slotA = mkPts(),
      slotB = mkPts();

    // points geometry cache per row+colour
    const ptsCache = new Map();
    function ptsGeom(row, colour) {
      const key = `${rows.indexOf(row)}|${colour}`;
      if (ptsCache.has(key)) return ptsCache.get(key);
      const d = rowData(S, row, colour).pts;
      let g = null;
      if (d) {
        const n = d.n,
          pos = new Float32Array(n * 3),
          c = new Float32Array(n * 4),
          s = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          pos.set(d.data.subarray(i * 8, i * 8 + 3), i * 3);
          c.set(d.data.subarray(i * 8 + 3, i * 8 + 7), i * 4);
          s[i] = d.data[i * 8 + 7];
        }
        g = new THREE.BufferGeometry();
        g.setAttribute('p', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('c', new THREE.BufferAttribute(c, 4));
        g.setAttribute('s', new THREE.BufferAttribute(s, 1));
        // three.js skips draw when drawRange.count is Infinity and there is no 'position' attribute
        g.setDrawRange(0, n);
      }
      ptsCache.set(key, g);
      return g;
    }

    const inst = {
      row: null,
      colour: null,
      cur: null, // {obj, row, colour, tiles, sensors}
      prev: null,
      from: null, // {row, colour, t0}
      v: {
        yaw: 0,
        pitch: 0,
        sway: 0,
        phase: 0,
        touched: -1e9,
        dragging: false,
      },
      w: 0,
      h: 0,
      auto: !reduced,
    };

    function apply(index, colourOverride) {
      const row = rows[index];
      if (!row) return;
      const colour = colourOverride || row.colour;
      const changed = inst.row && (row !== inst.row || colour !== inst.colour);
      if (changed && !reduced)
        inst.from = {
          row: inst.row,
          colour: inst.colour,
          t0: performance.now(),
        };
      // surface colours: c = new, c2 = previous (or same when no fade)
      const d = rowData(S, row, colour);
      colA.set(d.col);
      colAAttr.needsUpdate = true;
      if (inst.from) {
        const p = rowData(S, inst.from.row, inst.from.colour);
        colB.set(p.col);
        if (p.shell) shB.set(p.shell);
        else shB.fill(0);
      } else {
        colB.set(colA);
        if (d.shell) shB.set(d.shell);
        else shB.fill(0);
      }
      colBAttr.needsUpdate = true;
      if (d.shell) {
        shA.set(d.shell);
        shAAttr.needsUpdate = true;
        shellMesh.visible = true;
      } else {
        shellMesh.visible = false;
      }
      // points: incoming geometry goes to the free slot
      const g = ptsGeom(row, colour),
        prevRow = inst.row,
        prevColour = inst.colour,
        outgoing = inst.cur ? inst.cur.obj : null,
        incoming = outgoing === slotA ? slotB : slotA;
      incoming.geometry = g || new THREE.BufferGeometry();
      incoming.visible = !!g;
      inst.cur = {
        obj: incoming,
        row,
        colour,
        tiles: row.device === 'meg',
        sensors: !!row.sensors,
      };
      if (changed && !reduced && outgoing && prevRow) {
        inst.prev = {
          obj: outgoing,
          row: prevRow,
          colour: prevColour,
          tiles: prevRow.device === 'meg',
          sensors: !!prevRow.sensors,
        };
      } else {
        inst.prev = null;
        if (outgoing) outgoing.visible = false;
      }
      const v0 = row.view || [0, 8];
      inst.v.yaw = v0[0];
      inst.v.pitch = v0[1];
      inst.v.sway = inst.v.phase = 0;
      inst.row = row;
      inst.colour = colour;
      kick();
    }

    const maxPt =
      renderer
        .getContext()
        .getParameter(renderer.getContext().ALIASED_POINT_SIZE_RANGE)[1] || 64;

    function draw() {
      if (
        !inst.w ||
        !inst.h ||
        renderer.getContext().isContextLost() ||
        !inst.row
      )
        return;
      const now = performance.now(),
        k = inst.from ? Math.min(1, (now - inst.from.t0) / FADE_MS) : 1,
        mx = smooth(k);
      if (inst.from && now - inst.from.t0 > FADE_MS + 50) {
        inst.from = null;
        inst.prev = null;
        const other = inst.cur.obj === slotA ? slotB : slotA;
        other.visible = false;
      }
      surfMat.uniforms.mx.value = mx;
      shellMat.uniforms.mx.value = mx;

      const Rm = rotation(inst.v.yaw + inst.v.sway, inst.v.pitch),
        [fx, fy] = [104, 96],
        px = Math.min(inst.w / (2 * fx), inst.h / (2 * fy)),
        Sc = new THREE.Vector2((2 * px) / inst.w, (2 * px) / inst.h),
        pxs = Math.min(px, maxPt / 12);
      for (const m of [surfMat, shellMat]) {
        m.uniforms.R.value.fromArray(Rm);
        m.uniforms.S.value.copy(Sc);
      }
      const setPt = (slot, al, fade, sq) => {
        const u = slot.material.uniforms;
        u.R.value.fromArray(Rm);
        u.S.value.copy(Sc);
        u.px.value = pxs * (sq ? 0.84 : 1);
        u.al.value = al;
        u.fade.value = fade ? 1 : 0;
        u.sq.value = sq ? 1 : 0;
        slot.material.depthWrite = k >= 1;
      };
      if (inst.cur) setPt(inst.cur.obj, mx, inst.cur.sensors, inst.cur.tiles);
      if (inst.prev)
        setPt(inst.prev.obj, 1 - mx, inst.prev.sensors, inst.prev.tiles);
      renderer.render(scene, camera);
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2),
        w = Math.round(canvas.clientWidth * dpr),
        h = Math.round(canvas.clientHeight * dpr);
      if (w === inst.w && h === inst.h) return;
      inst.w = canvas.width = w;
      inst.h = canvas.height = h;
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      kick();
    }

    let raf = 0,
      last = 0,
      dead = false;
    const tick = (t) => {
      raf = 0;
      if (dead || !inst.visible) return;
      const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
      last = t;
      const v = inst.v;
      if (!reduced && !v.dragging && t - v.touched > 2500) {
        v.phase += dt;
        v.sway = 22 * Math.sin((2 * Math.PI * v.phase) / 18);
      }
      draw();
      // auto-sway is perpetual (matches references/brain3d.js auto mode)
      if (!reduced) raf = raf || requestAnimationFrame(tick);
      else last = 0;
    };
    const kick = () => {
      if (!dead && inst.visible && !raf) {
        last = 0;
        raf = requestAnimationFrame(tick);
      }
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver((es) =>
      es.forEach((e) => {
        inst.visible = e.isIntersecting;
        if (inst.visible) {
          kick();
          draw();
        }
      })
    );
    io.observe(canvas);

    let px0 = 0,
      py0 = 0;
    const redraw = () => {
      inst.v.moved = true;
      kick();
    };
    const down = (e) => {
      const v = inst.v;
      v.dragging = true;
      v.yaw += v.sway;
      v.sway = v.phase = 0;
      v.touched = performance.now();
      px0 = e.clientX;
      py0 = e.clientY;
      canvas.style.cursor = 'grabbing';
      if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
      redraw();
    };
    const move = (e) => {
      if (!inst.v.dragging) return;
      const v = inst.v;
      v.yaw -= (e.clientX - px0) * 0.5;
      v.pitch = Math.max(-90, Math.min(90, v.pitch + (e.clientY - py0) * 0.5));
      v.touched = performance.now();
      px0 = e.clientX;
      py0 = e.clientY;
      redraw();
    };
    const up = () => {
      inst.v.dragging = false;
      inst.v.touched = performance.now();
      canvas.style.cursor = 'grab';
      redraw();
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) =>
      canvas.addEventListener(n, up)
    );

    applyRef.current = (index, colour) => apply(index, colour);
    apply(index, colour);
    resize();
    draw();
    if (process.env.NODE_ENV !== 'production') {
      window.__brainDebug = { inst, slotA, slotB, scene };
      (window.__brainAll = window.__brainAll || []).push({
        inst,
        slotA,
        slotB,
        scene,
        canvas,
      });
    }

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) =>
        canvas.removeEventListener(n, up)
      );
      scene.traverse((o) => {
        o.geometry?.dispose?.();
        o.material?.dispose?.();
      });
      renderer.dispose();
      canvas.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    applyRef.current?.(index, colour);
  }, [index, colour]);

  return <div ref={ref} className="brain-viewer" />;
}
