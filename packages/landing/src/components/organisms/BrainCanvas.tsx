'use client';

import { useEffect, useRef } from 'react';
import type { FC } from 'react';
import {
  BoxGeometry,
  BufferGeometry,
  Color,
  InstancedBufferAttribute,
  InstancedMesh,
  MathUtils,
  Mesh,
  Object3D,
  PerspectiveCamera,
  Raycaster,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// next.config.ts sets basePath/assetPrefix to /brain.three.js in production;
// static files are served under it, so mirror that here.
const BRAIN_MODEL_URL =
  process.env.NODE_ENV === 'production'
    ? '/brain.three.js/brain.glb'
    : '/brain.glb';

const PALETTE = [
  new Color(0x7c3aed),
  new Color(0x22d3ee),
  new Color(0xa78bfa),
  new Color(0xf472b6),
];

const VERTEX_SHADER = /* glsl */ `
  attribute float aRotation;
  attribute float aSize;
  attribute vec3 aColor;

  uniform vec3 uPointer;
  uniform float uHover;
  uniform float uTime;

  varying vec3 vColor;

  mat2 rotate(float angle) {
    float s = sin(angle);
    float c = cos(angle);
    return mat2(c, -s, s, c);
  }

  void main() {
    vec4 mvPosition = instanceMatrix * vec4(position, 1.0);

    float d = distance(uPointer, mvPosition.xyz);
    float c = smoothstep(0.45, 0.1, d);

    // gentle ambient pulse so the cloud feels alive without input
    float pulse = 0.5 + 0.5 * sin(uTime * 1.4 + aRotation * 12.566);

    float scale = aSize + c * 8.0 * uHover + pulse * 0.6 * uHover;
    vec3 pos = position;
    pos *= scale;
    pos.xz *= rotate(3.14159265 * c * aRotation + 3.14159265 * aRotation * 0.43);
    pos.xy *= rotate(3.14159265 * c * aRotation + 3.14159265 * aRotation * 0.71);

    mvPosition = instanceMatrix * vec4(pos, 1.0);

    gl_Position = projectionMatrix * modelViewMatrix * mvPosition;
    vColor = aColor;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;

  void main() {
    gl_FragColor = vec4(vColor, 1.0);
  }
`;

interface BrainCanvasProps {
  className?: string;
}

const BrainCanvas: FC<BrainCanvasProps> = ({ className }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const scene = new Scene();
    const camera = new PerspectiveCamera(75, 1, 0.1, 100);
    camera.position.set(0, 0, reducedMotion ? 2.3 : 1.2);

    const renderer = new WebGLRenderer({
      alpha: true,
      antialias: window.devicePixelRatio === 1,
    });
    renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio));
    container.appendChild(renderer.domElement);

    const raycaster = new Raycaster();
    const pointer = new Vector2();
    const cameraGoal = new Vector2();
    const pointerTarget = new Vector3();
    const pointerWorld = new Vector3();
    let hasHit = false;
    let hoverTarget = 0;
    let hoverCurrent = 0;

    let brainMesh: Mesh | null = null;
    let points: InstancedMesh | null = null;
    let material: ShaderMaterial | null = null;

    const resize = () => {
      const { width, height } = container.getBoundingClientRect();
      if (width === 0 || height === 0) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    resize();

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      pointer.set(x, y);
      cameraGoal.set(x * 0.2, -y * 0.2);

      if (!brainMesh || !points) return;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(brainMesh);
      hasHit = hits.length > 0;
      hoverTarget = hasHit ? 1 : 0;
      if (hasHit) {
        points.worldToLocal(pointerWorld.copy(hits[0].point));
        pointerTarget.copy(pointerWorld);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerMove, { passive: true });

    let raf = 0;
    const clock = { t: 0, last: performance.now() };

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min(0.05, (now - clock.last) / 1000);
      clock.last = now;
      clock.t += dt;

      hoverCurrent += (hoverTarget - hoverCurrent) * Math.min(1, dt * 8);
      if (points && material) {
        material.uniforms.uPointer.value.lerp(
          pointerTarget,
          Math.min(1, dt * 10)
        );
        material.uniforms.uHover.value = hoverCurrent;
        material.uniforms.uTime.value = clock.t;
        if (!reducedMotion) points.rotation.y += dt * 0.15;
      }

      const ease = Math.min(1, dt * 4);
      camera.position.x += (cameraGoal.x - camera.position.x) * ease;
      camera.position.y += (-cameraGoal.y - camera.position.y) * ease;
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);
      if (reducedMotion) cancelAnimationFrame(raf);
    };

    new GLTFLoader().load(
      BRAIN_MODEL_URL,
      (gltf) => {
        const source = gltf.scene.children[0] as Mesh;
        brainMesh = source;
        source.visible = false; // raycast target only; points render instead
        scene.add(source);

        const geo = source.geometry as BufferGeometry;
        const pos = geo.attributes.position;
        const count = pos.count;

        material = new ShaderMaterial({
          vertexShader: VERTEX_SHADER,
          fragmentShader: FRAGMENT_SHADER,
          uniforms: {
            uPointer: { value: new Vector3(0, 0, 0) },
            uHover: { value: 0 },
            uTime: { value: 0 },
          },
        });

        const box = new BoxGeometry(0.004, 0.004, 0.004);
        const rotationAttr = new InstancedBufferAttribute(
          new Float32Array(count),
          1
        );
        const sizeAttr = new InstancedBufferAttribute(
          new Float32Array(count),
          1
        );
        const colorAttr = new InstancedBufferAttribute(
          new Float32Array(count * 3),
          3
        );
        box.setAttribute('aRotation', rotationAttr);
        box.setAttribute('aSize', sizeAttr);
        box.setAttribute('aColor', colorAttr);

        points = new InstancedMesh(box, material, count);
        const dummy = new Object3D();

        for (let i = 0; i < count; i++) {
          dummy.position.set(pos.getX(i), pos.getY(i), pos.getZ(i));
          dummy.updateMatrix();
          points.setMatrixAt(i, dummy.matrix);
          rotationAttr.setX(i, MathUtils.randFloat(-1, 1));
          sizeAttr.setX(i, MathUtils.randFloat(0.3, 3));
          const c = PALETTE[MathUtils.randInt(0, PALETTE.length - 1)];
          colorAttr.setXYZ(i, c.r, c.g, c.b);
        }
        rotationAttr.needsUpdate = true;
        sizeAttr.needsUpdate = true;
        colorAttr.needsUpdate = true;
        points.instanceMatrix.needsUpdate = true;

        scene.add(points);
        if (reducedMotion) {
          renderer.render(scene, camera);
        } else {
          animate();
        }
      },
      undefined,
      () => {
        // model failed to load — leave the canvas empty rather than crash
      }
    );

    return () => {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerMove);
      scene.traverse((obj) => {
        if (obj instanceof Mesh) {
          obj.geometry?.dispose();
          const mats = Array.isArray(obj.material)
            ? obj.material
            : [obj.material];
          mats.forEach((mt) => mt?.dispose());
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={containerRef} className={className} aria-hidden="true" />;
};

export default BrainCanvas;
