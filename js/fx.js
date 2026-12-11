/* Etch Studio — particle & overlay effects layer (screen space, CSS pixels). */
(function () {
  'use strict';

  function FX(canvas) {
    const ctx = canvas.getContext('2d');
    const P = [];
    const MAX = 900;
    let W = 0, H = 0, dpr = 1, raf = 0, last = performance.now();
    let cursor = null;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      kick();
    }

    function kick() { if (!raf) raf = requestAnimationFrame(loop); }

    function add(p) {
      if (P.length >= MAX) P.shift();
      p.life = 1;
      p.decay = p.decay || 0.02;
      P.push(p);
      kick();
    }

    const rnd = (a, b) => a + Math.random() * (b - a);

    function starPath(x, y, r, rot) {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = rot + i * Math.PI / 4;
        const rr = i % 2 ? r * 0.28 : r;
        ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      ctx.closePath();
    }

    function loop(t) {
      raf = 0;
      const dt = Math.min(3, (t - last) / 16.67);
      last = t;
      ctx.clearRect(0, 0, W, H);

      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i];
        p.life -= p.decay * dt;
        if (p.life <= 0) { P.splice(i, 1); continue; }
        const a = Math.max(0, p.life);
        switch (p.type) {
          case 'spark':
          case 'dust': {
            p.vx *= p.drag || 0.98; p.vy = p.vy * (p.drag || 0.98) + (p.g || 0) * dt;
            p.x += p.vx * dt; p.y += p.vy * dt;
            ctx.globalAlpha = a;
            ctx.fillStyle = p.color;
            if (p.type === 'dust') ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
            else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.4 + a * 0.6), 0, Math.PI * 2); ctx.fill(); }
            break;
          }
          case 'star': {
            p.vx *= 0.96; p.vy = p.vy * 0.96 + (p.g || 0) * dt;
            p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt;
            ctx.globalAlpha = a;
            ctx.fillStyle = p.color;
            starPath(p.x, p.y, p.size * (0.3 + 0.7 * Math.sin(a * Math.PI)), p.rot);
            ctx.fill();
            break;
          }
          case 'ring': {
            const e = 1 - a;
            const r = p.r0 + (p.r1 - p.r0) * (1 - Math.pow(1 - e, 3));
            ctx.globalAlpha = a * 0.9;
            ctx.strokeStyle = p.color;
            ctx.lineWidth = (p.width || 2.5) * a + 0.5;
            ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
            break;
          }
          case 'square': {
            const s = p.size * (1 + (1 - a) * 0.9);
            ctx.globalAlpha = a * 0.9;
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 2;
            ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
            break;
          }
          case 'confetti': {
            p.vx *= 0.985; p.vy = p.vy * 0.985 + 0.22 * dt;
            p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt; p.flip += 0.15 * dt;
            ctx.save();
            ctx.globalAlpha = Math.min(1, a * 2);
            ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.cos(p.flip));
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
            ctx.restore();
            break;
          }
          case 'sweep': {
            const e = 1 - a;
            const { x, y, w, h } = p.rect;
            const pos = x - w * 0.5 + (w * 2) * e;
            ctx.save();
            ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
            const g = ctx.createLinearGradient(pos - w * 0.25, y, pos + w * 0.25, y + h * 0.4);
            g.addColorStop(0, 'rgba(255,255,255,0)');
            g.addColorStop(0.5, 'rgba(255,255,255,' + (0.55 * Math.sin(e * Math.PI)) + ')');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.globalAlpha = 1;
            ctx.fillStyle = g;
            ctx.fillRect(x, y, w, h);
            ctx.restore();
            break;
          }
        }
      }
      ctx.globalAlpha = 1;

      if (cursor) drawCursor(cursor);
      if (P.length) kick();
    }

    function drawCursor(c) {
      ctx.save();
      ctx.lineWidth = 1.5;
      if (c.kind === 'rect') {
        ctx.strokeStyle = 'rgba(0,0,0,.55)';
        ctx.strokeRect(c.x - 0.5, c.y - 0.5, c.w + 1, c.h + 1);
        ctx.strokeStyle = 'rgba(255,255,255,.95)';
        ctx.strokeRect(c.x + 0.75, c.y + 0.75, c.w - 1.5, c.h - 1.5);
      } else {
        const r = Math.max(2, c.r);
        ctx.strokeStyle = 'rgba(0,0,0,.5)';
        ctx.beginPath(); ctx.arc(c.x, c.y, r + 0.75, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.95)';
        ctx.beginPath(); ctx.arc(c.x, c.y, Math.max(1, r - 0.75), 0, Math.PI * 2); ctx.stroke();
        if (c.color) {
          ctx.fillStyle = c.color;
          ctx.globalAlpha = 0.9;
          ctx.beginPath(); ctx.arc(c.x, c.y, 1.8, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }

    const api = {
      resize,
      spark(x, y, color, o) {
        o = o || {};
        const n = o.n || 6;
        for (let i = 0; i < n; i++) {
          const ang = Math.random() * Math.PI * 2, sp = rnd(0.5, o.speed || 3);
          add({ type: 'spark', x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - (o.lift || 0), g: o.g ?? 0.06,
            size: rnd(1.2, o.size || 3), color, decay: rnd(0.02, 0.045) });
        }
      },
      stars(x, y, color, o) {
        o = o || {};
        const n = o.n || 3;
        for (let i = 0; i < n; i++) {
          const ang = Math.random() * Math.PI * 2, sp = rnd(0.3, o.speed || 2.2);
          add({ type: 'star', x: x + rnd(-4, 4), y: y + rnd(-4, 4), vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, g: o.g ?? 0.02,
            size: rnd(3, o.size || 7), rot: Math.random() * 3, spin: rnd(-0.08, 0.08),
            color: Array.isArray(color) ? color[(Math.random() * color.length) | 0] : color, decay: rnd(0.018, 0.035) });
        }
      },
      ring(x, y, color, r1, o) {
        o = o || {};
        add({ type: 'ring', x, y, r0: o.r0 || 2, r1: r1 || 40, color, width: o.width || 2.5, decay: o.decay || 0.03 });
      },
      square(x, y, size, color) { add({ type: 'square', x, y, size, color, decay: 0.06 }); },
      dust(x, y, color, o) {
        o = o || {};
        add({ type: 'dust', x, y, vx: rnd(-1.6, 1.6) + (o.vx || 0), vy: rnd(-3.2, 0.5), g: rnd(0.14, 0.3), drag: 0.99,
          size: rnd(2, o.size || 5), color, decay: rnd(0.012, 0.022) });
      },
      confetti(n) {
        const colors = ['#ff4fa3', '#7c5cff', '#ffb547', '#2dd4bf', '#38bdf8', '#facc15', '#fb7185'];
        for (let i = 0; i < (n || 140); i++) {
          const fromLeft = i % 2 === 0;
          add({ type: 'confetti', x: fromLeft ? -10 : W + 10, y: H * rnd(0.45, 0.85),
            vx: (fromLeft ? 1 : -1) * rnd(4, 13), vy: rnd(-15, -6),
            rot: Math.random() * 6, spin: rnd(-0.25, 0.25), flip: Math.random() * 6,
            size: rnd(7, 13), color: colors[i % colors.length], decay: rnd(0.006, 0.011) });
        }
      },
      sweep(rect) { add({ type: 'sweep', rect, decay: 0.022 }); },
      cursor(c) { cursor = c; kick(); },
      get count() { return P.length; }
    };
    window.addEventListener('resize', resize);
    resize();
    return api;
  }

  window.EtchFX = FX;
})();
