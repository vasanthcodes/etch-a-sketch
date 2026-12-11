/* ============================================================
   Etch Studio — main application
   ============================================================ */
(function () {
  'use strict';

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const now = () => performance.now();
  const icon = window.EtchIcons.icon;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const params = new URLSearchParams(location.search);
  if (params.get('desktop')) document.documentElement.classList.add('desktop-' + params.get('desktop'));

  /* ---------------- tools ---------------- */
  const BRUSHLIKE = ['pencil', 'brush', 'calligraphy', 'neon', 'rainbow', 'stardust', 'spray', 'pixel'];
  const TOOLS = [
    { id: 'pencil', name: 'Pencil', key: 'p', props: ['size', 'opacity', 'sym'], desc: 'Crisp, steady lines. Right-click draws with your second color.' },
    { id: 'brush', name: 'Brush', key: 'b', props: ['size', 'opacity', 'smooth', 'sym'], desc: 'Silky strokes that respond to speed and pen pressure.' },
    { id: 'calligraphy', name: 'Calligraphy', key: 'c', props: ['size', 'opacity', 'smooth', 'sym'], desc: 'An angled nib — thick and thin like real ink.' },
    { id: 'neon', name: 'Neon', key: 'n', props: ['size', 'opacity', 'smooth', 'sym'], desc: 'Glowing light tubes. Looks amazing on Ink or Void paper.' },
    { id: 'rainbow', name: 'Rainbow', key: 'r', props: ['size', 'opacity', 'smooth', 'sym'], desc: 'The color flows through the spectrum as you draw.' },
    { id: 'stardust', name: 'Stardust', key: 'd', props: ['size', 'opacity', 'sym'], desc: 'Scatter twinkling stars and sparkles.' },
    { id: 'spray', name: 'Spray', key: 'a', props: ['size', 'opacity', 'sym'], desc: 'Airbrush mist. Hold still to build up color.' },
    { id: 'pixel', name: 'Pixel', key: 'g', props: ['grid', 'opacity', 'sym'], desc: 'The original Etch-a-Sketch grid — paint cell by cell.' },
    { sep: true },
    { id: 'eraser', name: 'Eraser', key: 'e', props: ['size', 'opacity', 'sym'], desc: 'Rub out mistakes. Erases right down to the paper.' },
    { id: 'fill', name: 'Fill', key: 'f', props: ['tol', 'opacity', 'sym'], desc: 'Pour color into an area — watch it flood in.' },
    { id: 'picker', name: 'Eyedropper', key: 'i', props: [], desc: 'Tap anything on the canvas to borrow its color.' },
    { id: 'text', name: 'Text', key: 't', props: ['size', 'font'], desc: 'Tap the canvas, type, then press Enter.' },
    { id: 'shapes', name: 'Shapes', key: 'u', props: ['shape', 'size', 'opacity', 'sym'], desc: 'Hold Shift for perfect proportions, Alt to draw from the center.' },
    { sep: true },
    { id: 'water', name: 'Water', key: 'w', props: ['size', 'water'], desc: 'Turn the canvas into a pond. Drag to make ripples, then freeze them into the art.' }
  ];
  const TOOL = Object.fromEntries(TOOLS.filter((t) => t.id).map((t) => [t.id, t]));
  const SHAPES = ['line', 'rect', 'ellipse', 'triangle', 'star', 'heart'];
  const SYMS = { off: { n: 1, m: false }, mirror: { n: 1, m: true }, quad: { n: 2, m: true }, radial6: { n: 6, m: false }, kaleido8: { n: 4, m: true } };
  const SYM_ORDER = ['off', 'mirror', 'quad', 'radial6', 'kaleido8'];
  const FONTS = {
    sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif',
    round: 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Nunito", sans-serif',
    serif: '"New York", Georgia, "Times New Roman", serif',
    mono: 'ui-monospace, Menlo, Consolas, monospace',
    hand: '"Marker Felt", "Segoe Print", "Comic Sans MS", "Bradley Hand", cursive'
  };
  const SWATCHES = ['#000000', '#ffffff', '#6b7280', '#cbd5e1', '#ff3b30', '#ff7a1a', '#ffcc00', '#34c759',
    '#00c7be', '#0a84ff', '#5e5ce6', '#bf5af2', '#ff2d92', '#8b4513', '#ffd6a5', '#caffbf',
    '#9bf6ff', '#a0c4ff', '#bdb2ff', '#ffc6ff', '#1b1830', '#2dd4bf', '#f472b6', '#facc15'];
  const PAPERS = [
    { id: '#ffffff', name: 'Paper' },
    { id: '#f5eedf', name: 'Cream' },
    { id: '#17142b', name: 'Ink' },
    { id: '#050509', name: 'Void' }
  ];

  /* ---------------- settings ---------------- */
  const DEFAULTS = {
    tool: 'brush', prevTool: 'brush', size: 12, opacity: 100, smooth: 50, primary: '#ff2d92', secondary: '#ffffff',
    sym: 'off', shape: 'rect', fillMode: 'outline', gridN: 32, showGrid: false, tol: 48,
    font: 'round', bold: true, paper: '#ffffff', sparkles: true, splashes: true, motion: false, recent: []
  };
  const S = Object.assign({}, DEFAULTS);
  try { Object.assign(S, JSON.parse(localStorage.getItem('etch-studio:settings') || '{}')); } catch (e) { /* ignore */ }
  if (!TOOL[S.tool] || S.tool === 'picker') S.tool = 'brush';
  let saveSettingsT = 0;
  function saveSettings() {
    clearTimeout(saveSettingsT);
    saveSettingsT = setTimeout(() => { try { localStorage.setItem('etch-studio:settings', JSON.stringify(S)); } catch (e) { /* ignore */ } }, 250);
  }

  /* ---------------- elements ---------------- */
  const stage = $('#stage'), board = $('#board');
  const doc = $('#doc'), live = $('#live'), ghost = $('#ghost'), gridC = $('#grid'), waterC = $('#water');
  const dctx = doc.getContext('2d', { willReadFrequently: true });
  const lctx = live.getContext('2d');
  const gctx = ghost.getContext('2d');
  const grctx = gridC.getContext('2d');
  const fx = window.EtchFX($('#fx'));
  const water = window.EtchWater(waterC, doc);

  $$('[data-icon]').forEach((el) => { el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)); });
  $$('[data-icon-l]').forEach((el) => { el.insertAdjacentHTML('afterbegin', icon(el.dataset.iconL)); });

  /* ---------------- document sizing ---------------- */
  function stageBox() {
    const r = stage.getBoundingClientRect();
    const pad = coarse ? 4 : 10;
    return { w: Math.max(100, r.width - pad * 2), h: Math.max(100, r.height - pad * 2) };
  }
  function fitDocSize() {
    const b = stageBox();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = Math.round(b.w * dpr), h = Math.round(b.h * dpr);
    const s = Math.min(1, Math.sqrt(4.2e6 / (w * h)));
    return [Math.max(64, Math.round(w * s)), Math.max(64, Math.round(h * s))];
  }
  function setDocSize(w, h) {
    [doc, live, ghost, gridC].forEach((c) => { c.width = w; c.height = h; });
    water.resize(w, h);
    layoutBoard();
    drawGuides();
  }
  function layoutBoard() {
    const b = stageBox();
    const s = Math.min(b.w / doc.width, b.h / doc.height);
    board.style.width = Math.round(doc.width * s) + 'px';
    board.style.height = Math.round(doc.height * s) + 'px';
  }
  const boardRect = () => board.getBoundingClientRect();
  function toDoc(e, r) {
    r = r || boardRect();
    return { x: (e.clientX - r.left) * doc.width / r.width, y: (e.clientY - r.top) * doc.height / r.height };
  }
  function toClient(p, r) {
    r = r || boardRect();
    return { x: r.left + p.x * r.width / doc.width, y: r.top + p.y * r.height / doc.height };
  }

  /* ---------------- color helpers ---------------- */
  function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgbToHex(r, g, b) { return '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join(''); }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let h = 0, s = 0; const l = (mx + mn) / 2;
    if (mx !== mn) {
      const d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h *= 60;
    }
    return [h, s * 100, l * 100];
  }
  function mixHex(a, b, t) { const A = hexToRgb(a), B = hexToRgb(b); return rgbToHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)); }
  const luminance = (h) => { const [r, g, b] = hexToRgb(h); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };

  /* ---------------- history ---------------- */
  const history = { undo: [], redo: [] };
  function historyLimit() { return clamp(Math.floor(260e6 / (doc.width * doc.height * 4)), 6, 40); }
  function snapshot() { return { w: doc.width, h: doc.height, data: dctx.getImageData(0, 0, doc.width, doc.height) }; }
  function pushUndo() {
    history.undo.push(snapshot());
    const lim = historyLimit();
    while (history.undo.length > lim) history.undo.shift();
    history.redo.length = 0;
    updateHistoryButtons();
  }
  function restore(s) {
    if (s.w !== doc.width || s.h !== doc.height) setDocSize(s.w, s.h);
    dctx.putImageData(s.data, 0, 0);
    changed();
  }
  function undo() {
    if (stroke) return;
    commitText();
    if (!history.undo.length) { toast('Nothing to undo'); return; }
    const cur = snapshot();
    history.redo.push(cur);
    const s = history.undo.pop();
    crossfade(() => restore(s), 260);
    updateHistoryButtons();
  }
  function redo() {
    if (stroke) return;
    if (!history.redo.length) { toast('Nothing to redo'); return; }
    history.undo.push(snapshot());
    const s = history.redo.pop();
    crossfade(() => restore(s), 260);
    updateHistoryButtons();
  }
  function updateHistoryButtons() {
    $('[data-action="undo"]').disabled = !history.undo.length;
    $('[data-action="redo"]').disabled = !history.redo.length;
  }

  let crossT = 0;
  function crossfade(fn, ms) {
    clearTimeout(crossT);
    ghost.classList.remove('dissolve');
    ghost.style.transition = 'none';
    ghost.style.opacity = '1';
    if (ghost.width !== doc.width || ghost.height !== doc.height) { ghost.width = doc.width; ghost.height = doc.height; }
    gctx.clearRect(0, 0, ghost.width, ghost.height);
    gctx.drawImage(doc, 0, 0);
    fn();
    void ghost.offsetWidth;
    ghost.style.transition = 'opacity ' + (ms || 600) + 'ms ease';
    ghost.style.opacity = '0';
    crossT = setTimeout(() => { gctx.clearRect(0, 0, ghost.width, ghost.height); ghost.style.transition = ''; }, (ms || 600) + 60);
  }

  let isBlank = true;
  function changed() {
    water.markDirty();
    scheduleAutosave();
    if (isBlank) { isBlank = false; $('#hint').classList.add('gone'); }
  }

  /* ---------------- symmetry ---------------- */
  function symMats() {
    const s = SYMS[S.sym] || SYMS.off;
    const cx = doc.width / 2, cy = doc.height / 2;
    const out = [];
    for (let k = 0; k < s.n; k++) {
      const base = new DOMMatrix().translate(cx, cy).rotate(k * 360 / s.n);
      out.push(base.translate(-cx, -cy));
      if (s.m) out.push(base.scale(-1, 1).translate(-cx, -cy));
    }
    return out;
  }
  const setT = (ctx, m) => ctx.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);

  function drawGuides() {
    grctx.clearRect(0, 0, gridC.width, gridC.height);
    const W = gridC.width, H = gridC.height;
    const dark = luminance(S.paper) < 0.4;
    if (S.tool === 'pixel' || S.showGrid) {
      const cs = W / S.gridN;
      grctx.strokeStyle = dark ? 'rgba(255,255,255,.09)' : 'rgba(20,10,60,.09)';
      grctx.lineWidth = Math.max(1, W / 1400);
      grctx.beginPath();
      for (let x = cs; x < W - 0.5; x += cs) { grctx.moveTo(Math.round(x) + 0.5, 0); grctx.lineTo(Math.round(x) + 0.5, H); }
      for (let y = cs; y < H - 0.5; y += cs) { grctx.moveTo(0, Math.round(y) + 0.5); grctx.lineTo(W, Math.round(y) + 0.5); }
      grctx.stroke();
    }
    const s = SYMS[S.sym];
    if (s && S.sym !== 'off' && TOOL[S.tool].props.includes('sym')) {
      const cx = W / 2, cy = H / 2, R = Math.hypot(W, H);
      grctx.save();
      grctx.strokeStyle = 'rgba(139,108,255,.45)';
      grctx.lineWidth = Math.max(1, W / 900);
      grctx.setLineDash([W / 160, W / 160]);
      grctx.beginPath();
      if (s.m) {
        for (let k = 0; k < s.n; k++) {
          const a = Math.PI / 2 + k * Math.PI / s.n;
          grctx.moveTo(cx - Math.cos(a) * R, cy - Math.sin(a) * R);
          grctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
        }
      } else {
        for (let k = 0; k < s.n; k++) {
          const a = -Math.PI / 2 + k * 2 * Math.PI / s.n;
          grctx.moveTo(cx, cy);
          grctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
        }
      }
      grctx.stroke();
      grctx.setLineDash([]);
      grctx.fillStyle = 'rgba(139,108,255,.7)';
      grctx.beginPath(); grctx.arc(cx, cy, Math.max(3, W / 300), 0, Math.PI * 2); grctx.fill();
      grctx.restore();
    }
  }

  /* ---------------- stroke engine ---------------- */
  let stroke = null;
  let filling = false;
  const touches = new Map();
  let gesture = null;

  function brushColor(st) { return st.color; }

  function drawSegment(a, b, pr) {
    const st = stroke;
    const t = st.tool;
    if (t === 'pixel') return drawPixels(a, b);
    const ctx = t === 'eraser' ? dctx : lctx;
    ctx.save();
    if (t === 'eraser') { ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = S.opacity / 100; }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    // shared width model
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const dt = Math.max(1, st.dtLast || 16);
    const cssSpeed = dist / st.k / dt;
    let target = st.size;
    if (st.pen) target = st.size * (0.12 + 0.88 * pr);
    else if (t === 'brush' || t === 'rainbow') target = st.size * clamp(1.25 - cssSpeed * 0.22, 0.42, 1.25);
    st.w = st.w == null ? target : lerp(st.w, target, 0.3);
    const w = Math.max(0.6, st.w);

    let color = brushColor(st);
    if (t === 'rainbow') {
      st.hue = (st.hue + dist / st.k * 0.9) % 360;
      color = 'hsl(' + st.hue.toFixed(1) + ',95%,58%)';
      st.fxColor = color;
    }

    if (t === 'neon') { ctx.restore(); return drawNeon(b); }

    let stamps = null;
    if (t === 'stardust') {
      stamps = [];
      st.acc += dist;
      const gap = Math.max(4 * st.k, st.size * 0.45);
      while (st.acc >= gap || st.first) {
        st.first = false;
        st.acc = Math.max(0, st.acc - gap);
        const hsl = st.hsl;
        stamps.push({
          ox: (Math.random() - 0.5) * st.size * 1.8, oy: (Math.random() - 0.5) * st.size * 1.8,
          r: st.size * (0.15 + Math.random() * 0.45), rot: Math.random() * Math.PI, dot: Math.random() < 0.5,
          color: 'hsl(' + ((hsl[0] + (Math.random() - 0.5) * 70 + 360) % 360).toFixed(0) + ',' + Math.max(55, hsl[1]).toFixed(0) + '%,' + (55 + Math.random() * 35).toFixed(0) + '%)'
        });
      }
    }

    for (const m of st.mats) {
      setT(ctx, m);
      switch (t) {
        case 'pencil':
        case 'brush':
        case 'rainbow':
        case 'eraser':
          ctx.strokeStyle = t === 'eraser' ? '#000' : color;
          ctx.lineWidth = t === 'pencil' ? Math.max(1, st.pen ? w : st.size) : w;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x + 0.01, b.y); ctx.stroke();
          break;
        case 'calligraphy': {
          const ang = -Math.PI / 4;
          const cw = st.pen ? st.size * (0.25 + 0.75 * pr) : st.size;
          const nx = Math.cos(ang) * cw / 2, ny = Math.sin(ang) * cw / 2;
          ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, st.k * 0.6);
          ctx.beginPath();
          ctx.moveTo(a.x - nx, a.y - ny); ctx.lineTo(a.x + nx, a.y + ny);
          ctx.lineTo(b.x + nx, b.y + ny); ctx.lineTo(b.x - nx, b.y - ny);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          break;
        }
        case 'spray': {
          const R = st.size * 1.3;
          const n = Math.round(8 + st.size * 0.5);
          const d = Math.max(1, st.k * 1.1);
          ctx.fillStyle = color;
          for (let i = 0; i < n; i++) {
            const ang = Math.random() * Math.PI * 2;
            const r = R * Math.sqrt(Math.random()) * (Math.random() < 0.7 ? 0.75 : 1);
            ctx.fillRect(b.x + Math.cos(ang) * r, b.y + Math.sin(ang) * r, d, d);
          }
          break;
        }
        case 'stardust': {
          for (const sp of stamps) {
            ctx.fillStyle = sp.color;
            sparklePath(ctx, b.x + sp.ox, b.y + sp.oy, sp.r, sp.rot);
            ctx.fill();
            if (sp.dot) {
              ctx.globalAlpha = 0.8;
              ctx.beginPath(); ctx.arc(b.x - sp.ox * 0.7, b.y + sp.oy * 0.6, Math.max(1, sp.r * 0.18), 0, Math.PI * 2); ctx.fill();
              ctx.globalAlpha = 1;
            }
          }
          break;
        }
      }
    }
    ctx.restore();
  }

  // Neon is re-rendered as one continuous path so the glow and the bright core never overlap into beads.
  function drawNeon(b) {
    const st = stroke;
    if (!st.pts) st.pts = [];
    st.pts.push({ x: b.x, y: b.y });
    const pts = st.pts;
    const w = st.size;
    lctx.clearRect(0, 0, live.width, live.height);
    lctx.save();
    lctx.lineCap = 'round'; lctx.lineJoin = 'round';
    const trace = () => {
      lctx.beginPath();
      lctx.moveTo(pts[0].x, pts[0].y);
      if (pts.length === 1) { lctx.lineTo(pts[0].x + 0.01, pts[0].y); return; }
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2;
        lctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
      }
      const l = pts[pts.length - 1];
      lctx.lineTo(l.x, l.y);
    };
    for (const m of st.mats) {
      setT(lctx, m);
      trace();
      lctx.shadowColor = st.color; lctx.shadowBlur = w * 1.8;
      lctx.strokeStyle = st.color; lctx.lineWidth = w * 0.75;
      lctx.stroke();
      lctx.shadowBlur = w * 0.6; lctx.shadowColor = st.core;
      lctx.strokeStyle = st.core; lctx.lineWidth = Math.max(1, w * 0.28);
      lctx.stroke();
      lctx.shadowBlur = 0;
    }
    lctx.restore();
  }

  function sparklePath(ctx, x, y, r, rot) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = rot + i * Math.PI / 4;
      const rr = i % 2 ? r * 0.26 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }

  function cellSize() { return doc.width / S.gridN; }
  function drawPixels(a, b) {
    const st = stroke;
    const cs = cellSize();
    lctx.fillStyle = st.color;
    const r = st.rect;
    for (const m of st.mats) {
      const A = m.transformPoint(new DOMPoint(a.x, a.y)), B = m.transformPoint(new DOMPoint(b.x, b.y));
      let x0 = Math.floor(A.x / cs), y0 = Math.floor(A.y / cs);
      const x1 = Math.floor(B.x / cs), y1 = Math.floor(B.y / cs);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      for (let guard = 0; guard < 4096; guard++) {
        const key = x0 + ',' + y0;
        if (!st.cells.has(key) && x0 >= 0 && y0 >= 0 && x0 * cs < doc.width && y0 * cs < doc.height) {
          st.cells.add(key);
          const px0 = Math.floor(x0 * cs), py0 = Math.floor(y0 * cs);
          lctx.fillRect(px0, py0, Math.floor((x0 + 1) * cs) - px0, Math.floor((y0 + 1) * cs) - py0);
          const c = toClient({ x: (x0 + 0.5) * cs, y: (y0 + 0.5) * cs }, r);
          fx.square(c.x, c.y, cs * r.width / doc.width, st.color);
        }
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
    }
  }

  function shapePath(ctx, kind, a, b, shift, alt) {
    let x0 = a.x, y0 = a.y, x1 = b.x, y1 = b.y;
    if (kind === 'line') {
      if (shift) {
        const ang = Math.round(Math.atan2(y1 - y0, x1 - x0) / (Math.PI / 12)) * (Math.PI / 12);
        const d = Math.hypot(x1 - x0, y1 - y0);
        x1 = x0 + Math.cos(ang) * d; y1 = y0 + Math.sin(ang) * d;
      }
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
      return;
    }
    if (shift) {
      const d = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      x1 = x0 + Math.sign(x1 - x0 || 1) * d; y1 = y0 + Math.sign(y1 - y0 || 1) * d;
    }
    if (alt) { x0 = a.x - (x1 - a.x); y0 = a.y - (y1 - a.y); }
    const x = Math.min(x0, x1), y = Math.min(y0, y1), w = Math.abs(x1 - x0), h = Math.abs(y1 - y0);
    const cx = x + w / 2, cy = y + h / 2;
    ctx.beginPath();
    switch (kind) {
      case 'rect': ctx.rect(x, y, w, h); break;
      case 'ellipse': ctx.ellipse(cx, cy, Math.max(0.5, w / 2), Math.max(0.5, h / 2), 0, 0, Math.PI * 2); break;
      case 'triangle': ctx.moveTo(cx, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); break;
      case 'star':
        for (let i = 0; i < 10; i++) {
          const ang = -Math.PI / 2 + i * Math.PI / 5;
          const rr = i % 2 ? 0.42 : 1;
          ctx.lineTo(cx + Math.cos(ang) * w / 2 * rr, cy + Math.sin(ang) * h / 2 * rr * 1.05 + h * 0.03);
        }
        ctx.closePath();
        break;
      case 'heart':
        ctx.moveTo(cx, y + h * 0.28);
        ctx.bezierCurveTo(cx, y, x, y, x, y + h * 0.32);
        ctx.bezierCurveTo(x, y + h * 0.62, cx - w * 0.05, y + h * 0.78, cx, y + h);
        ctx.bezierCurveTo(cx + w * 0.05, y + h * 0.78, x + w, y + h * 0.62, x + w, y + h * 0.32);
        ctx.bezierCurveTo(x + w, y, cx, y, cx, y + h * 0.28);
        ctx.closePath();
        break;
    }
  }

  function drawShapePreview(st, p, e) {
    lctx.clearRect(0, 0, live.width, live.height);
    const lw = Math.max(1, st.size * 0.5);
    for (const m of st.mats) {
      setT(lctx, m);
      shapePath(lctx, S.shape, st.start, p, e.shiftKey, e.altKey);
      lctx.lineCap = 'round'; lctx.lineJoin = 'round'; lctx.lineWidth = lw;
      if (S.shape === 'line') { lctx.strokeStyle = st.color; lctx.stroke(); continue; }
      if (S.fillMode === 'fill') { lctx.fillStyle = st.color; lctx.fill(); }
      else if (S.fillMode === 'both') { lctx.fillStyle = st.alt; lctx.fill(); lctx.strokeStyle = st.color; lctx.stroke(); }
      else { lctx.strokeStyle = st.color; lctx.stroke(); }
    }
    lctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  function onPointerDown(e) {
    if (textOpen) { commitText(); return; }
    if (filling) return;
    closeSheet();
    if (e.pointerType === 'touch') {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size >= 2) {
        if (stroke && now() - stroke.t0 < 300) cancelStroke();
        if (!gesture) gesture = { n: touches.size, t: now(), moved: false, start: new Map(touches) };
        else { gesture.n = Math.max(gesture.n, touches.size); gesture.start.set(e.pointerId, { x: e.clientX, y: e.clientY }); }
        return;
      }
    }
    if (stroke || e.button === 1 || e.button > 2) return;
    e.preventDefault();
    startStroke(e);
  }

  function startStroke(e) {
    const r = boardRect();
    const p = toDoc(e, r);
    const k = doc.width / r.width;
    const tool = S.tool;
    const color = e.button === 2 ? S.secondary : S.primary;
    const alt = e.button === 2 ? S.primary : S.secondary;

    if (tool === 'picker') { pickColor(p, e.button === 2, e); return; }
    if (tool === 'text') { openText(p, e); return; }
    if (tool === 'fill') { floodFill(p, color, e); return; }

    try { board.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    const st = stroke = {
      id: e.pointerId, tool, color, alt, k, rect: r,
      size: S.size * k, start: p, last: p, sm: p, t0: now(), tLast: now(), dtLast: 16,
      pen: e.pointerType === 'pen', mats: symMats(), w: null, hue: 0, acc: 0, first: true,
      cells: new Set(), fxAcc: 0
    };
    const hsl = rgbToHsl.apply(null, hexToRgb(color));
    st.hsl = hsl; st.hue = hsl[0];
    st.core = mixHex(color, '#ffffff', 0.75);
    st.fxColor = color;

    if (tool === 'water') {
      water.disturb(p.x, p.y, st.size * 2.2, 1.6);
      fx.ring(e.clientX, e.clientY, 'rgba(160,220,255,.9)', 50);
      if (!water.ok) toast('Water needs WebGL, which is unavailable here');
      return;
    }

    pushUndo();
    if (tool !== 'eraser') { live.style.opacity = String(S.opacity / 100); }
    if (tool === 'shapes') { drawShapePreview(st, p, e); return; }
    drawSegment(p, p, e.pressure || 0.5);
    if (tool === 'spray') st.timer = setInterval(() => { if (stroke === st) drawSegment(st.last, st.last, 0.5); }, 30);
    if (tool === 'stardust' || S.sparkles) emitTrail(st, p, true);
  }

  function emitTrail(st, p, force) {
    if (!S.sparkles && st.tool !== 'stardust') return;
    st.fxAcc += 1;
    if (!force && st.fxAcc % (st.tool === 'stardust' ? 2 : 4)) return;
    const c = toClient(p, st.rect);
    if (st.tool === 'stardust') fx.stars(c.x, c.y, [st.color, st.core, '#ffffff'], { n: 2, size: 8 });
    else if (st.tool === 'neon') fx.spark(c.x, c.y, st.color, { n: 2, speed: 1.6, size: 3, g: -0.02 });
    else if (st.tool !== 'eraser') fx.spark(c.x, c.y, st.fxColor || st.color, { n: 1, speed: 1.2, size: 2.4, g: 0.03 });
  }

  function onPointerMove(e) {
    if (e.pointerType === 'touch' && touches.has(e.pointerId)) {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (gesture) {
        const s0 = gesture.start.get(e.pointerId);
        if (s0 && Math.hypot(e.clientX - s0.x, e.clientY - s0.y) > 24) gesture.moved = true;
        return;
      }
    }
    if (!stroke || e.pointerId !== stroke.id) return;
    const st = stroke;
    const evs = (e.getCoalescedEvents && e.getCoalescedEvents().length) ? e.getCoalescedEvents() : [e];
    const r = st.rect;
    for (const ev of evs) {
      const p = toDoc(ev, r);
      const t = now();
      st.dtLast = Math.max(1, t - st.tLast) / Math.max(1, evs.length);
      st.tLast = t;
      if (st.tool === 'water') {
        const d = Math.hypot(p.x - st.last.x, p.y - st.last.y);
        if (d > water.cell * 1.5 || evs.length === 1) {
          water.disturb(p.x, p.y, st.size * 1.3, 0.55);
          st.last = p;
        }
        continue;
      }
      if (st.tool === 'shapes') { drawShapePreview(st, p, ev); st.last = p; continue; }
      const smooth = (st.tool === 'brush' || st.tool === 'calligraphy' || st.tool === 'neon' || st.tool === 'rainbow') ? S.smooth / 100 : 0;
      const target = smooth ? { x: lerp(st.sm.x, p.x, 1 - smooth * 0.82), y: lerp(st.sm.y, p.y, 1 - smooth * 0.82) } : p;
      st.sm = target;
      drawSegment(st.last, target, ev.pressure || 0.5);
      st.last = target;
      emitTrail(st, target);
    }
    st.raw = toDoc(e, r);
    st.lastEvent = e;
  }

  function onPointerUp(e) {
    if (e.pointerType === 'touch') {
      touches.delete(e.pointerId);
      if (gesture) {
        if (touches.size === 0) {
          const quick = now() - gesture.t < 450;
          if (!gesture.moved && quick) { if (gesture.n === 2) undo(); else if (gesture.n >= 3) redo(); }
          gesture = null;
        }
        return;
      }
    }
    if (!stroke || e.pointerId !== stroke.id) return;
    endStroke(e);
  }

  function endStroke(e) {
    const st = stroke;
    clearInterval(st.timer);
    if (st.tool === 'water') { stroke = null; return; }
    if (st.tool === 'shapes') {
      drawShapePreview(st, toDoc(e, st.rect), e);
      const c = toClient(toDoc(e, st.rect), st.rect);
      fx.stars(c.x, c.y, [st.color, '#fff'], { n: 5, size: 7 });
    } else if (st.raw && st.tool !== 'spray' && st.tool !== 'stardust' && st.tool !== 'pixel') {
      drawSegment(st.last, st.raw, 0.5);
    }
    stroke = null;
    if (st.tool !== 'eraser') commitLive();
    changed();
  }

  function commitLive() {
    dctx.save();
    dctx.globalAlpha = parseFloat(live.style.opacity || '1');
    dctx.drawImage(live, 0, 0);
    dctx.restore();
    lctx.clearRect(0, 0, live.width, live.height);
    live.style.opacity = '1';
  }

  function cancelStroke() {
    const st = stroke;
    if (!st) return;
    clearInterval(st.timer);
    stroke = null;
    lctx.clearRect(0, 0, live.width, live.height);
    live.style.opacity = '1';
    if (st.tool !== 'water') {
      const s = history.undo.pop();
      if (s && st.tool === 'eraser') dctx.putImageData(s.data, 0, 0);
      updateHistoryButtons();
    }
  }

  /* ---------------- flood fill ---------------- */
  function floodFill(p, color, e) {
    const W = doc.width, H = doc.height;
    const img = dctx.getImageData(0, 0, W, H);
    const d = img.data;
    const mask = new Uint8Array(W * H);
    const tol = S.tol;
    const t2 = tol * tol * 3;
    let filled = 0;

    function fillFrom(sx, sy) {
      if (sx < 0 || sy < 0 || sx >= W || sy >= H || mask[sy * W + sx]) return;
      const i0 = (sy * W + sx) * 4;
      const r0 = d[i0], g0 = d[i0 + 1], b0 = d[i0 + 2], a0 = d[i0 + 3];
      const ok = (j) => {
        if (mask[j]) return false;
        const i = j * 4;
        const a = d[i + 3];
        if (a0 < 8 && a < 8) return true;
        const dr = d[i] - r0, dg = d[i + 1] - g0, db = d[i + 2] - b0, da = a - a0;
        return dr * dr + dg * dg + db * db + da * da * 1.5 <= t2;
      };
      const stack = [sx, sy];
      while (stack.length) {
        const y = stack.pop(), x = stack.pop();
        if (!ok(y * W + x)) continue;
        let l = x, rr = x;
        while (l > 0 && ok(y * W + l - 1)) l--;
        while (rr < W - 1 && ok(y * W + rr + 1)) rr++;
        for (let i = l; i <= rr; i++) mask[y * W + i] = 1;
        filled += rr - l + 1;
        for (const ny of [y - 1, y + 1]) {
          if (ny < 0 || ny >= H) continue;
          let inSpan = false;
          for (let i = l; i <= rr; i++) {
            const o = ok(ny * W + i);
            if (o && !inSpan) { stack.push(i, ny); inSpan = true; } else if (!o) inSpan = false;
          }
        }
      }
    }

    const pts = symMats().map((m) => m.transformPoint(new DOMPoint(p.x, p.y)));
    pts.forEach((q) => fillFrom(Math.floor(q.x), Math.floor(q.y)));
    if (!filled) return;

    // grow by 1px to cover anti-aliased edges
    const out = new ImageData(W, H);
    const od = out.data;
    const [cr, cg, cb] = hexToRgb(color);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const j = y * W + x;
        if (mask[j] || (x > 0 && mask[j - 1]) || (x < W - 1 && mask[j + 1]) || (y > 0 && mask[j - W]) || (y < H - 1 && mask[j + W])) {
          const i = j * 4;
          od[i] = cr; od[i + 1] = cg; od[i + 2] = cb; od[i + 3] = 255;
        }
      }
    }
    const tmp = document.createElement('canvas');
    tmp.width = W; tmp.height = H;
    tmp.getContext('2d').putImageData(out, 0, 0);

    pushUndo();
    filling = true;
    const r = boardRect();
    const c = toClient(p, r);
    const maxR = Math.max(...[[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => Math.hypot(x - p.x, y - p.y)));
    const t0 = now(), dur = 520;
    live.style.opacity = String(S.opacity / 100);
    const anim = () => {
      const t = clamp((now() - t0) / dur, 0, 1);
      const e2 = 1 - Math.pow(1 - t, 3);
      lctx.clearRect(0, 0, W, H);
      lctx.save();
      lctx.beginPath();
      pts.forEach((q) => lctx.arc(q.x, q.y, Math.max(1, e2 * maxR), 0, Math.PI * 2));
      lctx.clip();
      lctx.drawImage(tmp, 0, 0);
      lctx.restore();
      if (t < 1) requestAnimationFrame(anim);
      else { commitLive(); changed(); filling = false; }
    };
    requestAnimationFrame(anim);
    fx.ring(c.x, c.y, color, 70, { width: 4, decay: 0.025 });
    fx.ring(c.x, c.y, '#ffffff', 40, { width: 2, decay: 0.035 });
    fx.spark(c.x, c.y, color, { n: 14, speed: 4.5, size: 3.5 });
    if (S.splashes) water.disturb(p.x, p.y, 18 * (doc.width / r.width), 1.4);
    vibrate(12);
  }

  /* ---------------- eyedropper ---------------- */
  function pickColor(p, secondary, e) {
    const x = clamp(Math.floor(p.x), 0, doc.width - 1), y = clamp(Math.floor(p.y), 0, doc.height - 1);
    const d = dctx.getImageData(x, y, 1, 1).data;
    const a = d[3] / 255;
    const P = hexToRgb(S.paper);
    const hex = rgbToHex(d[0] * a + P[0] * (1 - a), d[1] * a + P[1] * (1 - a), d[2] * a + P[2] * (1 - a));
    setColor(hex, secondary);
    fx.ring(e.clientX, e.clientY, hex, 34, { width: 6, r0: 8 });
    fx.ring(e.clientX, e.clientY, '#ffffff', 24, { width: 1.5, r0: 6 });
    toast('Picked ' + hex.toUpperCase());
    setTool(S.prevTool && S.prevTool !== 'picker' ? S.prevTool : 'brush');
  }

  /* ---------------- text ---------------- */
  const textEl = $('#textEdit');
  let textOpen = null;
  function fontCss() { return (S.bold ? '700 ' : '500 ') + Math.max(12, S.size * 2) + 'px ' + FONTS[S.font]; }
  function openText(p, e) {
    const r = boardRect();
    textOpen = { p, k: doc.width / r.width, color: e.button === 2 ? S.secondary : S.primary };
    textEl.value = '';
    textEl.style.font = fontCss();
    textEl.style.color = textOpen.color;
    textEl.style.left = e.clientX + 'px';
    textEl.style.top = e.clientY + 'px';
    textEl.style.display = 'block';
    sizeText();
    textEl.focus();
    setTimeout(() => { if (textOpen) textEl.focus(); }, 30);
  }
  function sizeText() {
    textEl.style.width = '10px'; textEl.style.height = 'auto';
    textEl.style.width = (textEl.scrollWidth + 12) + 'px';
    textEl.style.height = textEl.scrollHeight + 'px';
  }
  function commitText() {
    if (!textOpen) return;
    const t = textOpen; textOpen = null;
    const val = textEl.value.replace(/\s+$/, '');
    textEl.style.display = 'none';
    textEl.blur();
    if (!val) return;
    pushUndo();
    const px = Math.max(12, S.size * 2) * t.k;
    dctx.save();
    dctx.font = (S.bold ? '700 ' : '500 ') + px + 'px ' + FONTS[S.font];
    dctx.fillStyle = t.color;
    dctx.textBaseline = 'top';
    val.split('\n').forEach((ln, i) => dctx.fillText(ln, t.p.x, t.p.y + i * px * 1.2 + px * 0.08));
    dctx.restore();
    changed();
    const c = toClient(t.p);
    fx.stars(c.x + 20, c.y + 10, [t.color, '#fff'], { n: 8, size: 8 });
  }
  textEl.addEventListener('input', sizeText);
  textEl.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commitText(); }
    else if (e.key === 'Escape') { textOpen = null; textEl.style.display = 'none'; }
  });
  textEl.addEventListener('blur', () => setTimeout(commitText, 0));

  /* ---------------- effects ---------------- */
  function applyFilter(f) {
    if (stroke) return;
    pushUndo();
    crossfade(() => { f.run(doc); changed(); }, 750);
    const r = boardRect();
    fx.sweep({ x: r.left, y: r.top, w: r.width, h: r.height });
    toast(f.name + ' ✦');
  }

  function buildEffectPreviews() {
    const grid = $('#fxGrid');
    const tw = 240, th = 180;
    const base = document.createElement('canvas');
    base.width = tw; base.height = th;
    const b = base.getContext('2d');
    const s = Math.max(tw / doc.width, th / doc.height);
    b.drawImage(doc, (tw - doc.width * s) / 2, (th - doc.height * s) / 2, doc.width * s, doc.height * s);
    if (isBlank) {
      // a little demo scene so previews look alive on an empty canvas
      const g = b.createLinearGradient(0, 0, tw, th);
      g.addColorStop(0, '#7c5cff'); g.addColorStop(0.5, '#ff4fa3'); g.addColorStop(1, '#ffb547');
      b.fillStyle = g;
      b.beginPath(); b.arc(tw * 0.38, th * 0.5, 52, 0, Math.PI * 2); b.fill();
      b.fillStyle = '#2dd4bf';
      b.fillRect(tw * 0.58, th * 0.22, 64, 64);
      b.strokeStyle = '#1b1830'; b.lineWidth = 6; b.lineCap = 'round';
      b.beginPath(); b.moveTo(20, th - 30); b.bezierCurveTo(80, th - 90, 150, th, tw - 20, th - 50); b.stroke();
    }
    grid.innerHTML = '';
    window.EtchFilters.forEach((f, i) => {
      const card = document.createElement('button');
      card.className = 'fx-card';
      card.style.animationDelay = (i * 30) + 'ms';
      const work = document.createElement('canvas');
      work.width = tw; work.height = th;
      work.getContext('2d').drawImage(base, 0, 0);
      try { f.run(work); } catch (err) { /* ignore preview errors */ }
      const c = document.createElement('canvas');
      c.width = tw; c.height = th;
      const cx = c.getContext('2d');
      cx.fillStyle = S.paper; cx.fillRect(0, 0, tw, th);
      cx.drawImage(work, 0, 0);
      card.appendChild(c);
      card.insertAdjacentHTML('beforeend', '<span>' + f.name + '</span>');
      card.addEventListener('click', () => { closeModal(); setTimeout(() => applyFilter(f), 180); });
      grid.appendChild(card);
    });
  }

  const modal = $('#effects');
  function openModal() { commitText(); buildEffectPreviews(); modal.classList.add('open'); $('#scrim').classList.add('on'); }
  function closeModal() { modal.classList.remove('open'); if (!$('#panel').classList.contains('open')) $('#scrim').classList.remove('on'); }
  modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('[data-close]')) closeModal(); });

  function splash() {
    if (!water.ok) { toast('Liquid effects need WebGL'); return; }
    const W = doc.width, H = doc.height;
    for (let i = 0; i < 7; i++) setTimeout(() => water.disturb(Math.random() * W, Math.random() * H, W / 40 + Math.random() * W / 30, 1.8), i * 90);
  }
  function toggleRain() {
    if (!water.ok) { toast('Liquid effects need WebGL'); return; }
    water.setRain(!water.rain);
    $('#rainBtn').classList.toggle('on', water.rain);
    $('#rainBtn2').classList.toggle('on', water.rain);
    toast(water.rain ? 'It’s raining on your canvas ☔' : 'Rain stopped');
  }
  function freezeRipples() {
    const data = water.capture();
    if (!data) { toast('Make some ripples first — try the Water tool'); return; }
    pushUndo();
    if (water.rain) toggleRain();
    dctx.putImageData(data, 0, 0);
    water.stop();
    changed();
    const r = boardRect();
    fx.sweep({ x: r.left, y: r.top, w: r.width, h: r.height });
    toast('Ripples frozen into your art ❄');
  }

  /* ---------------- shake to clear ---------------- */
  let lastShake = 0;
  function shake() {
    if (stroke || now() - lastShake < 900) return;
    lastShake = now();
    commitText();
    pushUndo();
    const W = doc.width, H = doc.height;
    const data = history.undo[history.undo.length - 1].data.data;
    const r = boardRect();
    let spawned = 0;
    for (let i = 0; i < 2400 && spawned < 320; i++) {
      const x = (Math.random() * W) | 0, y = (Math.random() * H) | 0;
      const j = (y * W + x) * 4;
      if (data[j + 3] > 60) {
        spawned++;
        const c = toClient({ x, y }, r);
        fx.dust(c.x, c.y, 'rgb(' + data[j] + ',' + data[j + 1] + ',' + data[j + 2] + ')', { size: 5 });
      }
    }
    gctx.clearRect(0, 0, ghost.width, ghost.height);
    gctx.drawImage(doc, 0, 0);
    ghost.style.transition = 'none'; ghost.style.opacity = '1';
    ghost.classList.remove('dissolve'); void ghost.offsetWidth; ghost.classList.add('dissolve');
    board.classList.remove('shaking'); void board.offsetWidth; board.classList.add('shaking');
    setTimeout(() => { board.classList.remove('shaking'); }, 750);
    clearTimeout(crossT);
    crossT = setTimeout(() => { ghost.classList.remove('dissolve'); gctx.clearRect(0, 0, ghost.width, ghost.height); }, 950);
    dctx.clearRect(0, 0, W, H);
    changed();
    if (S.splashes) splash();
    vibrate([40, 50, 40]);
    toast('Shaken clean — undo brings it back');
  }

  let motionBound = false;
  const motionHits = [];
  function onMotion(e) {
    if (!S.motion) return;
    const a = e.acceleration && e.acceleration.x != null ? e.acceleration : null;
    if (!a) return;
    const m = Math.hypot(a.x || 0, a.y || 0, a.z || 0);
    if (m > 17) {
      const t = now();
      motionHits.push(t);
      while (motionHits.length && t - motionHits[0] > 900) motionHits.shift();
      if (motionHits.length >= 4) { motionHits.length = 0; shake(); }
    }
  }
  function enableMotion(on) {
    if (!on) { S.motion = false; saveSettings(); return; }
    const bind = () => { if (!motionBound) { window.addEventListener('devicemotion', onMotion); motionBound = true; } S.motion = true; saveSettings(); };
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      DeviceMotionEvent.requestPermission().then((st) => {
        if (st === 'granted') { bind(); toast('Shake your device to clear ✦'); }
        else { $('#motion').checked = false; S.motion = false; toast('Motion access was declined'); }
      }).catch(() => { $('#motion').checked = false; });
    } else bind();
  }

  /* ---------------- file ops ---------------- */
  function newCanvas() {
    if (stroke) return;
    commitText();
    pushUndo();
    crossfade(() => {
      const [w, h] = fitDocSize();
      if (w !== doc.width || h !== doc.height) setDocSize(w, h);
      else dctx.clearRect(0, 0, doc.width, doc.height);
      changed();
    }, 500);
    toast('Fresh canvas ✦');
  }

  function loadImageFile(file) {
    if (!file || !/^image\//.test(file.type)) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      pushUndo();
      crossfade(() => {
        dctx.clearRect(0, 0, doc.width, doc.height);
        const s = Math.min(doc.width / img.width, doc.height / img.height);
        const w = img.width * s, h = img.height * s;
        dctx.imageSmoothingQuality = 'high';
        dctx.drawImage(img, (doc.width - w) / 2, (doc.height - h) / 2, w, h);
        changed();
      }, 600);
      URL.revokeObjectURL(url);
      toast('Opened ' + (file.name || 'image'));
    };
    img.onerror = () => toast('Could not open that image');
    img.src = url;
  }

  function flattened() {
    const c = document.createElement('canvas');
    c.width = doc.width; c.height = doc.height;
    const x = c.getContext('2d');
    x.fillStyle = S.paper; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(doc, 0, 0);
    return c;
  }

  async function savePNG() {
    commitText();
    const c = flattened();
    const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
    if (!blob) { toast('Could not export'); return; }
    const d = new Date();
    const name = 'etch-studio-' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' +
      String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0') + String(d.getSeconds()).padStart(2, '0') + '.png';
    if (coarse && navigator.canShare) {
      try {
        const file = new File([blob], name, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: 'Etch Studio' });
          celebrate('Shared ✦');
          return;
        }
      } catch (err) { if (err && err.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    celebrate('Saved ' + name);
  }
  function celebrate(msg) { fx.confetti(150); toast(msg); vibrate(20); }

  /* ---------------- autosave (IndexedDB) ---------------- */
  let dbP = null;
  function db() {
    if (!('indexedDB' in window)) return Promise.reject(new Error('no idb'));
    if (!dbP) {
      dbP = new Promise((res, rej) => {
        const r = indexedDB.open('etch-studio', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
    }
    return dbP;
  }
  async function idbSet(k, v) {
    const d = await db();
    return new Promise((res, rej) => { const tx = d.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
  }
  async function idbGet(k) {
    const d = await db();
    return new Promise((res, rej) => { const tx = d.transaction('kv', 'readonly'); const q = tx.objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  }
  let autosaveT = 0;
  function scheduleAutosave() { clearTimeout(autosaveT); autosaveT = setTimeout(autosave, 900); }
  function autosave() {
    clearTimeout(autosaveT);
    doc.toBlob((b) => { if (b) idbSet('art', { blob: b, w: doc.width, h: doc.height, blank: isBlank }).catch(() => {}); }, 'image/png');
  }
  async function restoreAutosave() {
    try {
      const v = await idbGet('art');
      if (!v || !v.blob || v.blank) return;
      const bmp = await createImageBitmap(v.blob);
      if (v.w === doc.width && v.h === doc.height) dctx.drawImage(bmp, 0, 0);
      else {
        const s = Math.min(doc.width / bmp.width, doc.height / bmp.height);
        dctx.drawImage(bmp, (doc.width - bmp.width * s) / 2, (doc.height - bmp.height * s) / 2, bmp.width * s, bmp.height * s);
      }
      isBlank = false;
      $('#hint').classList.add('gone');
      water.markDirty();
    } catch (e) { /* first run or private mode */ }
  }

  /* ---------------- UI: toolbar ---------------- */
  const toolbar = $('#toolbar');
  const indicator = $('#toolIndicator');
  TOOLS.forEach((t) => {
    if (t.sep) { toolbar.insertAdjacentHTML('beforeend', '<span class="tool-sep"></span>'); return; }
    const b = document.createElement('button');
    b.className = 'tool';
    b.dataset.tool = t.id;
    b.dataset.tip = t.name + '  ' + t.key.toUpperCase();
    b.setAttribute('aria-label', t.name);
    b.innerHTML = icon(t.id);
    b.addEventListener('click', () => setTool(t.id));
    toolbar.appendChild(b);
  });
  const dockBtn = document.createElement('button');
  dockBtn.className = 'tool dock-only';
  dockBtn.setAttribute('aria-label', 'Colors & options');
  dockBtn.innerHTML = '<span class="dock-color" id="dockColor">' + icon('sliders') + '</span>';
  dockBtn.addEventListener('click', () => openSheet());
  toolbar.appendChild(dockBtn);

  function moveIndicator() {
    const b = toolbar.querySelector('.tool[data-tool="' + S.tool + '"]');
    if (!b) return;
    indicator.style.transform = 'translate(' + b.offsetLeft + 'px,' + b.offsetTop + 'px)';
  }

  function setTool(id) {
    if (!TOOL[id]) return;
    commitText();
    if (stroke) cancelStroke();
    if (id === 'picker' && S.tool !== 'picker') S.prevTool = S.tool;
    S.tool = id;
    $$('.tool[data-tool]').forEach((b) => b.classList.toggle('active', b.dataset.tool === id));
    const btn = toolbar.querySelector('.tool[data-tool="' + id + '"]');
    moveIndicator();
    if (btn && btn.scrollIntoView && coarse) btn.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    const t = TOOL[id];
    $('#toolHeadIcon').innerHTML = icon(id);
    $('#toolName').textContent = t.name;
    $('#toolDesc').textContent = t.desc;
    const head = $('#toolHead'); head.classList.remove('swap'); void head.offsetWidth; head.classList.add('swap');
    $$('.sec[data-show]').forEach((s) => { s.hidden = !t.props.includes(s.dataset.show); });
    $('#sizeLabel').textContent = id === 'text' ? 'Text size' : id === 'shapes' ? 'Line width' : id === 'water' ? 'Ripple size' : 'Size';
    board.classList.toggle('nocursor', !coarse && (BRUSHLIKE.includes(id) || id === 'eraser' || id === 'water'));
    drawGuides();
    saveSettings();
  }

  /* ---------------- UI: panel ---------------- */
  const swatchesEl = $('#swatches');
  SWATCHES.forEach((c) => {
    const b = document.createElement('button');
    b.className = 'swatch'; b.style.background = c; b.dataset.c = c;
    b.setAttribute('aria-label', c);
    swatchesEl.appendChild(b);
  });
  function bindSwatchEvents(container) {
    container.addEventListener('click', (e) => { const b = e.target.closest('.swatch'); if (b) setColor(b.dataset.c, false, b); });
    container.addEventListener('contextmenu', (e) => { const b = e.target.closest('.swatch'); if (b) { e.preventDefault(); setColor(b.dataset.c, true, b); } });
    let lpT = 0;
    container.addEventListener('touchstart', (e) => {
      const b = e.target.closest('.swatch'); if (!b) return;
      lpT = setTimeout(() => { lpT = -1; setColor(b.dataset.c, true, b); vibrate(15); }, 450);
    }, { passive: true });
    container.addEventListener('touchend', (e) => { if (lpT === -1) e.preventDefault(); clearTimeout(lpT); lpT = 0; });
    container.addEventListener('touchmove', () => { clearTimeout(lpT); }, { passive: true });
  }
  bindSwatchEvents(swatchesEl);
  bindSwatchEvents($('#recent'));

  function setColor(hex, secondary, srcEl) {
    hex = hex.toLowerCase();
    if (secondary) S.secondary = hex; else S.primary = hex;
    if (!secondary) {
      S.recent = [hex].concat((S.recent || []).filter((c) => c !== hex)).slice(0, 10);
    }
    renderColors();
    if (srcEl && srcEl.getBoundingClientRect) {
      const r = srcEl.getBoundingClientRect();
      fx.ring(r.left + r.width / 2, r.top + r.height / 2, hex, 26, { r0: 6, width: 3 });
    }
    saveSettings();
  }
  function renderColors() {
    $('#chipPrimary').style.background = S.primary;
    $('#chipSecondary').style.background = S.secondary;
    $('#colorInput').value = S.primary;
    $('#dockColor').style.background = S.primary;
    $$('.swatch', swatchesEl).forEach((b) => b.classList.toggle('on', b.dataset.c === S.primary));
    const rec = $('#recent');
    rec.innerHTML = '';
    (S.recent || []).filter((c) => !SWATCHES.includes(c)).slice(0, 10).forEach((c) => {
      const b = document.createElement('button');
      b.className = 'swatch'; b.style.background = c; b.dataset.c = c;
      b.setAttribute('aria-label', 'Recent ' + c);
      rec.appendChild(b);
    });
  }
  function swapColors() {
    const t = S.primary; S.primary = S.secondary; S.secondary = t;
    renderColors();
    const ch = $('#chips'); ch.classList.remove('swapping'); void ch.offsetWidth; ch.classList.add('swapping');
    saveSettings();
  }
  $('#swapColors').addEventListener('click', swapColors);
  $('#chipSecondary').addEventListener('click', swapColors);
  $('#chipPrimary').addEventListener('click', () => $('#colorInput').click());
  $('#colorInput').addEventListener('input', (e) => { S.primary = e.target.value; renderColors(); saveSettings(); });
  $('#colorInput').addEventListener('change', (e) => setColor(e.target.value, false));

  function bindRange(id, key, fmt, after) {
    const el = $('#' + id), out = $('#' + id.replace(/N$/, '') + 'Out');
    const upd = () => {
      const p = (el.value - el.min) / (el.max - el.min) * 100;
      el.style.setProperty('--p', p + '%');
      if (out) out.textContent = fmt(+el.value);
    };
    el.value = S[key];
    upd();
    el.addEventListener('input', () => { S[key] = +el.value; upd(); if (after) after(); saveSettings(); });
    return { set(v) { el.value = v; S[key] = +el.value; upd(); if (after) after(); } };
  }
  const sizeR = bindRange('size', 'size', (v) => v + ' px', () => showSizePreview());
  bindRange('opacity', 'opacity', (v) => v + '%');
  bindRange('smooth', 'smooth', (v) => v + '%');
  bindRange('gridN', 'gridN', (v) => v + ' × ' + v, drawGuides);
  bindRange('tol', 'tol', (v) => v);

  let sizePrevT = 0;
  function showSizePreview() {
    if (coarse) return;
    const r = boardRect();
    fx.cursor({ x: r.left + r.width / 2, y: r.top + r.height / 2, r: S.size / 2, color: S.primary });
    clearTimeout(sizePrevT);
    sizePrevT = setTimeout(() => fx.cursor(null), 700);
  }

  function bindSeg(id, key, after) {
    const el = $('#' + id);
    const upd = () => $$('button', el).forEach((b) => b.classList.toggle('on', b.dataset.v === S[key]));
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S[key] = b.dataset.v; upd(); if (after) after(); saveSettings(); });
    upd();
    return upd;
  }
  const shapeSeg = $('#shapeSeg');
  SHAPES.forEach((s) => { shapeSeg.insertAdjacentHTML('beforeend', '<button data-v="' + s + '" aria-label="' + s + '">' + icon(s) + '</button>'); });
  bindSeg('shapeSeg', 'shape');
  bindSeg('fillSeg', 'fillMode');
  const updSym = bindSeg('symSeg', 'sym', drawGuides);

  function bindToggle(id, key, fn) {
    const el = $('#' + id);
    el.checked = !!S[key];
    el.addEventListener('change', () => { if (fn) fn(el.checked); else { S[key] = el.checked; saveSettings(); } });
  }
  bindToggle('showGrid', 'showGrid', (v) => { S.showGrid = v; drawGuides(); saveSettings(); });
  bindToggle('bold', 'bold');
  bindToggle('sparkles', 'sparkles');
  bindToggle('splashes', 'splashes');
  $('#font').value = S.font;
  $('#font').addEventListener('change', (e) => { S.font = e.target.value; saveSettings(); });

  if (typeof DeviceMotionEvent !== 'undefined' && coarse) {
    $('#motionRow').hidden = false;
    $('#motion').checked = !!S.motion;
    if (S.motion && typeof DeviceMotionEvent.requestPermission !== 'function') enableMotion(true);
    else if (S.motion) { S.motion = false; $('#motion').checked = false; }
    $('#motion').addEventListener('change', (e) => enableMotion(e.target.checked));
  }

  const papersEl = $('#papers');
  PAPERS.forEach((p) => {
    const b = document.createElement('button');
    b.className = 'paper'; b.dataset.v = p.id; b.textContent = p.name;
    b.style.background = p.id;
    b.style.color = luminance(p.id) > 0.5 ? '#1b1830' : '#fff';
    b.addEventListener('click', () => setPaper(p.id));
    papersEl.appendChild(b);
  });
  function setPaper(hex) {
    S.paper = hex;
    document.documentElement.style.setProperty('--paper', hex);
    document.body.classList.toggle('dark-paper', luminance(hex) < 0.4);
    water.setPaper(hex);
    $$('.paper', papersEl).forEach((b) => b.classList.toggle('on', b.dataset.v === hex));
    drawGuides();
    saveSettings();
  }

  $('#rainBtn').addEventListener('click', toggleRain);
  $('#freezeBtn').addEventListener('click', freezeRipples);

  const mod = isMac ? '⌘' : 'Ctrl';
  $('#foot').innerHTML = coarse
    ? 'Two-finger tap = undo · three-finger tap = redo · long-press a swatch to set the second color.'
    : 'Right-click paints with the second color. <kbd>' + mod + '</kbd>+<kbd>Z</kbd> undo · <kbd>X</kbd> swap colors · <kbd>[</kbd> <kbd>]</kbd> size · <kbd>M</kbd> symmetry · <kbd>Shift</kbd>+<kbd>E</kbd> effects · tool keys in tooltips.';
  $('#hintSmall').textContent = coarse ? 'Two-finger tap to undo' : 'Right-click paints with your second color';

  /* ---------------- sheet (mobile) ---------------- */
  const panel = $('#panel');
  function openSheet() { panel.classList.add('open'); $('#scrim').classList.add('on'); }
  function closeSheet() { if (panel.classList.contains('open')) { panel.classList.remove('open'); if (!modal.classList.contains('open')) $('#scrim').classList.remove('on'); } }
  $('#scrim').addEventListener('click', () => { closeSheet(); closeModal(); });
  (function sheetDrag() {
    let y0 = null, dy = 0;
    panel.addEventListener('touchstart', (e) => { if (panel.scrollTop <= 0 && e.target.closest('.sheet-handle, .tool-head')) { y0 = e.touches[0].clientY; dy = 0; panel.style.transition = 'none'; } }, { passive: true });
    panel.addEventListener('touchmove', (e) => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); panel.style.transform = 'translateY(' + dy + 'px)'; }, { passive: true });
    panel.addEventListener('touchend', () => { if (y0 == null) return; panel.style.transition = ''; panel.style.transform = ''; if (dy > 80) closeSheet(); y0 = null; });
  })();

  /* ---------------- actions ---------------- */
  const ACTIONS = {
    new: newCanvas,
    open: () => $('#fileInput').click(),
    save: savePNG,
    undo, redo,
    effects: openModal,
    shake: () => { closeModal(); setTimeout(shake, modal.classList.contains('open') ? 200 : 0); },
    splash: () => { closeModal(); setTimeout(splash, 200); },
    rain: () => { closeModal(); toggleRain(); },
    freeze: () => { closeModal(); setTimeout(freezeRipples, 150); }
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]');
    if (b && ACTIONS[b.dataset.action]) ACTIONS[b.dataset.action]();
  });
  $('#fileInput').addEventListener('change', (e) => { loadImageFile(e.target.files[0]); e.target.value = ''; });

  // drag & drop and paste
  let dragDepth = 0;
  window.addEventListener('dragenter', (e) => { if (e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files')) { dragDepth++; $('#drop').classList.add('on'); } });
  window.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) $('#drop').classList.remove('on'); });
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => {
    e.preventDefault(); dragDepth = 0; $('#drop').classList.remove('on');
    const f = e.dataTransfer && e.dataTransfer.files[0];
    if (f) loadImageFile(f);
  });
  window.addEventListener('paste', (e) => {
    if (textOpen) return;
    const item = Array.from((e.clipboardData && e.clipboardData.items) || []).find((i) => i.type.startsWith('image/'));
    if (item) loadImageFile(item.getAsFile());
  });

  /* ---------------- keyboard ---------------- */
  window.addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input, textarea, select')) return;
    const k = e.key.toLowerCase();
    const cmd = e.metaKey || e.ctrlKey;
    if (cmd) {
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); redo(); }
      else if (k === 's') { e.preventDefault(); savePNG(); }
      else if (k === 'o') { e.preventDefault(); $('#fileInput').click(); }
      return;
    }
    if (e.altKey) return;
    if (k === 'escape') { closeModal(); closeSheet(); if (stroke) cancelStroke(); return; }
    if (e.shiftKey && k === 'e') { openModal(); return; }
    if (k === 'x') { swapColors(); return; }
    if (k === '[') { sizeR.set(Math.max(1, S.size - (S.size > 20 ? 4 : 1))); showSizePreview(); return; }
    if (k === ']') { sizeR.set(Math.min(120, S.size + (S.size >= 20 ? 4 : 1))); showSizePreview(); return; }
    if (k === 'm') {
      S.sym = SYM_ORDER[(SYM_ORDER.indexOf(S.sym) + 1) % SYM_ORDER.length];
      updSym(); drawGuides(); saveSettings();
      toast('Symmetry: ' + $('#symSeg button[data-v="' + S.sym + '"]').textContent);
      return;
    }
    const t = TOOLS.find((tt) => tt.key === k);
    if (t && !e.shiftKey) setTool(t.id);
  });

  /* ---------------- board events ---------------- */
  board.addEventListener('pointerdown', onPointerDown);
  board.addEventListener('pointermove', onPointerMove);
  board.addEventListener('pointerup', onPointerUp);
  board.addEventListener('pointercancel', (e) => {
    if (e.pointerType === 'touch') { touches.delete(e.pointerId); if (!touches.size) gesture = null; }
    if (stroke && e.pointerId === stroke.id) endStroke(e);
  });
  board.addEventListener('contextmenu', (e) => e.preventDefault());

  // brush cursor
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const r = boardRect();
    const overUi = e.target && e.target.closest && e.target.closest('.glass, .modal');
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom && !overUi;
    if (!inside || !board.classList.contains('nocursor')) { fx.cursor(null); return; }
    if (S.tool === 'pixel') {
      const p = toDoc(e, r);
      const cs = cellSize();
      const x0 = Math.floor(p.x / cs) * cs, y0 = Math.floor(p.y / cs) * cs;
      const a = toClient({ x: x0, y: y0 }, r);
      const sc = r.width / doc.width;
      fx.cursor({ kind: 'rect', x: a.x, y: a.y, w: cs * sc, h: cs * sc });
    } else {
      const rad = S.tool === 'spray' ? S.size * 1.3 : S.tool === 'water' ? S.size * 1.1 : S.size / 2;
      fx.cursor({ x: e.clientX, y: e.clientY, r: rad, color: S.tool === 'eraser' || S.tool === 'water' ? null : S.primary });
    }
  });
  document.addEventListener('pointerleave', () => fx.cursor(null));

  /* ---------------- misc ---------------- */
  function toast(msg) {
    const box = $('#toasts');
    const el = document.createElement('div');
    el.className = 'toast'; el.textContent = msg;
    box.appendChild(el);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 380); }, 2100);
  }
  function vibrate(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* ignore */ } }

  let resizeT = 0;
  new ResizeObserver(() => {
    layoutBoard();
    clearTimeout(resizeT);
    resizeT = setTimeout(moveIndicator, 60);
  }).observe(stage);
  window.addEventListener('orientationchange', () => setTimeout(layoutBoard, 250));
  document.addEventListener('visibilitychange', () => { if (document.hidden) autosave(); });
  window.addEventListener('pagehide', autosave);

  // public API (used by the desktop shell menus)
  window.EtchStudio = {
    action(name) { if (ACTIONS[name]) ACTIONS[name](); },
    setTool,
    get state() { return S; }
  };

  /* ---------------- boot ---------------- */
  const [w0, h0] = fitDocSize();
  setDocSize(w0, h0);
  setPaper(S.paper);
  renderColors();
  setTool(S.tool);
  updateHistoryButtons();
  restoreAutosave();
  requestAnimationFrame(() => requestAnimationFrame(moveIndicator));
  setTimeout(moveIndicator, 900);
  setTimeout(() => {
    if (!water.ok) return;
    const W = doc.width, H = doc.height;
    water.disturb(W / 2, H / 2, W / 22, 1.2);
  }, 900);

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !params.get('desktop')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
