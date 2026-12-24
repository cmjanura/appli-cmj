/* Douleur avant la séance : on touche l'endroit sur une silhouette, de face et de dos.
   Le toucher choisit la zone la plus proche : pas besoin de viser juste. Retoucher la zone l'enlève. */
(function () {
  const { h } = U;
  /* x, y dans la demi-silhouette de 200 de large, côté droit de l'image ; c = au milieu du corps */
  const ZONES = {
    face: [['Tête', 100, 34, 1], ['Cou', 100, 70, 1], ['Épaule', 145, 97], ['Pectoral', 118, 118], ['Bras', 154, 142], ['Coude', 157, 184], ['Poignet ou main', 160, 244], ['Ventre', 100, 178, 1],
      ['Hanche ou aine', 122, 236], ['Adducteurs', 108, 276], ['Cuisse avant', 126, 290], ['Genou', 119, 328], ['Tibia', 116, 372], ['Cheville ou pied', 115, 414]],
    dos: [['Tête', 100, 34, 1], ['Nuque', 100, 72, 1], ['Omoplate', 122, 116], ['Milieu du dos', 100, 150, 1], ['Bas du dos', 100, 204, 1], ['Arrière du bras', 154, 142], ['Fessier', 118, 244],
      ['Ischios', 119, 292], ['Arrière du genou', 118, 330], ['Mollet', 117, 368], ['Tendon d\'Achille', 114, 410]],
  };
  const DX = { face: -25, dos: 125 };
  const NS = 'http://www.w3.org/2000/svg';
  const el = (t, a, txt) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (txt) e.textContent = txt; return e; };
  /* De face, la gauche du joueur est à droite de l'image ; de dos, c'est sa droite */
  const POINTS = Object.entries(ZONES).flatMap(([v, l]) => l.flatMap(([zone, x, y, c]) => (c ? [{ v, zone, cote: '', x, y }]
    : [{ v, zone, cote: v === 'face' ? 'gauche' : 'droit', x, y }, { v, zone, cote: v === 'face' ? 'droit' : 'gauche', x: 200 - x, y }]))).map((p) => ({ ...p, X: p.x + DX[p.v] }));
  const meme = (a, b) => a.zone === b.zone && a.cote === b.cote && (a.v === b.v || !a.v || !b.v);
  const nom = (z) => `${z.zone}${z.cote ? ` côté ${z.cote}` : ''}`;
  const texte = (l) => l.map((z, i) => { const t = nom(z); return i ? t[0].toLowerCase() + t.slice(1) : t; }).join(', ');

  function dessin(etiquette) {
    const s = el('svg', { viewBox: '0 0 300 468', class: 'dl-svg', role: 'group', 'aria-label': etiquette });
    ['face', 'dos'].forEach((v) => {
      const g = el('g', { transform: `translate(${DX[v]},0)` });
      [null, 'translate(200,0) scale(-1,1)'].forEach((t) => g.append(el('path', { d: `${Fiche.DEMI} Z`, fill: '#E6EDFC', ...(t ? { transform: t } : {}) }), el('path', { d: Fiche.DEMI, class: 'co-tr', ...(t ? { transform: t } : {}) })));
      if (v === 'dos') g.append(el('path', { d: 'M100,80 L100,232', class: 'co-tr', 'stroke-dasharray': '3 3' }));
      g.append(el('text', { x: 100, y: 464, class: 'co-nom' }, v === 'face' ? 'De face' : 'De dos'), el('text', { x: 52, y: 446, class: 'co-cote' }, v === 'face' ? 'droite' : 'gauche'), el('text', { x: 148, y: 446, class: 'co-cote' }, v === 'face' ? 'gauche' : 'droite'));
      s.append(g);
    });
    return s;
  }

  window.Douleur = {
    texte,
    /* Lecture seule : les zones notées, pour l'entraîneur et l'historique */
    vue(zones) {
      const s = dessin(`Zones douloureuses : ${texte(zones)}`); s.setAttribute('role', 'img');
      POINTS.filter((p) => zones.some((z) => meme(z, p))).forEach((p) => s.append(el('circle', { cx: p.X, cy: p.y, r: 13, class: 'dl-on' })));
      return h('div', { class: 'dl petit-dl' }, s);
    },
    /* Saisie : zones est la liste modifiée sur place */
    champ(zones, change) {
      const s = dessin('Touche l\'endroit où tu as mal'), dit = h('p', { class: 'dl-dit', 'aria-live': 'polite' });
      const cercles = POINTS.map((p) => {
        const c = el('circle', { cx: p.X, cy: p.y, r: 13, class: 'dl-pt', role: 'checkbox', tabindex: 0, 'aria-label': `${nom(p)}, ${p.v === 'face' ? 'de face' : 'de dos'}` });
        c.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); basculer(p); } });
        s.append(el('circle', { cx: p.X, cy: p.y, r: 2.4, class: 'dl-repere' }), c); return c;
      });
      const maj = () => {
        POINTS.forEach((p, i) => { const on = zones.some((z) => meme(z, p)); cercles[i].classList.toggle('dl-on', on); cercles[i].setAttribute('aria-checked', String(on)); });
        dit.textContent = zones.length ? `${texte(zones)}.` : 'Touche l\'endroit où tu as mal, un ou plusieurs.';
        dit.classList.toggle('plein', !!zones.length);
      };
      const basculer = (p) => { const i = zones.findIndex((z) => meme(z, p)); if (i >= 0) zones.splice(i, 1); else zones.push({ v: p.v, zone: p.zone, cote: p.cote }); maj(); if (change) change(); };
      s.addEventListener('click', (e) => {
        const r = s.getBoundingClientRect(), k = 300 / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
        const p = POINTS.map((q) => [Math.hypot(q.X - x, q.y - y), q]).sort((a, b) => a[0] - b[0])[0];
        if (p[0] < 42) basculer(p[1]);
      });
      maj();
      return h('div', { class: 'dl' }, dit, s);
    },
  };
})();
