import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { getHeroData } from '@/lib/meta/decode.js';
import { VS, FS, VS_OCC, FS_OCC, VS_DIG, FS_DIG, START, HOLD } from './glsl.js';
import {
  makeCamFor,
  digitCount,
  clamp,
  brainState,
  makeBore,
} from './timeline.js';
import { getHeroBuffers, ROLES } from './buffers.js';

// static preview frame: hold on the 'open' formation, fixed 3/4 camera
const CAM = {
  az: (-35 * Math.PI) / 180,
  el: (10 * Math.PI) / 180,
  b: 0,
};
// head card: plain silhouette — uFon=0 disables the fMRI BOLD patches
const HEAD_UNIFORMS = { uFt: 0, uFon: 0, uScan: 0 };

const ptBlend = {
  transparent: true,
  depthWrite: false,
  depthTest: true,
  depthFunc: THREE.LessEqualDepth,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneFactor,
};
const digBlend = {
  ...ptBlend,
  blendDst: THREE.OneMinusSrcAlphaFactor,
};

// zero the alpha of the given sensor roles so only those points draw
function roleColours(col, drop) {
  const c = col.slice();
  ROLES.forEach((r, i) => {
    if (drop.has(r)) c[i * 4 + 3] = 0;
  });
  return c;
}

/** @param {{ kind: 'brain' | 'head', label: string, form?: number, hideMeg?: boolean, only?: number[] }} props */
export default function LayerCard({
  kind,
  label,
  form = 2,
  hideMeg = false,
  only = null,
}) {
  const ref = useRef(null);

  useEffect(() => {
    const mount = ref.current,
      D = getHeroData();
    if (!mount || !D) return;
    const B = getHeroBuffers(D);
    // freeze at mid-hold of the formation, like phase() does for holds
    const f = kind === 'brain' ? form : 2,
      TT = START[f] + HOLD[f] / 2,
      LOCAL = HOLD[f] / 2;

    const canvas = document.createElement('canvas');
    canvas.id = `layer-card-${(label || kind).toLowerCase()}`;
    mount.appendChild(canvas);
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      depth: true,
    });
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();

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

    const mkUniforms = (extra = {}) => ({
      uView: { value: new THREE.Matrix4() },
      uProj: { value: new THREE.Matrix4() },
      ...extra,
    });
    const maxPt =
      renderer
        .getContext()
        .getParameter(renderer.getContext().ALIASED_POINT_SIZE_RANGE)[1] || 64;

    let obj,
      mat,
      isBrain = kind === 'brain';
    let digObj, digMat, digGeom;
    if (isBrain) {
      // same uniforms as ppMat in component.jsx, frozen at a hold frame
      mat = new THREE.ShaderMaterial({
        ...ptBlend,
        vertexShader: VS,
        fragmentShader: FS,
        uniforms: mkUniforms({
          uC: { value: new THREE.Vector3(...D.centre) },
          uProg: { value: 1 },
          uTA: { value: LOCAL },
          uTB: { value: LOCAL },
          uT: { value: TT },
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
          uCol: {
            value: only
              ? roleColours(
                  B.col,
                  new Set(ROLES.filter((r) => !only.includes(r)))
                )
              : hideMeg
                ? roleColours(B.col, new Set([20, 21]))
                : B.col,
          },
          uAux: { value: B.aux },
          uGain: { value: B.gain },
        }),
      });
      obj = new THREE.Points(B.selfG[f], mat);
      obj.frustumCulled = false;
    } else {
      mat = new THREE.ShaderMaterial({
        vertexShader: VS_OCC,
        fragmentShader: FS_OCC,
        uniforms: mkUniforms({
          uFt: { value: HEAD_UNIFORMS.uFt },
          uFon: { value: HEAD_UNIFORMS.uFon },
          uScan: { value: HEAD_UNIFORMS.uScan },
          uFr: { value: B.fr },
          uFq: { value: B.fq },
        }),
      });
      obj = new THREE.Mesh(B.occGeom, mat);
      obj.frustumCulled = false;

      // digit glyph field over the silhouette — same layer as drawDigits in component.jsx
      const bo = makeBore(D)(TT),
        bs = brainState(TT);
      digGeom = B.digGeom.clone(); // own drawRange; shared geom belongs to the main loop
      digMat = new THREE.ShaderMaterial({
        ...digBlend,
        vertexShader: VS_DIG,
        fragmentShader: FS_DIG,
        uniforms: mkUniforms({
          uPx: { value: 1 },
          uGlyph: { value: 1 },
          uMinPx: { value: 5 },
          uT: { value: TT },
          uCount: { value: 0 },
          uDim: { value: 0 }, // card showcase: full-bright digits (main scene dims by phase)
          uIeeg: { value: bs.ieeg },
          uBz: { value: 1 },
          uDigits: { value: bs.digits },
          uIe: { value: B.ie },
          uInk: { value: [0, 0, 0, 0] },
          uPart: { value: [0, 0] },
          uFt: { value: bo.ft },
          uFon: { value: bo.fon },
          uScan: { value: bo.top },
          uFr: { value: B.fr },
          uFq: { value: B.fq },
        }),
      });
      digObj = new THREE.Points(digGeom, digMat);
      digObj.frustumCulled = false;
      scene.add(digObj);
    }
    scene.add(obj);

    const viewM = new THREE.Matrix4(),
      projM = new THREE.Matrix4();
    let dpr = 1;

    function frame() {
      const r = mount.getBoundingClientRect(),
        w = Math.max(1, Math.round(r.width)),
        h = Math.max(1, Math.round(r.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      const { side, radius, dist, eye, view, proj, uPx } = camFor(CAM, {
        w: w * dpr,
        h: h * dpr,
      });
      viewM.fromArray(view);
      projM.fromArray(proj);
      const u = mat.uniforms;
      u.uView.value.copy(viewM);
      u.uProj.value.copy(projM);
      const bd = Math.hypot(
          eye[0] - BRAIN[0],
          eye[1] - BRAIN[1],
          eye[2] - BRAIN[2]
        ),
        count = digitCount(uPx / bd, dpr, B.dig.rad),
        glyphMm =
          B.dig.rad[0][1] *
          Math.sqrt(B.dig.rad[0][0] / Math.max(count, 1)) *
          0.84;
      if (isBrain) {
        u.uPx.value = uPx;
        u.uFocus.value = dist - 0.4 * radius;
        u.uDof.value = 14 * dpr * (side / (760 * dpr));
        u.uMinPx.value = Math.min(maxPt, dpr < 1.5 ? 1.35 : 1.25 * dpr);
        u.uSizeK.value = 1 + 0.4 * clamp(2 - dpr, 0, 1);
        u.uGlyphPx.value = glyphMm;
        u.uGlyphMin.value = 5 * dpr;
      } else {
        const du = digMat.uniforms;
        du.uView.value.copy(viewM);
        du.uProj.value.copy(projM);
        du.uPx.value = uPx;
        du.uGlyph.value = glyphMm;
        du.uMinPx.value = 5 * dpr;
        du.uCount.value = count;
        du.uBz.value = bd;
        digGeom.setDrawRange(0, Math.min(B.dig.n, Math.ceil(count)));
      }
      renderer.render(scene, new THREE.PerspectiveCamera());
    }

    frame();
    const ro = new ResizeObserver(frame);
    ro.observe(mount);
    return () => {
      ro.disconnect();
      mat.dispose();
      digMat?.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, [kind, label, form, hideMeg, only]);

  return (
    <div ref={ref} className={`layer-card ${kind}`}>
      <span className="layer-card-label">{label}</span>
    </div>
  );
}
