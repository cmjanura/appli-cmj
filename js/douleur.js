/* Douleur avant la séance : on touche l'endroit sur le corps, de face ou de dos, puis on note cette douleur de 1 à 10.
   Le toucher choisit la zone la plus proche : pas besoin de viser juste. Retoucher la zone change sa note ou l'enlève. */
(function () {
  const { h } = U;
  /* x, y dans le dessin de js/corps.js (200 de large), côté droit de l'image ; dernier chiffre = au milieu du corps */
  const ZONES = {
    face: [['Tête', 100, 38, 1], ['Cou', 100, 77, 1], ['Épaule', 148, 104], ['Pectoral', 122, 107], ['Bras', 151, 146], ['Coude', 156, 175], ['Avant-bras', 160, 204], ['Poignet ou main', 162, 250], ['Ventre', 100, 170, 1],
      ['Hanche ou aine', 127, 222], ['Adducteurs', 110, 262], ['Cuisse avant', 126, 284], ['Genou', 122, 335], ['Tibia', 125, 374], ['Cheville ou pied', 121, 424]],
    dos: [['Tête', 100, 36, 1], ['Nuque', 100, 72, 1], ['Omoplate', 132, 109], ['Milieu du dos', 100, 140, 1], ['Bas du dos', 100, 203, 1], ['Arrière du bras', 151, 148], ['Fessier', 121, 234],
      ['Ischios', 121, 288], ['Arrière du genou', 122, 334], ['Mollet', 122, 366], ['Tendon d\'Achille', 120.5, 408]],
  };
  const DX = { face: -25, dos: 125 }, R = 11;
  const NS = 'http://www.w3.org/2000/svg';
  const el = (t, a, txt) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (txt) e.textContent = txt; return e; };
  /* De face, la gauche du joueur est à droite de l'image ; de dos, c'est sa droite */
  const POINTS = Object.entries(ZONES).flatMap(([v, l]) => l.flatMap(([zone, x, y, c]) => (c ? [{ v, zone, cote: '', x, y }]
    : [{ v, zone, cote: v === 'face' ? 'gauche' : 'droit', x, y }, { v, zone, cote: v === 'face' ? 'droit' : 'gauche', x: 200 - x, y }]))).map((p) => ({ ...p, X: p.x + DX[p.v] }));
  const meme = (a, b) => a.zone === b.zone && a.cote === b.cote && (a.v === b.v || !a.v || !b.v);
  const nom = (z) => `${z.zone}${z.cote ? ` côté ${z.cote}` : ''}`;
  const texte = (l) => l.map((z, i) => { const t = nom(z); return `${i ? t[0].toLowerCase() + t.slice(1) : t}${z.n ? ` ${z.n}/10` : ''}`; }).join(', ');

  function dessin(etiquette) {
    const s = el('svg', { viewBox: '0 0 300 480', class: 'dl-svg', role: 'group', 'aria-label': etiquette });
    ['face', 'dos'].forEach((v) => {
      const g = el('g', { transform: `translate(${DX[v]},0)` });
      g.append(Corps.svg(v), el('text', { x: 100, y: 475, class: 'co-nom' }, v === 'face' ? 'De face' : 'De dos'), el('text', { x: 66, y: 457, class: 'co-cote' }, v === 'face' ? 'droite' : 'gauche'), el('text', { x: 134, y: 457, class: 'co-cote' }, v === 'face' ? 'gauche' : 'droite'));
      s.append(g);
    });
    return s;
  }

  const chiffre = (p, n) => el('text', { x: p.X, y: p.y + 4.2, class: 'dl-n' }, n || '');

  /* La note d'une zone : un appui suffit. fait(1 à 10) garde la zone, fait(null) l'enlève ; fermer sans choisir ne change rien. */
  function noter(p, z, fait) {
    const fin = (n) => { s.fermer(); fait(n); };
    const s = U.sheet(nom(p), h('div', { class: 'formulaire' },
      h('p', { class: 'texte', id: 'dl-q' }, 'À combien as-tu mal ?'),
      h('div', {}, h('div', { class: 'dl-notes', role: 'group', 'aria-labelledby': 'dl-q' }, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => h('button', { type: 'button', class: `rpe-b${z && z.n === n ? ' on' : ''}`, 'aria-label': `${n} sur 10`, 'aria-pressed': String(!!z && z.n === n), onclick: () => fin(n) }, n))),
        h('div', { class: 'fo-bornes', 'aria-hidden': 'true' }, h('span', {}, '1 : à peine'), h('span', {}, '10 : insupportable'))),
      z ? h('button', { type: 'button', class: 'btn ghost large', onclick: () => fin(null) }, 'Je n\'ai plus mal ici') : null));
  }

  window.Douleur = {
    texte,
    /* Lecture seule : les zones et leur note, pour l'entraîneur et l'historique */
    vue(zones) {
      const s = dessin(`Zones douloureuses : ${texte(zones)}`); s.setAttribute('role', 'img');
      POINTS.forEach((p) => { const z = zones.find((x) => meme(x, p)); if (z) s.append(el('circle', { cx: p.X, cy: p.y, r: R, class: 'dl-on' }), chiffre(p, z.n)); });
      return h('div', { class: 'dl petit-dl' }, s);
    },
    /* Saisie : zones est la liste modifiée sur place */
    champ(zones, change) {
      const s = dessin('Touche l\'endroit où tu as mal'), dit = h('p', { class: 'dl-dit' }, 'Touche l\'endroit où tu as mal, puis note-le. Un ou plusieurs.'), l = h('div', { class: 'dl-liste', 'aria-live': 'polite' });
      const cercles = POINTS.map((p) => {
        const c = el('circle', { cx: p.X, cy: p.y, r: R, class: 'dl-pt', role: 'button', tabindex: 0 }), t = chiffre(p);
        c.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toucher(p); } });
        s.append(el('circle', { cx: p.X, cy: p.y, r: 2.4, class: 'dl-repere' }), c, t); return { c, t };
      });
      const maj = () => {
        POINTS.forEach((p, i) => {
          const z = zones.find((x) => meme(x, p)), { c, t } = cercles[i];
          c.classList.toggle('dl-on', !!z); t.textContent = z ? z.n || '?' : '';
          c.setAttribute('aria-label', `${nom(p)}, ${p.v === 'face' ? 'de face' : 'de dos'}${z ? z.n ? `, ${z.n} sur 10` : ', à noter' : ''}`);
        });
        U.clear(l).append(...zones.map((z) => h('button', { type: 'button', class: 'dl-l', onclick: () => toucher(POINTS.find((p) => meme(z, p)) || z) }, h('span', {}, nom(z)), h('strong', {}, z.n ? `${z.n} sur 10` : 'À noter'))));
        l.hidden = !zones.length;
      };
      const toucher = (p) => {
        const i = zones.findIndex((x) => meme(x, p));
        noter(p, zones[i], (n) => { if (n == null) zones.splice(i, 1); else if (i >= 0) zones[i] = { ...zones[i], n }; else zones.push({ v: p.v, zone: p.zone, cote: p.cote, n }); maj(); if (change) change(); });
      };
      s.addEventListener('click', (e) => {
        const r = s.getBoundingClientRect(), k = 300 / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
        const p = POINTS.map((q) => [Math.hypot(q.X - x, q.y - y), q]).sort((a, b) => a[0] - b[0])[0];
        if (p[0] < 36) toucher(p[1]);
      });
      maj();
      return h('div', { class: 'dl' }, dit, s, l);
    },
  };
})();
