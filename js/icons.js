/* Etch Studio — hand-drawn line icons (24×24, stroke = currentColor). */
(function () {
  'use strict';
  const P = {
    pencil: '<path d="M4 20l4-1 11-11a2.1 2.1 0 0 0-3-3L5 16z"/><path d="M14 6l3 3"/>',
    brush: '<path d="M9.5 14.5c-2 0-3.5 1.5-3.5 3.5 0 1-.7 1.7-2 2 4 1 8 0 8-3a2.5 2.5 0 0 0-2.5-2.5z"/><path d="M11 13l8.3-8.3a1.8 1.8 0 0 1 2.5 2.5L13.5 15.5"/>',
    calligraphy: '<path d="M12 21l-5.5-9L12 3l5.5 9z"/><path d="M12 3v7.5"/><circle cx="12" cy="12.5" r="1.6"/>',
    neon: '<path d="M4 18c3-6 5 2 8-4s5-6 8-8" stroke-width="5" opacity=".28"/><path d="M4 18c3-6 5 2 8-4s5-6 8-8"/>',
    rainbow: '<path d="M3 18a9 9 0 0 1 18 0"/><path d="M6.5 18a5.5 5.5 0 0 1 11 0"/><path d="M10 18a2 2 0 0 1 4 0"/>',
    stardust: '<path d="M11 3l1.8 4.7 4.7 1.8-4.7 1.8L11 16l-1.8-4.7L4.5 9.5l4.7-1.8z"/><path d="M18.5 14l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/><path d="M5.5 16.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z"/>',
    spray: '<rect x="5" y="9" width="8" height="12" rx="2"/><path d="M7.5 9V6h3v3"/><path d="M16 5h.01M19 3.5h.01M18.5 7h.01M21.5 6h.01M20.5 9.5h.01M17 10h.01" stroke-width="2.4"/>',
    pixel: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1" opacity=".4"/><rect x="4" y="13" width="7" height="7" rx="1" opacity=".4"/>',
    eraser: '<path d="M7 21h12"/><path d="M5.3 14.7l8.2-8.2a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L11 19H8.6z"/><path d="M9.4 10.6l5 5"/>',
    fill: '<path d="M5 11l7-7 7 7-7 7z"/><path d="M5 11h14"/><path d="M20.5 15.5s1.8 2.2 1.8 3.4a1.8 1.8 0 0 1-3.6 0c0-1.2 1.8-3.4 1.8-3.4z"/>',
    picker: '<path d="M17 3.5a2.6 2.6 0 0 1 3.6 3.6L18.5 9.2l-3.7-3.7z"/><path d="M13.5 6.8l3.7 3.7"/><path d="M15.2 8.5l-9 9-3 .9.9-3 9-9"/>',
    text: '<path d="M5 7V4.5h14V7"/><path d="M12 4.5v15"/><path d="M9 19.5h6"/>',
    shapes: '<rect x="3.5" y="3.5" width="9" height="9" rx="1.5"/><circle cx="15.5" cy="15.5" r="5"/>',
    water: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/><path d="M9 14.5a3 3 0 0 0 3 3"/>',
    line: '<path d="M5 19L19 5"/><circle cx="5" cy="19" r="1.4"/><circle cx="19" cy="5" r="1.4"/>',
    rect: '<rect x="4" y="6" width="16" height="12" rx="1.5"/>',
    ellipse: '<ellipse cx="12" cy="12" rx="8.5" ry="6.5"/>',
    star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
    heart: '<path d="M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z"/>',
    triangle: '<path d="M12 4l9 16H3z"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    new: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M12 11v6M9 14h6"/>',
    open: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    save: '<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/>',
    wand: '<path d="M4 20L15 9"/><path d="M15 9l1.5 1.5"/><path d="M15 3v2.5M20.5 9H18M19 5l-1.8 1.8M11 4.5l.9.9M19.5 13.5l-.9-.9"/>',
    shake: '<rect x="7.5" y="4" width="9" height="16" rx="2"/><path d="M4 8.5v7M20 8.5v7M1.5 10.5v3M22.5 10.5v3"/>',
    swap: '<path d="M7 4L3 8l4 4"/><path d="M3 8h13"/><path d="M17 20l4-4-4-4"/><path d="M21 16H8"/>',
    sliders: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    grid: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16"/>',
    rain: '<path d="M7 14a4 4 0 0 1-.5-8 5.5 5.5 0 0 1 10.5 1.5A3.3 3.3 0 0 1 17 14z"/><path d="M8 17.5l-1 2.5M12 17.5l-1 2.5M16 17.5l-1 2.5"/>',
    snow: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/>',
    splash: '<circle cx="12" cy="12" r="2"/><circle cx="12" cy="12" r="5.5" opacity=".6"/><circle cx="12" cy="12" r="9" opacity=".3"/>',
    freeze: '<path d="M12 3v18M3 12h18M6 6l12 12M18 6L6 18"/><circle cx="12" cy="12" r="3"/>',
    sym: '<path d="M12 3v18" stroke-dasharray="2 2.2"/><path d="M9 7L4 12l5 5z"/><path d="M15 7l5 5-5 5z"/>',
    sparkle: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    logo: '<path d="M5 17c2.5-1 3.5-4.5 6-6.5s5.5-2 7-5" stroke-width="2.6"/><circle cx="18.5" cy="5.5" r="1.2" fill="currentColor"/><path d="M5.5 20.5h13" opacity=".45"/>'
  };

  function icon(name, extra) {
    const body = P[name] || '';
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' +
      (extra ? ' ' + extra : '') + '>' + body + '</svg>';
  }

  window.EtchIcons = { icon, has: (n) => n in P };
})();
