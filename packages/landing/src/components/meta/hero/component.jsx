import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { getHeroData } from '@/lib/meta/decode.js';
import {
  VS,
  FS,
  VS_DIG,
  FS_DIG,
  VS_OCC,
  FS_OCC,
  VS_LIT,
  FS_LIT,
  DUR,
} from './glsl.js';
import {
  STILL_T,
  clamp,
  heroState,
  makeBore,
  makeCamFor,
  digitCount,
} from './timeline.js';
import { getHeroBuffers } from './buffers.js';

/**
 * @param {{ className?: string, frozenT?: number, layers?: string[] }} props
 *   frozenT renders one static frame at timeline t; layers masks render passes
 *   ('occ' | 'dig' | 'pts' | 'lit') for the /hero/* seek pages.
 */
export default function HeroConstellation({
  className = 'absolute inset-0',
  frozenT = null,
  layers = null,
}) {
  const ref = useRef(null);

  useEffect(() => {
    const mount = ref.current;
    const D = getHeroData();
    if (!mount || !D) return;

    const canvas = document.createElement('canvas');
    canvas.id = 'hero-canvas';
    canvas.style.cssText = 'display:block;width:100%;height:100%';
    mount.appendChild(canvas);

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      depth: true,
      powerPreference: 'high-performance',
    });
    renderer.setClearColor(0x000000, 1);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(); // shaders compute their own clip position
    const reduced =
      !!window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // frozenT: render a single frame at timeline time t (the /hero/* seek pages);
    // layers: optional render-layer mask ('occ' | 'dig' | 'pts' | 'lit')
    const freeze =
      frozenT != null
        ? ((frozenT % DUR) + DUR) % DUR
        : reduced
          ? STILL_T
          : null;
    const layerSet = layers ? new Set(layers) : null;

    try {
      const B = getHeroBuffers(D),
        bore = makeBore(D);

      const FRAME = [
          D.frame[0],
          D.frame[1],
          D.frame[2] + 0.1 * D.frame[3],
          D.frame[3],
        ],
        BRAIN = D.brain
          ? [D.brain[0], D.brain[1], D.brain[2] + 0.07 * D.brain[3], D.brain[3]]
          : D.frame,
        camFor = makeCamFor(FRAME, BRAIN);

      // ---- materials ----
      const mkUniforms = (extra = {}) => ({
        uView: { value: new THREE.Matrix4() },
        uProj: { value: new THREE.Matrix4() },
        ...extra,
      });
      const ptBase = {
        transparent: true,
        depthWrite: false,
        depthTest: true,
        depthFunc: THREE.LessEqualDepth,
      };

      const occMat = new THREE.ShaderMaterial({
        vertexShader: VS_OCC,
        fragmentShader: FS_OCC,
        uniforms: mkUniforms({
          uFt: { value: 0 },
          uFon: { value: 0 },
          uScan: { value: 0 },
          uFr: { value: B.fr },
          uFq: { value: B.fq },
        }),
      });
      const occMesh = new THREE.Mesh(B.occGeom, occMat);
      occMesh.frustumCulled = false;
      occMesh.renderOrder = 0;
      scene.add(occMesh);

      const digMat = new THREE.ShaderMaterial({
        ...ptBase,
        vertexShader: VS_DIG,
        fragmentShader: FS_DIG,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: mkUniforms({
          uPx: { value: 1 },
          uGlyph: { value: 1 },
          uMinPx: { value: 5 },
          uT: { value: 0 },
          uCount: { value: 0 },
          uDim: { value: 0 },
          uIeeg: { value: 0 },
          uBz: { value: 1 },
          uDigits: { value: 1 },
          uIe: { value: B.ie },
          uInk: { value: [0, 0, 0, 0] },
          uPart: { value: [0, 0] },
          uFt: { value: 0 },
          uFon: { value: 0 },
          uScan: { value: 0 },
          uFr: { value: B.fr },
          uFq: { value: B.fq },
        }),
      });
      const digPts = new THREE.Points(B.digGeom, digMat);
      digPts.frustumCulled = false;
      digPts.renderOrder = 1;
      scene.add(digPts);

      const ppMat = new THREE.ShaderMaterial({
        ...ptBase,
        vertexShader: VS,
        fragmentShader: FS,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        uniforms: mkUniforms({
          uC: { value: new THREE.Vector3(...D.centre) },
          uProg: { value: 1 },
          uTA: { value: 0 },
          uTB: { value: 0 },
          uT: { value: 0 },
          uPx: { value: 1 },
          uFocus: { value: 1 },
          uDof: { value: 0 },
          uMinPx: { value: 1 },
          uSizeK: { value: 1 },
          uGlyphPx: { value: 1 },
          uGlyphMin: { value: 5 },
          uNeck: { value: new THREE.Vector2(...D.neck) },
          uSwirl: { value: new THREE.Vector2(0, 1) },
          uBore: { value: new THREE.Vector3(0, 0, 0) },
          uVox: { value: 0 },
          uFade: { value: 0 },
          uCol: { value: B.col },
          uAux: { value: B.aux },
          uGain: { value: B.gain },
        }),
      });
      const ppPts = new THREE.Points(B.selfG[0], ppMat);
      ppPts.frustumCulled = false;
      ppPts.renderOrder = 2;
      scene.add(ppPts);

      const litMat = new THREE.ShaderMaterial({
        ...ptBase,
        vertexShader: VS_LIT,
        fragmentShader: FS_LIT,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        uniforms: mkUniforms({
          uPx: { value: 1 },
          uL: { value: 0 },
          uOn: { value: 0 },
          uMinPx: { value: 1 },
          uSizeK: { value: 1 },
        }),
      });
      const litPts = new THREE.Points(B.litGeom, litMat);
      litPts.frustumCulled = false;
      litPts.renderOrder = 3;
      litPts.visible = false;
      scene.add(litPts);

      const maxPt =
        renderer
          .getContext()
          .getParameter(renderer.getContext().ALIASED_POINT_SIZE_RANGE)[1] ||
        64;

      const viewM = new THREE.Matrix4(),
        projM = new THREE.Matrix4();
      let W = 2,
        H = 2,
        dpr = 1;

      // head/face occluder (occMesh): solid shape the point cloud renders behind
      function drawHead(bo, viewM, projM) {
        occMat.uniforms.uView.value.copy(viewM);
        occMat.uniforms.uProj.value.copy(projM);
        occMat.uniforms.uFt.value = bo.ft;
        occMat.uniforms.uFon.value = bo.fon;
        occMat.uniforms.uScan.value = bo.top;
      }

      // ---- point cloud: one Points object morphing through 7 formations ----
      // D.forms order: 0 open, 1 EEG, 2 MEG, 3 iEEG, 4 fMRI, 5 fNIRS, 6 mix.
      // Each modality below owns one formation slot; morphs blend a→b in-shader.
      function drawCloud(a, b, ph, tt, bo, glyphMm, cam, viewM, projM) {
        const { side, radius, dist, uPx } = cam;
        const gi = a === b ? B.selfG[a] : B.nextG[a];
        if (ppPts.geometry !== gi) ppPts.geometry = gi;
        const u = ppMat.uniforms;
        u.uView.value.copy(viewM);
        u.uProj.value.copy(projM);
        u.uProg.value = ph.p;
        u.uSwirl.value.set(
          ph.b === 6 ? 0.9 : ph.a === 0 && ph.b === 1 ? -0.7 : 0,
          ph.b === 6 ? 0.3 : ph.a === 0 && ph.b === 1 ? 0.35 : 1.0
        );
        u.uVox.value = bo.vox;
        u.uTA.value = ph.ta;
        u.uTB.value = ph.tb;
        u.uT.value = tt;
        u.uPx.value = uPx;
        u.uFocus.value = dist - 0.4 * radius;
        u.uDof.value = 14 * dpr * (side / (760 * dpr));
        u.uMinPx.value = Math.min(maxPt, dpr < 1.5 ? 1.35 : 1.25 * dpr);
        u.uSizeK.value = 1 + 0.4 * clamp(2 - dpr, 0, 1);
        u.uGlyphPx.value = glyphMm;
        u.uGlyphMin.value = 5 * dpr;
        u.uBore.value.set(bo.z, bo.top, bo.glass);
        u.uFade.value = 0;
      }

      // holds draw their own formation; morphs are drawn by drawBrain below
      const drawOpen = (ph, c) =>
        drawCloud(0, 0, ph, c.tt, c.bo, c.glyphMm, c.cam, c.viewM, c.projM);
      const drawEEG = (ph, c) =>
        drawCloud(1, 1, ph, c.tt, c.bo, c.glyphMm, c.cam, c.viewM, c.projM);
      const drawMEG = (ph, c) =>
        drawCloud(2, 2, ph, c.tt, c.bo, c.glyphMm, c.cam, c.viewM, c.projM);
      const drawIEEG = (ph, c) =>
        drawCloud(3, 3, ph, c.tt, c.bo, c.glyphMm, c.cam, c.viewM, c.projM);
      const drawFMRI = (ph, c) =>
        drawCloud(4, 4, ph, c.tt, c.bo, c.glyphMm, c.cam, c.viewM, c.projM);
      const drawFNIRS = (ph, c) =>
        drawCloud(5, 5, ph, c.tt, c.bo, c.glyphMm, c.cam, c.viewM, c.projM);
      const drawMix = (ph, c) =>
        drawCloud(6, 6, ph, c.tt, c.bo, c.glyphMm, c.cam, c.viewM, c.projM);
      const MODALITY = [
        drawOpen,
        drawEEG,
        drawMEG,
        drawIEEG,
        drawFMRI,
        drawFNIRS,
        drawMix,
      ];

      function drawBrain(ph, c) {
        // hold: single formation → its modality function; morph: a→b blend
        if (ph.a === ph.b) return MODALITY[ph.a](ph, c);
        drawCloud(
          ph.a,
          ph.b,
          ph,
          c.tt,
          c.bo,
          c.glyphMm,
          c.cam,
          c.viewM,
          c.projM
        );
      }

      // digit glyph field (digPts): also carries the iEEG electrode glow
      // (uIe/uIeeg) and the fMRI merge ink (uInk/uPart)
      function drawDigits(bs, bo, tt, glyphMm, count, bd, uPx, viewM, projM) {
        digMat.uniforms.uView.value.copy(viewM);
        digMat.uniforms.uProj.value.copy(projM);
        digMat.uniforms.uPx.value = uPx;
        digMat.uniforms.uGlyph.value = glyphMm;
        digMat.uniforms.uMinPx.value = 5 * dpr;
        digMat.uniforms.uT.value = tt;
        digMat.uniforms.uCount.value = count;
        digMat.uniforms.uDim.value = bs.dim;
        digMat.uniforms.uDigits.value = bs.digits;
        digMat.uniforms.uIeeg.value = bs.ieeg;
        digMat.uniforms.uFt.value = bo.ft;
        digMat.uniforms.uFon.value = bo.fon;
        digMat.uniforms.uScan.value = bo.top;
        digMat.uniforms.uBz.value = bd;
        digMat.uniforms.uInk.value = [0, 0, 0, 0];
        digMat.uniforms.uPart.value = [0, 0];
        B.digGeom.setDrawRange(0, Math.min(B.dig.n, Math.ceil(count)));
      }

      // fNIRS light paths (litPts): source→detector arcs through the head
      function drawLightPaths(on, L, uPx, viewM, projM) {
        litMat.uniforms.uView.value.copy(viewM);
        litMat.uniforms.uProj.value.copy(projM);
        litMat.uniforms.uPx.value = uPx;
        litMat.uniforms.uL.value = L;
        litMat.uniforms.uOn.value = on;
        litMat.uniforms.uMinPx.value = Math.min(
          maxPt,
          dpr < 1.5 ? 1.35 : 1.25 * dpr
        );
        litMat.uniforms.uSizeK.value = 1 + 0.4 * clamp(2 - dpr, 0, 1);
        litPts.visible = on > 0.002;
      }

      function draw(t) {
        const S = heroState(freeze ?? t, bore),
          { ph, cam, bo, bs } = S,
          tt = S.t;
        const labelPx = Math.min(H * 0.12, 56 * dpr),
          { side, radius, dist, eye, view, proj, uPx } = camFor(cam, {
            w: W,
            h: H,
            labelPx,
          });
        viewM.fromArray(view);
        projM.fromArray(proj);

        drawHead(bo, viewM, projM);

        // digits
        const bd = Math.hypot(
          eye[0] - BRAIN[0],
          eye[1] - BRAIN[1],
          eye[2] - BRAIN[2]
        );
        const count = digitCount(uPx / bd, dpr, B.dig.rad);
        const glyphMm =
          B.dig.rad[0][1] *
          Math.sqrt(B.dig.rad[0][0] / Math.max(count, 1)) *
          0.84;
        drawDigits(bs, bo, tt, glyphMm, count, bd, uPx, viewM, projM);

        const ctx = {
          tt,
          bo,
          glyphMm,
          cam: { side, radius, dist, uPx },
          viewM,
          projM,
        };
        drawBrain(ph, ctx);

        drawLightPaths(S.light.on, S.light.L, uPx, viewM, projM);

        if (layerSet) {
          occMesh.visible = layerSet.has('occ');
          digPts.visible = layerSet.has('dig');
          ppPts.visible = layerSet.has('pts');
          litPts.visible = layerSet.has('lit') && litPts.visible;
        }
        renderer.render(scene, camera);
      }

      function resize() {
        const r = mount.getBoundingClientRect();
        dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = Math.max(1, Math.round(r.width)),
          h = Math.max(1, Math.round(r.height));
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
        W = w * dpr;
        H = h * dpr;
      }

      if (process.env.NODE_ENV !== 'production')
        window.__heroDebug = {
          scene,
          occMesh,
          digPts,
          ppPts,
          litPts,
          seek: (t) => ((clock = t % DUR), draw(clock)),
        };
      resize();
      draw(0);
      if (freeze != null) {
        draw(freeze);
        const ro = new ResizeObserver(() => (resize(), draw(freeze)));
        ro.observe(mount);
        return () => ro.disconnect();
      }

      let visible = true,
        onscreen = true,
        clock = 0,
        last = 0,
        raf = 0,
        dead = false;
      const loop = (now) => {
        raf = 0;
        if (dead || !(visible && onscreen)) return;
        const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
        last = now;
        clock = (clock + dt) % DUR;
        draw(clock);
        raf = requestAnimationFrame(loop);
      };
      const kick = () => {
        if (visible && onscreen && !raf && !dead) {
          last = 0;
          raf = requestAnimationFrame(loop);
        }
      };
      const ro = new ResizeObserver(() => {
        const was = [W, H];
        resize();
        if (W !== was[0] || H !== was[1]) draw(clock);
      });
      ro.observe(mount);
      const io = new IntersectionObserver((es) =>
        es.forEach((e) => ((onscreen = e.isIntersecting), kick()))
      );
      io.observe(mount);
      const onVis = () => ((visible = !document.hidden), kick());
      document.addEventListener('visibilitychange', onVis);

      return () => {
        dead = true;
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        document.removeEventListener('visibilitychange', onVis);
        scene.traverse((o) => {
          o.geometry?.dispose?.();
          o.material?.dispose?.();
        });
        renderer.dispose();
        canvas.remove();
      };
    } catch (e) {
      console.warn('hero: WebGL setup failed', e);
      canvas.remove();
      return;
    }
  }, []);

  return <div ref={ref} className={className ?? 'absolute inset-0'} />;
}
