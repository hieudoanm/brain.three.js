(() => {
  const VS_SURF = `attribute vec3 p;attribute vec3 n;attribute vec4 c;attribute vec4 c2;attribute float e;uniform mat3 R;uniform vec3 C;uniform vec2 S;uniform float mx;varying vec4 vc;varying vec3 vn;varying float ve;
void main(){vec3 q=R*(p-C);vn=R*n;vc=mix(c2,c,mx);ve=e;gl_Position=vec4(q.x*S.x,q.y*S.y,-q.z/400.0,1.0);}`;
  const FS_SURF = `precision mediump float;varying vec4 vc;varying vec3 vn;varying float ve;uniform float shell;
void main(){vec3 N=normalize(vn);
if(shell>0.5){if(N.z<0.0)discard;float rim=pow(1.0-N.z,3.0),am=0.55*vc.a*(1.0-0.6*ve),ag=(0.014+0.4*rim)*(1.0-ve);
float a=clamp(am+ag,0.0,1.0);vec3 col=(vc.rgb*am+vec3(0.71,0.75,0.82)*ag)/max(a,1e-3);gl_FragColor=vec4(col*a,a);return;}
N*=sign(N.z+1e-6);vec3 L=normalize(vec3(-0.35,0.45,1.0));float d=max(dot(N,L),0.0);
float sh=0.52+0.48*pow(d,0.9);float sp=0.06*pow(max(dot(reflect(-L,N),vec3(0,0,1)),0.0),24.0);
gl_FragColor=vec4(vc.rgb*sh+sp,1.0);}`;
  const VS_PT = `attribute vec3 p;attribute vec4 c;attribute float s;uniform mat3 R;uniform vec3 C;uniform vec2 S;uniform float px;uniform vec3 O;uniform float fade;uniform float al;varying vec4 vc;
void main(){vec3 q=R*(p-C);float f=al;if(fade>0.5)f*=smoothstep(-0.15,0.3,normalize(R*(p-O)).z);vc=vec4(c.rgb,c.a*f);
gl_PointSize=max(s*px,2.0);gl_Position=vec4(q.x*S.x,q.y*S.y,-(q.z+0.5*s)/400.0,1.0);}`;
  const FS_PT = `precision mediump float;varying vec4 vc;uniform float sq;
void main(){vec2 d=gl_PointCoord*2.0-1.0;float r=mix(length(d),pow(pow(abs(d.x),5.0)+pow(abs(d.y),5.0),0.2),sq);if(r>1.0||vc.a<0.01)discard;
vec3 col=mix(vc.rgb,vc.rgb*0.3,smoothstep(0.72,0.9,r));float a=vc.a*(1.0-smoothstep(0.88,1.0,r));gl_FragColor=vec4(col*a,a);}`;

  const raw = (s) => {
    const b = atob(s.replace(/-/g, '+').replace(/_/g, '/')),
      u = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u.buffer;
  };
  const hex = (c) =>
    [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
  const ramp = (colour) => {
    const c = hex(colour),
      lo = c.map((v) => v * 0.22 + 0.1),
      hi = c.map((v) => v + (1 - v) * 0.75);
    return (t) =>
      t < 0.55
        ? lo.map((v, i) => v + ((c[i] - v) * t) / 0.55)
        : c.map((v, i) => v + ((hi[i] - v) * (t - 0.55)) / 0.45);
  };
  const reduced = () =>
    !!(
      window.matchMedia &&
      matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  const FADE_MS = 450;

  let G = null,
    GL0 = null;
  function context(restored) {
    if (G !== null) return G;
    G = false;
    const B = window.BRAIN3D;
    if (!B || !B.mesh || !B.rows) return G;
    try {
      const canvas = restored || GL0 || document.createElement('canvas'),
        gl = canvas.getContext('webgl', {
          alpha: true,
          premultipliedAlpha: true,
          antialias: true,
          depth: true,
        });
      if (!gl) return G;
      const prog = (vs, fs) => {
        const p = gl.createProgram();
        [
          [gl.VERTEX_SHADER, vs],
          [gl.FRAGMENT_SHADER, fs],
        ].forEach(([t, src]) => {
          const s = gl.createShader(t);
          gl.shaderSource(s, src);
          gl.compileShader(s);
          gl.attachShader(p, s);
        });
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS))
          throw new Error(gl.getProgramInfoLog(p));
        const u = {},
          a = {};
        for (
          let i = 0;
          i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
          i++
        ) {
          const n = gl.getActiveUniform(p, i).name;
          u[n] = gl.getUniformLocation(p, n);
        }
        for (
          let i = 0;
          i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES);
          i++
        ) {
          const n = gl.getActiveAttrib(p, i).name;
          a[n] = gl.getAttribLocation(p, n);
        }
        return { p, u, a };
      };
      const buf = (data, target = gl.ARRAY_BUFFER) => {
        const b = gl.createBuffer();
        gl.bindBuffer(target, b);
        gl.bufferData(target, data, gl.STATIC_DRAW);
        return b;
      };
      const M = B.mesh,
        q = new Int16Array(raw(M.pos)),
        pos = new Float32Array(q.length).map((_, i) => q[i] / M.q),
        idx = new Uint16Array(raw(M.faces)),
        nrm = new Float32Array(pos.length);
      for (let f = 0; f < idx.length; f += 3) {
        const [a, b, c] = [idx[f] * 3, idx[f + 1] * 3, idx[f + 2] * 3],
          u = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]),
          v = [0, 1, 2].map((k) => pos[c + k] - pos[a + k]),
          n = [
            u[1] * v[2] - u[2] * v[1],
            u[2] * v[0] - u[0] * v[2],
            u[0] * v[1] - u[1] * v[0],
          ];
        [a, b, c].forEach((o) => n.forEach((x, k) => (nrm[o + k] += x)));
      }
      for (let i = 0; i < nrm.length; i += 3) {
        const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1;
        nrm[i] /= l;
        nrm[i + 1] /= l;
        nrm[i + 2] /= l;
      }
      const Sh = M.shell,
        sp = [],
        sn = [],
        se = [],
        si = [];
      for (let i = 0; i < Sh.nt; i++)
        for (let j = 0; j < Sh.np; j++) {
          const t = ((Sh.tmax * i) / (Sh.nt - 1)) * (Math.PI / 180),
            f = (2 * Math.PI * j) / (Sh.np - 1),
            d = [
              Math.sin(t) * Math.cos(f),
              Math.sin(t) * Math.sin(f),
              Math.cos(t),
            ];
          d.forEach(
            (x, k) => (
              sp.push(Sh.center[k] + x * Sh.radii[k]),
              sn.push(x / Sh.radii[k])
            )
          );
          const x = Math.max(0, (i / (Sh.nt - 1) - 0.72) / 0.28);
          se.push(x * x * (3 - 2 * x));
          if (i < Sh.nt - 1 && j < Sh.np - 1) {
            const a = i * Sh.np + j;
            si.push(a, a + Sh.np, a + 1, a + 1, a + Sh.np, a + Sh.np + 1);
          }
        }
      G = {
        gl,
        canvas,
        B,
        surf: prog(VS_SURF, FS_SURF),
        pt: prog(VS_PT, FS_PT),
        mesh: {
          pos: buf(pos),
          nrm: buf(nrm),
          idx: buf(idx, gl.ELEMENT_ARRAY_BUFFER),
          n: idx.length,
          nv: pos.length / 3,
        },
        shell: {
          pos: buf(new Float32Array(sp)),
          nrm: buf(new Float32Array(sn)),
          edge: buf(new Float32Array(se)),
          idx: buf(new Uint16Array(si), gl.ELEMENT_ARRAY_BUFFER),
          n: si.length,
          nv: sp.length / 3,
        },
        label: new Uint16Array(raw(M.label)),
        sulc: new Uint8Array(raw(M.sulc)),
        cache: new Map(),
        buf,
        maxPt: gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1] || 64,
      };
      if (!restored) {
        canvas.addEventListener(
          'webglcontextlost',
          (e) => (e.preventDefault(), (G = false))
        );
        canvas.addEventListener(
          'webglcontextrestored',
          () => (
            (G = null),
            context(canvas) && (live.forEach((i) => (i.dirty = true)), kick())
          )
        );
      }
    } catch (e) {
      G = false;
    }
    return G;
  }

  function rowData(row, colour) {
    const key = `${G.B.rows.indexOf(row)}|${colour}`;
    if (G.cache.has(key)) return G.cache.get(key);
    const gl = G.gl,
      M = G.B.mesh,
      R = ramp(colour),
      gy = M.grey,
      nv = G.mesh.nv,
      col = new Float32Array(nv * 4),
      area = row.area ? new Uint8Array(raw(row.area)) : null;
    for (let i = 0; i < nv; i++) {
      const lab = G.label[i],
        v = area && lab ? area[lab] : 0,
        g = lab
          ? gy.gyri + ((gy.sulci - gy.gyri) * G.sulc[i]) / 255
          : gy.medial,
        c = v ? R((v - 1) / 254) : [g, g, g];
      col.set([c[0], c[1], c[2], 1], i * 4);
    }
    const out = { col: G.buf(col) },
      P = row.contacts || row.sensors;
    if (P) {
      const q = new Int16Array(raw(P.pos)),
        v = new Uint8Array(raw(P.v)),
        n = P.n,
        data = new Float32Array(n * 8),
        [dNs, d0, d1] = P.dot,
        rmin = P.rmin != null ? P.rmin / row.vmax : 0;
      for (let i = 0; i < n; i++) {
        const f = (v[i] - 1) / 254,
          grow = Math.min(
            1,
            Math.max(0, (f - rmin) / Math.max(1 - rmin, 1e-6))
          ),
          c = v[i] ? R(f) : [0.3, 0.32, 0.36];
        data.set(
          [
            q[i * 3] / M.q,
            q[i * 3 + 1] / M.q,
            q[i * 3 + 2] / M.q,
            c[0],
            c[1],
            c[2],
            v[i] ? 1 : 0.7,
            v[i] ? d0 + (d1 - d0) * grow : dNs,
          ],
          i * 8
        );
      }
      out.pts = { buf: G.buf(data), n };
    }
    if (row.sensors) {
      const s = new Uint8Array(raw(row.sensors.shell)),
        sc = new Float32Array(s.length * 4);
      for (let i = 0; i < s.length; i++) {
        const c = s[i] === 255 ? [0, 0, 0] : R(s[i] / 254);
        sc.set(
          [c[0], c[1], c[2], s[i] === 255 ? 0.03 : 0.06 + 0.42 * (s[i] / 254)],
          i * 4
        );
      }
      out.shell = G.buf(sc);
    }
    G.cache.set(key, out);
    return out;
  }

  function rotation(yaw, pitch) {
    const a = (yaw * Math.PI) / 180,
      b = (pitch * Math.PI) / 180,
      ca = Math.cos(a),
      sa = Math.sin(a),
      cb = Math.cos(b),
      sb = Math.sin(b);
    const X = [sa, -ca, 0],
      Z0 = [-ca, -sa, 0],
      Y = [-sb * Z0[0], -sb * Z0[1], cb],
      Z = [cb * Z0[0], cb * Z0[1], sb];
    return new Float32Array([
      X[0],
      Y[0],
      Z[0],
      X[1],
      Y[1],
      Z[1],
      X[2],
      Y[2],
      Z[2],
    ]);
  }

  function draw(inst) {
    const gl = G.gl,
      { w, h, row } = inst;
    if (!w || !h || gl.isContextLost()) return;
    const cv = G.canvas;
    if (cv.width < w || cv.height < h) {
      cv.width = Math.max(cv.width, w);
      cv.height = Math.max(cv.height, h);
    }
    const D = rowData(row, inst.colour),
      k = inst.from
        ? Math.min(1, (performance.now() - inst.from.t0) / FADE_MS)
        : 1,
      mx = k * k * (3 - 2 * k),
      D0 = k < 1 ? rowData(inst.from.row, inst.from.colour) : D,
      M = G.B.mesh,
      Rm = rotation(inst.v.yaw + inst.v.sway, inst.v.pitch),
      [fx, fy] = [104, 96],
      px = Math.min(w / (2 * fx), h / (2 * fy)),
      S = [(2 * px) / w, (2 * px) / h];
    gl.viewport(0, cv.height - h, w, h);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, cv.height - h, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const attr = (P, name, b, size, stride = 0, off = 0) => {
      const loc = P.a[name];
      if (loc == null || loc < 0) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, off);
    };
    const common = (P) => {
      gl.useProgram(P.p);
      gl.uniformMatrix3fv(P.u.R, false, Rm);
      gl.uniform3fv(P.u.C, M.center);
      gl.uniform2fv(P.u.S, S);
    };
    const P = G.surf;
    common(P);
    gl.uniform1f(P.u.shell, 0);
    gl.uniform1f(P.u.mx, mx);
    attr(P, 'p', G.mesh.pos, 3);
    attr(P, 'n', G.mesh.nrm, 3);
    attr(P, 'c', D.col, 4);
    attr(P, 'c2', D0.col, 4);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, G.mesh.idx);
    gl.depthMask(true);
    gl.drawElements(gl.TRIANGLES, G.mesh.n, gl.UNSIGNED_SHORT, 0);
    if (D.shell) {
      gl.uniform1f(P.u.shell, 1);
      attr(P, 'p', G.shell.pos, 3);
      attr(P, 'n', G.shell.nrm, 3);
      attr(P, 'c', D.shell, 4);
      attr(P, 'c2', D0.shell || D.shell, 4);
      attr(P, 'e', G.shell.edge, 1);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, G.shell.idx);
      gl.depthMask(false);
      gl.drawElements(gl.TRIANGLES, G.shell.n, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
    }
    ['p', 'n', 'c', 'c2', 'e'].forEach(
      (a) => P.a[a] >= 0 && gl.disableVertexAttribArray(P.a[a])
    );
    const dots = (pts, al, sensors, tiles) => {
      const Q = G.pt;
      common(Q);
      gl.uniform1f(Q.u.px, Math.min(px, G.maxPt / 12) * (tiles ? 0.84 : 1));
      gl.uniform1f(Q.u.sq, tiles ? 1 : 0);
      gl.uniform3fv(Q.u.O, M.shell.center);
      gl.uniform1f(Q.u.fade, sensors ? 1 : 0);
      gl.uniform1f(Q.u.al, al);
      attr(Q, 'p', pts.buf, 3, 32, 0);
      attr(Q, 'c', pts.buf, 4, 32, 12);
      attr(Q, 's', pts.buf, 1, 32, 28);
      gl.drawArrays(gl.POINTS, 0, pts.n);
      ['p', 'c', 's'].forEach(
        (a) => Q.a[a] >= 0 && gl.disableVertexAttribArray(Q.a[a])
      );
    };
    gl.depthMask(k >= 1);
    if (k < 1 && D0.pts)
      dots(
        D0.pts,
        1 - mx,
        !!inst.from.row.sensors,
        inst.from.row.device === 'meg'
      );
    if (D.pts) dots(D.pts, mx, !!row.sensors, row.device === 'meg');
    gl.depthMask(true);
    const ctx = inst.ctx;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(cv, 0, 0, w, h, 0, 0, w, h);
  }

  const live = new Set();
  let raf = 0,
    last = 0,
    cap = 2,
    still = false,
    gov;
  function tick(t) {
    raf = 0;
    const fresh = !last,
      dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
    last = t;
    let more = false;
    const views = new Set(
      [...live].filter((i) => i.visible && i.auto && !still).map((i) => i.v)
    );
    views.forEach((v) => {
      if (v.dragging || t - v.touched <= 2500) return;
      v.phase += dt;
      v.sway = 22 * Math.sin((2 * Math.PI * v.phase) / 18);
      v.moved = more = true;
    });
    live.forEach((inst) => {
      if (inst.from && t - inst.from.t0 > FADE_MS + 50) inst.from = null;
      if (!inst.visible) return;
      if (inst.v.moved || inst.from) inst.dirty = true;
      if (inst.dirty && G) {
        inst.dirty = false;
        draw(inst);
      }
      more = more || (inst.auto && !still) || !!inst.from;
    });
    views.forEach((v) => (v.moved = false));
    if (gov === undefined)
      gov =
        window.FrameGovernor && !reduced()
          ? FrameGovernor(
              'brains',
              Math.min(window.devicePixelRatio || 1, 2),
              (d) => {
                ((still = !d), (cap = d || 2));
                live.forEach((i) => i.resize());
              }
            )
          : null;
    if (more && gov && views.size) gov.frame(t, fresh);
    if (more && G) raf = raf || requestAnimationFrame(tick);
    else last = 0;
  }
  const kick = () => raf || (raf = requestAnimationFrame(tick));

  const find = (spec) =>
    ((window.BRAIN3D && window.BRAIN3D.rows) || [])[spec.row];

  const groups = new Map();
  function viewOf(spec, row) {
    const v0 = spec.view || row.view,
      fresh = () => ({
        yaw: v0[0],
        pitch: v0[1],
        sway: 0,
        phase: 0,
        touched: -1e9,
        dragging: false,
      });
    if (spec.group == null) return fresh();
    if (!groups.has(spec.group)) groups.set(spec.group, fresh());
    return groups.get(spec.group);
  }

  const DATA_SRC = window.__BRAIN3D_DATA || [
    'assets/brain3d/mesh.js?v=854024e6',
    'assets/brain3d/maps.js?v=5990bdc4',
  ];
  let loading = null;
  const loaded = () =>
    !!(window.BRAIN3D && window.BRAIN3D.mesh && window.BRAIN3D.rows);
  const load = () =>
    (loading =
      loading ||
      Promise.all(
        DATA_SRC.map(
          (src) =>
            new Promise((ok, ko) => {
              const el = document.createElement('script');
              el.src = src;
              el.onload = ok;
              el.onerror = ko;
              document.head.appendChild(el);
            })
        )
      ));
  function later(container, spec, noop) {
    try {
      GL0 = GL0 || document.createElement('canvas');
      if (
        !GL0.getContext('webgl', {
          alpha: true,
          premultipliedAlpha: true,
          antialias: true,
          depth: true,
        })
      )
        return noop;
    } catch (e) {
      return noop;
    }
    const slot = document.createElement('canvas');
    slot.style.cssText = 'display:block;width:100%;aspect-ratio:1.3';
    container.appendChild(slot);
    let real = null,
      dead = false;
    const near = new IntersectionObserver(
      (es) => {
        if (!es.some((e) => e.isIntersecting)) return;
        near.disconnect();
        load().then(
          () =>
            dead ||
            (slot.remove(),
            (real = mount(container, spec)),
            (container.hidden = !container.firstChild)),
          () => dead || (slot.remove(), (container.hidden = true))
        );
      },
      { rootMargin: '150% 0px' }
    );
    near.observe(container);
    return {
      destroy() {
        dead = true;
        near.disconnect();
        slot.remove();
        if (real) real.destroy();
      },
      setSpec(s) {
        if (real) real.setSpec(s);
        else spec = { ...spec, ...s };
      },
    };
  }

  function mount(container, spec = {}) {
    const noop = { destroy() {}, setSpec() {} };
    if (container && G === null && !loaded())
      return later(container, spec, noop);
    try {
      if (!container || !context() || !find(spec)) return noop;
    } catch (e) {
      return noop;
    }
    const cv = document.createElement('canvas'),
      ctx = cv.getContext('2d');
    if (!ctx) return noop;
    cv.style.cssText =
      'display:block;width:100%;touch-action:pan-y;cursor:grab;user-select:none;-webkit-user-select:none';
    cv.style.aspectRatio = '1.3';
    const inst = {
      ctx,
      w: 0,
      h: 0,
      dirty: true,
      visible: true,
      resize: () => resize(),
    };
    const apply = (s) => {
      const row = find(s) || inst.row;
      if (!row) return;
      const changed = row !== inst.row || s.view,
        colour = s.colour || row.colour;
      if (
        inst.row &&
        (row !== inst.row || colour !== inst.colour) &&
        !reduced()
      )
        inst.from = {
          row: inst.row,
          colour: inst.colour,
          t0: performance.now(),
        };
      inst.row = row;
      inst.colour = colour;
      if (changed || !inst.v) inst.v = viewOf(s, row);
      inst.auto = !reduced();
      inst.dirty = true;
      kick();
    };
    apply(spec);
    container.appendChild(cv);
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, cap),
        w = Math.round(cv.clientWidth * dpr),
        h = Math.round(cv.clientHeight * dpr);
      if (w === inst.w && h === inst.h) return;
      cv.width = inst.w = w;
      cv.height = inst.h = h;
      inst.dirty = true;
      kick();
    };
    const ro = new ResizeObserver(resize),
      io = new IntersectionObserver((es) =>
        es.forEach(
          (e) => (
            (inst.visible = e.isIntersecting),
            (inst.dirty = true),
            kick()
          )
        )
      );
    ro.observe(cv);
    io.observe(cv);
    let px0 = 0,
      py0 = 0;
    const redraw = () => (
      live.forEach((o) => o.v === inst.v && (o.dirty = true)),
      kick()
    );
    const down = (e) => {
      const v = inst.v;
      v.dragging = true;
      v.yaw += v.sway;
      v.sway = v.phase = 0;
      v.touched = performance.now();
      px0 = e.clientX;
      py0 = e.clientY;
      cv.style.cursor = 'grabbing';
      if (cv.setPointerCapture) cv.setPointerCapture(e.pointerId);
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
      cv.style.cursor = 'grab';
    };
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) =>
      cv.addEventListener(n, up)
    );
    live.add(inst);
    resize();
    kick();
    return {
      destroy() {
        live.delete(inst);
        ro.disconnect();
        io.disconnect();
        cv.remove();
      },
      setSpec(s) {
        apply(s || {});
      },
    };
  }

  window.Brain3D = { mount };
})();
