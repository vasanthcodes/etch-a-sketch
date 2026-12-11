/* Etch Studio — liquid surface.
 * A CPU height-field wave simulation drives a WebGL shader that refracts the
 * artwork underneath it, with soft shading and specular glints. The overlay
 * only runs (and is only visible) while there are ripples on the surface. */
(function () {
  'use strict';

  const VS = 'attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  const FS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'varying vec2 uv;',
    'uniform sampler2D img;uniform sampler2D hgt;',
    'uniform vec2 tx;uniform vec3 paper;uniform float bake;uniform float amt;',
    'float H(vec2 o){return texture2D(hgt,uv+o).r;}',
    'void main(){',
    '  float hx=H(vec2(tx.x,0.))-H(vec2(-tx.x,0.));',
    '  float hy=H(vec2(0.,tx.y))-H(vec2(0.,-tx.y));',
    '  vec2 off=vec2(hx,hy)*amt;',
    '  vec4 c=texture2D(img,clamp(uv+off,0.,1.));',
    '  if(bake>.5){ gl_FragColor = c.a>0. ? vec4(c.rgb/c.a,c.a) : vec4(0.); return; }',
    '  vec3 col=paper*(1.-c.a)+c.rgb;',
    '  vec3 n=normalize(vec3(-hx*7.,-hy*7.,1.));',
    '  vec3 L=normalize(vec3(-.45,-.65,1.));',
    '  float diff=dot(n,L)-L.z;',
    '  float spec=pow(max(dot(n,normalize(L+vec3(0.,0.,1.))),0.),110.);',
    '  float slope=clamp((abs(hx)+abs(hy))*3.,0.,1.);',
    '  col=mix(col,col*vec3(.88,.96,1.06)+vec3(.0,.025,.06),slope);',
    '  col=col*(1.+clamp(diff,-.6,.6)*.55)+max(diff,0.)*.10+spec*.7;',
    '  gl_FragColor=vec4(col,1.);',
    '}'
  ].join('\n');

  function Water(canvas, source) {
    const noop = { ok: false, resize() {}, disturb() {}, markDirty() {}, setPaper() {}, setRain() {}, capture() { return null; }, get running() { return false; }, get rain() { return false; } };
    let gl = null;
    try {
      gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: false, preserveDrawingBuffer: false }) ||
           canvas.getContext('experimental-webgl');
    } catch (e) { gl = null; }
    if (!gl) return noop;

    function sh(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    let prog;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (e) { console.warn('Water disabled:', e); return noop; }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const U = {};
    ['img', 'hgt', 'tx', 'paper', 'bake', 'amt'].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });

    function tex(unit) {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    const imgTex = tex(0);
    const hgtTex = tex(1);
    gl.uniform1i(U.img, 0);
    gl.uniform1i(U.hgt, 1);
    gl.uniform1f(U.bake, 0);
    gl.uniform3f(U.paper, 1, 1, 1);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

    let W = 0, H = 0, cell = 4, sw = 0, sh2 = 0;
    let A = null, B = null, bytes = null;
    let running = false, raf = 0, dirty = true, rain = false, lastInput = 0, frameNo = 0;
    const damp = 0.984;

    function resize(w, h) {
      W = w; H = h;
      canvas.width = w; canvas.height = h;
      cell = Math.max(2, Math.round(Math.max(w, h) / 380));
      sw = Math.ceil(w / cell) + 2; sh2 = Math.ceil(h / cell) + 2;
      A = new Float32Array(sw * sh2); B = new Float32Array(sw * sh2);
      bytes = new Uint8Array(sw * sh2).fill(128);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, hgtTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, sw, sh2, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, bytes);
      gl.uniform2f(U.tx, 1 / sw, 1 / sh2);
      gl.uniform1f(U.amt, 0.085);
      gl.viewport(0, 0, w, h);
      dirty = true;
    }

    function disturb(x, y, r, s) {
      if (!A) return;
      const cx = x / cell + 1, cy = y / cell + 1, cr = Math.max(1.6, r / cell);
      const x0 = Math.max(1, Math.floor(cx - cr)), x1 = Math.min(sw - 2, Math.ceil(cx + cr));
      const y0 = Math.max(1, Math.floor(cy - cr)), y1 = Math.min(sh2 - 2, Math.ceil(cy + cr));
      for (let yy = y0; yy <= y1; yy++) {
        for (let xx = x0; xx <= x1; xx++) {
          const d = Math.hypot(xx - cx, yy - cy);
          if (d < cr) {
            const i = yy * sw + xx;
            A[i] = Math.max(-2.5, Math.min(2.5, A[i] + s * (0.5 + 0.5 * Math.cos(Math.PI * d / cr))));
          }
        }
      }
      lastInput = performance.now();
      if (!running) start();
    }

    function step() {
      for (let y = 1; y < sh2 - 1; y++) {
        let i = y * sw + 1;
        for (let x = 1; x < sw - 1; x++, i++) {
          B[i] = ((A[i - 1] + A[i + 1] + A[i - sw] + A[i + sw]) * 0.5 - B[i]) * damp;
        }
      }
      const t = A; A = B; B = t;
    }

    function encode() {
      let e = 0;
      for (let i = 0, n = A.length; i < n; i++) {
        const v = A[i];
        const a = v < 0 ? -v : v;
        if (a > e) e = a;
        let b = 128 + v * 110;
        bytes[i] = b < 0 ? 0 : b > 255 ? 255 : b;
      }
      return e;
    }

    function uploadImage() {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, imgTex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      dirty = false;
    }

    function render(bake) {
      if (dirty) uploadImage();
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, hgtTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, sw, sh2, gl.LUMINANCE, gl.UNSIGNED_BYTE, bytes);
      gl.uniform1f(U.bake, bake ? 1 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function frame() {
      raf = 0;
      if (!running) return;
      step();
      if (rain && Math.random() < 0.35) {
        const big = Math.random() < 0.08;
        disturb(Math.random() * W, Math.random() * H, cell * (big ? 7 : 2 + Math.random() * 2.5), (big ? 1.4 : 0.55) * (Math.random() < 0.5 ? -1 : 1));
      }
      const energy = encode();
      render(false);
      frameNo++;
      if (!rain && energy < 0.012 && performance.now() - lastInput > 600) { stop(); return; }
      raf = requestAnimationFrame(frame);
    }

    function start() {
      if (!running) {
        running = true;
        dirty = true;
        encode();
        render(false);
        canvas.classList.add('on');
      }
      if (!raf) raf = requestAnimationFrame(frame);
    }

    function stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (A) { A.fill(0); B.fill(0); bytes.fill(128); }
      canvas.classList.remove('on');
    }

    function capture() {
      if (!running) return null;
      encode();
      render(true);
      const px = new Uint8Array(W * H * 4);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      render(false);
      const out = new ImageData(W, H);
      const row = W * 4;
      for (let y = 0; y < H; y++) out.data.set(px.subarray((H - 1 - y) * row, (H - y) * row), y * row);
      return out;
    }

    function setPaper(hex) {
      const n = parseInt(hex.slice(1), 16);
      gl.uniform3f(U.paper, ((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
      dirty = true;
    }

    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop(); });

    return {
      ok: true,
      resize, disturb, capture, setPaper,
      markDirty() { dirty = true; },
      setRain(v) { rain = !!v; if (rain) { lastInput = performance.now(); start(); } },
      stop,
      get running() { return running; },
      get rain() { return rain; },
      get cell() { return cell; }
    };
  }

  window.EtchWater = Water;
})();
