/* Etch Studio — image effects. Each effect mutates a 2D canvas in place. */
(function () {
  'use strict';

  function px(cnv, fn) {
    const ctx = cnv.getContext('2d');
    const img = ctx.getImageData(0, 0, cnv.width, cnv.height);
    fn(img.data, cnv.width, cnv.height, img);
    ctx.putImageData(img, 0, 0);
  }

  function copyOf(cnv, w, h) {
    const c = document.createElement('canvas');
    c.width = w || cnv.width; c.height = h || cnv.height;
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(cnv, 0, 0, c.width, c.height);
    return c;
  }

  function matrix(m) {
    return (cnv) => px(cnv, (d) => {
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        d[i] = r * m[0] + g * m[1] + b * m[2];
        d[i + 1] = r * m[3] + g * m[4] + b * m[5];
        d[i + 2] = r * m[6] + g * m[7] + b * m[8];
      }
    });
  }

  function hueMatrix(deg) {
    const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return [
      0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928,
      0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.140, 0.072 - c * 0.072 - s * 0.283,
      0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072
    ];
  }

  function soften(cnv, factor) {
    const w = cnv.width, h = cnv.height;
    const small = copyOf(cnv, Math.max(1, Math.round(w / factor)), Math.max(1, Math.round(h / factor)));
    const tiny = copyOf(small, Math.max(1, Math.round(small.width / 2)), Math.max(1, Math.round(small.height / 2)));
    const back = copyOf(tiny, small.width, small.height);
    return back;
  }

  const FILTERS = [
    { id: 'invert', name: 'Invert', run: (c) => px(c, (d) => { for (let i = 0; i < d.length; i += 4) { d[i] = 255 - d[i]; d[i + 1] = 255 - d[i + 1]; d[i + 2] = 255 - d[i + 2]; } }) },
    { id: 'mono', name: 'Noir', run: (c) => px(c, (d) => {
      for (let i = 0; i < d.length; i += 4) {
        let l = d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722;
        l = 255 / (1 + Math.exp(-(l - 128) / 38));
        d[i] = d[i + 1] = d[i + 2] = l;
      }
    }) },
    { id: 'sepia', name: 'Sepia', run: matrix([0.393, 0.769, 0.189, 0.349, 0.686, 0.168, 0.272, 0.534, 0.131]) },
    { id: 'hue', name: 'Hue Shift', run: (c) => matrix(hueMatrix(72))(c) },
    { id: 'posterize', name: 'Pop Art', run: (c) => px(c, (d) => {
      const L = 4, k = 255 / (L - 1);
      for (let i = 0; i < d.length; i += 4) {
        for (let j = 0; j < 3; j++) {
          let v = d[i + j];
          v = Math.min(255, (v - 128) * 1.25 + 128);
          d[i + j] = Math.round(Math.max(0, v) / k) * k;
        }
      }
    }) },
    { id: 'pixelate', name: 'Pixelate', run: (c) => {
      const s = Math.max(4, Math.round(c.width / 90));
      const small = copyOf(c, Math.ceil(c.width / s), Math.ceil(c.height / s));
      const x = c.getContext('2d');
      x.clearRect(0, 0, c.width, c.height);
      x.imageSmoothingEnabled = false;
      x.drawImage(small, 0, 0, small.width * s, small.height * s);
      x.imageSmoothingEnabled = true;
    } },
    { id: 'blur', name: 'Dreamy', run: (c) => {
      const b = soften(c, Math.max(3, c.width / 260));
      const x = c.getContext('2d');
      x.save();
      x.globalAlpha = 0.85;
      x.imageSmoothingQuality = 'high';
      x.drawImage(b, 0, 0, c.width, c.height);
      x.restore();
    } },
    { id: 'bloom', name: 'Bloom', run: (c) => {
      const b = soften(c, Math.max(6, c.width / 120));
      const x = c.getContext('2d');
      x.save();
      x.globalCompositeOperation = 'lighter';
      x.globalAlpha = 0.75;
      x.imageSmoothingQuality = 'high';
      x.drawImage(b, 0, 0, c.width, c.height);
      x.globalAlpha = 0.45;
      x.drawImage(b, 0, 0, c.width, c.height);
      x.restore();
    } },
    { id: 'rgbsplit', name: 'Glitch', run: (c) => {
      const x = c.getContext('2d');
      const w = c.width, h = c.height;
      const src = x.getImageData(0, 0, w, h).data;
      const out = x.createImageData(w, h);
      const d = out.data;
      const o = Math.max(2, Math.round(w / 180));
      for (let y = 0; y < h; y++) {
        const band = Math.sin(y / h * 40) > 0.96 ? o * 3 : 0;
        for (let xx = 0; xx < w; xx++) {
          const i = (y * w + xx) * 4;
          const rx = Math.min(w - 1, Math.max(0, xx - o - band));
          const bx = Math.min(w - 1, Math.max(0, xx + o - band));
          const gx = Math.min(w - 1, Math.max(0, xx - band));
          const ri = (y * w + rx) * 4, gi = (y * w + gx) * 4, bi = (y * w + bx) * 4;
          d[i] = src[ri]; d[i + 1] = src[gi + 1]; d[i + 2] = src[bi + 2];
          d[i + 3] = Math.max(src[ri + 3], src[gi + 3], src[bi + 3]);
        }
      }
      x.putImageData(out, 0, 0);
    } },
    { id: 'kaleido', name: 'Kaleido', run: (c) => {
      const t = copyOf(c);
      const x = c.getContext('2d');
      const w = c.width, h = c.height, cx = w / 2, cy = h / 2, R = Math.hypot(w, h);
      const n = 8, seg = Math.PI * 2 / n;
      x.clearRect(0, 0, w, h);
      for (let k = 0; k < n; k++) {
        x.save();
        x.translate(cx, cy);
        x.rotate(k * seg);
        if (k % 2) { x.rotate(seg); x.scale(1, -1); }
        x.beginPath();
        x.moveTo(0, 0);
        x.lineTo(R, 0);
        x.lineTo(Math.cos(seg) * R, Math.sin(seg) * R);
        x.closePath();
        x.clip();
        x.drawImage(t, -cx, -cy);
        x.restore();
      }
    } },
    { id: 'mirror', name: 'Mirror', run: (c) => {
      const x = c.getContext('2d');
      const w = c.width, h = c.height;
      const t = copyOf(c);
      x.clearRect(Math.floor(w / 2), 0, w, h);
      x.save();
      x.translate(w, 0); x.scale(-1, 1);
      x.drawImage(t, 0, 0, Math.ceil(w / 2), h, 0, 0, Math.ceil(w / 2), h);
      x.restore();
    } },
    { id: 'swirl', name: 'Swirl', run: (c) => {
      const x = c.getContext('2d');
      const w = c.width, h = c.height;
      const src = x.getImageData(0, 0, w, h).data;
      const out = x.createImageData(w, h);
      const d = out.data;
      const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.55, strength = 2.6;
      for (let y = 0; y < h; y++) {
        for (let xx = 0; xx < w; xx++) {
          const dx = xx - cx, dy = y - cy;
          const r = Math.sqrt(dx * dx + dy * dy);
          let sx = xx, sy = y;
          if (r < R) {
            const f = 1 - r / R;
            const a = strength * f * f;
            const cs = Math.cos(a), sn = Math.sin(a);
            sx = Math.round(cx + dx * cs - dy * sn);
            sy = Math.round(cy + dx * sn + dy * cs);
          }
          const i = (y * w + xx) * 4;
          if (sx >= 0 && sx < w && sy >= 0 && sy < h) {
            const j = (sy * w + sx) * 4;
            d[i] = src[j]; d[i + 1] = src[j + 1]; d[i + 2] = src[j + 2]; d[i + 3] = src[j + 3];
          }
        }
      }
      x.putImageData(out, 0, 0);
    } }
  ];

  window.EtchFilters = FILTERS;
})();
