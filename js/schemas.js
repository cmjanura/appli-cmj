/* Schémas « Où prendre la mesure ? » : une silhouette neutre dessinée en SVG, cadrée sur la zone, et le mètre en bleu.
   Les contours sont des listes de points [x, y] reliés par une courbe ; pour bouger le mètre, changer SCHEMAS plus bas. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (t, a, ...kids) => { const n = document.createElementNS(NS, t); for (const k in a) n.setAttribute(k, a[k]); kids.forEach((c) => n.appendChild(c)); return n; };

  /* Courbe lisse qui passe par tous les points (Catmull-Rom converti en Bézier) */
  function lisse(p) {
    let d = '';
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
      d += `C${[b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map((v) => v.toFixed(1)).join(' ')}`;
    }
    return d;
  }

  /* Demi-silhouette de face : distance à l'axe du corps, hauteur. Un tableau par portion ; les angles vifs sont entre deux portions. */
  const AXE = 120;
  const DEMI = [
    [[0, 8], [13, 10], [22, 21], [24, 37], [21, 53], [13, 66], [12, 74]],
    [[12, 74], [14, 85], [27, 92], [46, 96], [59, 103], [67, 116], [69, 133], [69, 152], [70, 172], [74, 192], [78, 212], [78, 232], [75, 250], [78, 264], [77, 281], [71, 290], [66, 281], [66, 264], [66, 250], [63, 230], [59, 210], [57, 190], [55, 170], [53, 152], [50, 136]],
    [[50, 136], [48, 154], [44, 176], [41, 196], [41, 208], [45, 226], [50, 246], [53, 270], [52, 298], [48, 326], [43, 350], [40, 368], [40, 384], [42, 404], [41, 424], [35, 450], [29, 472], [30, 484], [34, 492], [16, 493], [15, 484], [16, 470], [17, 440], [19, 412], [18, 388], [18, 368], [14, 336], [8, 300], [2, 266]],
  ];
  function corps(demi = DEMI) {
    const droite = demi.map((s) => s.map(([x, y]) => [AXE + x, y]));
    const gauche = demi.slice().reverse().map((s) => s.slice().reverse().map(([x, y]) => [AXE - x, y]));
    return `M${AXE} 8${droite.map(lisse).join('')}L${AXE - 2} 266${gauche.map(lisse).join('')}Z`;
  }
  /* Bras plié et contracté, de face, épaule à gauche */
  const BRAS = [
    [[-10, 74], [14, 78], [40, 80], [62, 89], [78, 99]],
    [[78, 99], [94, 84], [114, 78], [134, 86], [150, 101]],
    [[150, 101], [147, 80], [150, 56], [157, 38], [152, 26], [155, 11], [168, 5], [183, 9], [188, 22], [183, 37], [190, 56], [196, 80], [194, 104], [185, 121], [170, 129], [146, 134], [118, 143], [90, 143], [64, 148], [52, 160]],
    [[52, 160], [49, 180], [46, 210]],
  ];
  const bras = () => `M-10 74${BRAS.map(lisse).join('')}L-10 210Z`;

  /* Bras écartés à l'horizontale, pour l'envergure : mêmes tête, buste et jambes */
  const DEMI_T = [DEMI[0], [[12, 74], [14, 85], [27, 92], [46, 96], [90, 99], [135, 102], [180, 105], [205, 106], [225, 108], [241, 113], [226, 120], [205, 121], [180, 122], [135, 126], [90, 129], [62, 130], [50, 142]], [[50, 142], ...DEMI[2].slice(1)]];
  const trait = (d) => el('path', { d, class: 'sch-trait' });
  const point = (x, y, r = 2.6) => el('circle', { cx: x, cy: y, r, class: 'sch-point' });
  /* Le mètre : trait plein devant, pointillé derrière */
  const tour = (y, w, creux = 7) => [
    el('path', { d: `M${AXE - w} ${y}Q${AXE} ${y - creux * 2} ${AXE + w} ${y}`, class: 'sch-dos' }),
    el('path', { d: `M${AXE - w} ${y}Q${AXE} ${y + creux * 2} ${AXE + w} ${y}`, class: 'sch-metre' })];
  const buste = () => [
    trait('M112 97Q98 95 78 101M128 97Q142 95 162 101'),
    trait('M84 146Q99 157 118 149M156 146Q141 157 122 149')];

  /* Une longueur, d'un repère osseux à l'autre */
  const longueur = (x1, y1, x2, y2) => [el('path', { d: `M${x1} ${y1}L${x2} ${y2}`, class: 'sch-metre' }), point(x1, y1, 4), point(x2, y2, 4)];
  const sol = () => el('path', { d: 'M20 494H260', class: 'sch-cote' });

  const SCHEMAS = {
    /* Longueurs du corps, pour les proportions. Repères à valider par Matthieu. */
    envergure: { cadre: '-136 10 512 300', texte: 'Dos contre un mur, bras tendus à l\'horizontale, paumes vers l\'avant. D\'un bout de doigt à l\'autre.',
      dessin: () => [el('path', { d: corps(DEMI_T), class: 'sch-corps' }), trait('M84 146Q99 157 118 149M156 146Q141 157 122 149'), ...longueur(AXE - 241, 113, AXE + 241, 113)] },
    humerus: { cadre: '84 74 150 150', texte: 'Bras le long du corps. De l\'os au sommet de l\'épaule à l\'os sur le côté extérieur du coude.',
      dessin: () => [el('path', { d: corps(), class: 'sch-corps' }), trait('M128 97Q142 95 162 101'), ...longueur(180, 103, 194, 190)] },
    avantbras: { cadre: '104 160 140 140', texte: 'Bras le long du corps, paume vers la cuisse. De l\'os sur le côté extérieur du coude à l\'os du poignet, côté pouce.',
      dessin: () => [el('path', { d: corps(), class: 'sch-corps' }), ...longueur(192, 190, 192, 250)] },
    jambe: { cadre: '0 226 280 280', texte: 'Debout, pieds nus, jambes tendues. De la bosse osseuse sur le côté de la hanche jusqu\'au sol.',
      dessin: () => [el('path', { d: corps(), class: 'sch-corps' }), sol(), trait('M139 362Q149 356 159 362M81 362Q91 356 101 362'), ...longueur(172, 252, 172, 492)] },
    tibia: { cadre: '40 334 170 170', texte: 'Debout, pieds nus. Du haut du tibia, juste sous le pli du genou, côté intérieur, jusqu\'au sol.',
      dessin: () => [el('path', { d: corps(), class: 'sch-corps' }), sol(), trait('M139 362Q149 356 159 362M81 362Q91 356 101 362'), ...longueur(141, 374, 141, 492)] },
    taille: { cadre: '20 62 200 200', texte: 'Sur le nombril, ventre relâché, à la fin d\'une expiration normale.',
      dessin: () => [el('path', { d: corps(), class: 'sch-corps' }), ...buste(), ...tour(204, 42, 5), point(AXE, 209, 3.2)] },
    poitrine: { cadre: '20 62 200 200', texte: 'Sur la ligne des tétons, bras relâchés, à la fin d\'une expiration normale. Avec une brassière, garde toujours la même.',
      dessin: () => [el('path', { d: corps(), class: 'sch-corps' }), trait('M112 97Q98 95 78 101M128 97Q142 95 162 101'), ...tour(136, 50, 4), point(97, 139.2), point(143, 139.2), point(AXE, 208, 2)] },
    epaules: { cadre: '20 62 200 200', texte: 'Autour des deux épaules, à l\'endroit le plus large, bras le long du corps. Demande à quelqu\'un de tenir le mètre à l\'horizontale.',
      dessin: () => [el('path', { d: corps(), class: 'sch-corps' }), ...buste(), ...tour(119, 69, 4), point(AXE, 208, 2)] },
    bras: { cadre: '0 -10 210 200', texte: 'Bras plié et contracté, à l\'endroit le plus gros. Toujours le même bras.',
      dessin: () => [el('path', { d: bras(), class: 'sch-corps' }),
        el('path', { d: 'M114 78Q125 110 116 143', class: 'sch-metre' }), el('path', { d: 'M114 78Q103 110 116 143', class: 'sch-dos' })] },
    cuisse: { cadre: '20 226 200 200', texte: 'Debout, jambe relâchée, à mi-distance entre le pli de l\'aine et le haut de la rotule. Toujours la même cuisse.',
      dessin: () => [el('path', { d: corps(), class: 'sch-corps' }),
        trait('M167 248Q146 262 124 272M73 248Q94 262 116 272'), trait('M139 362Q149 356 159 362M81 362Q91 356 101 362'),
        el('path', { d: 'M133 311Q152 323 171 311', class: 'sch-metre' }), el('path', { d: 'M133 311Q152 299 171 311', class: 'sch-dos' }),
        el('path', { d: 'M184 260V307M184 315V360M179 260H189M179 311H189M179 360H189', class: 'sch-cote' }),
        ...[[287, '½'], [340, '½']].map(([y, t]) => { const n = el('text', { x: 194, y, class: 'sch-texte' }); n.textContent = t; return n; })] },
  };

  window.Schemas = {
    existe: (id) => !!SCHEMAS[id],
    texte: (id) => SCHEMAS[id].texte,
    svg: (id, nom) => el('svg', { viewBox: SCHEMAS[id].cadre, class: 'schema', role: 'img', 'aria-label': `Schéma : ${nom}` }, ...SCHEMAS[id].dessin()),
  };
})();
