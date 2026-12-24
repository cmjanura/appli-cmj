/* Seuils de mobilité, côté entraîneur seulement : ils servent à proposer un verdict, jamais à l'écrire à sa place, et n'apparaissent ni chez le joueur ni dans le PDF.
   Actif suffisant (décidé le 2026-12-23) : il atteint 80 % du passif, règle du Bilan Articulaire de Matthieu, ET il reste dans l'écart en degrés. La règle la plus stricte s'applique.
   Aucune étude ne donne d'écart « suffisant » : l'écart accepté ici est l'écart moyen mesuré chez de jeunes adultes, plus 5° d'erreur de mesure, arrondi.
   Sources et raisonnement : « 02 Joueurs/Sur-mesure/Protocole de tests/Recherche - choix des tests (2026-11-03).md », sections 10 et 11. */
(function () {
  const { h } = U;
  /* min : passif, ou actif quand le test est en actif seul. minA : actif minimum en plus du passif. marge : en dessous du minimum mais dans l'erreur de mesure, c'est « limite ».
     ecart : ce que l'actif peut perdre sur le passif (sans lui, les 80 % seuls s'appliquent). cote : différence gauche / droite acceptée. moy : moyennes publiées, passif puis actif.
     inverse : la valeur est ce qui manque, le minimum devient un maximum. */
  const PART = 0.8;
  const BASE = {
    genou_mur: { min: 40, marge: 4, cote: 5, note: 'Moyenne : 39 à 45° selon l\'endroit du tibia mesuré' },
    hanche_ri: { min: 30, ecart: 10, cote: 10, moy: ['43', '37'] },
    hanche_re: { min: 40, ecart: 10, cote: 10, moy: ['42', '36'] },
    hanche_fl: { min: 120, ecart: 15, cote: 10, moy: ['128', '119'] },
    hanche_jt: { min: 80, ecart: 10, cote: 10, note: 'Repère courant de raideur des ischios : 80°' },
    hanche_ex: { min: 10, cote: 10, moy: ['20', '15'] },
    hanche_abd: { min: 35, cote: 10, note: 'Moyenne : 41° en actif, allongé' },
    hanche_add: { min: 15, cote: 10, note: 'Moyenne : 20° en actif, allongé' },
    genou_fl: { min: 135, ecart: 15, cote: 10, moy: ['142', '133'] },
    genou_ext: { min: 5, marge: 3, cote: 5, inverse: true, note: '0° = jambe droite. En moyenne, le genou dépasse de 7,5° vers l\'arrière' },
    epaule_fl: { min: 170, ecart: 10, cote: 10, moy: ['170', '165'] },
    epaule_ext: { min: 40, cote: 10, note: 'Repère usuel : 40 à 60°' },
    epaule_abd: { min: 160, cote: 10, note: 'Moyenne : 168° en actif, sur 20 adultes' },
    epaule_add: { min: 30, cote: 10, note: 'Repère usuel : 30°' },
    epaule_ri: { min: 60, minA: 55, ecart: 10, cote: 20, moy: ['59 à 62', '55 à 58'] },
    epaule_re: { min: 95, minA: 90, ecart: 10, cote: 10, moy: ['101 à 105', '95 à 99'] },
    poignet_fl: { min: 60, cote: 10, note: 'Repère usuel : 60 à 80°' },
    poignet_ex: { min: 60, cote: 10, note: 'Repère usuel : 60 à 70°' },
    orteil: { min: 60, cote: 10, note: 'Selon les études : 50 à 90°, dont 65 à 75° pour marcher' },
  };
  const ETATS = ['Suffisant', 'Limite', 'Insuffisant'];
  const de = (id) => (BASE[id] ? { marge: 5, ...BASE[id], ...(Store.reperes()[id] || {}) } : null);
  const n = (v) => `${U.num(Math.round(v * 10) / 10)}°`;

  /* Une seule valeur. k : g, d, gp, ga, dp ou da. Rend { niveau: 0 suffisant, 1 limite, 2 insuffisant, null sans avis ; txt ; suite : ce qu'il y a à gagner } */
  const FORCE = 'Force et contrôle à gagner en fin d\'amplitude';
  function seuil(v, min, marge, mot) {
    if (v < min - marge) return { niveau: 2, txt: `${mot}${n(v)} pour ${n(min)} au moins` };
    if (v < min) return { niveau: 1, txt: `${mot}${n(v)}, juste sous ton minimum de ${n(min)}` };
    return { niveau: 0, txt: `${mot}${n(v)} pour ${n(min)} au moins` };
  }
  function valeur(l, t, k, v) {
    const r = de(l.id);
    if (!r || v == null) return null;
    if (r.inverse) {
      const dit = v < 0 ? `le genou dépasse de ${n(-v)} vers l'arrière` : `il manque ${n(v)} pour être droit`;
      return v > r.min + r.marge ? { niveau: 2, txt: `${dit}, ${n(r.min)} au plus`, suite: 'Amplitude à gagner' } : { niveau: v > r.min ? 1 : 0, txt: `${dit}, ${n(r.min)} au plus` };
    }
    if (l.pa && k[1] === 'a') {
      const p = t[k[0] + 'p'], a = r.minA != null ? seuil(v, r.minA, r.marge, 'actif de ') : null;
      if (a && a.niveau === 2) a.suite = FORCE;
      if (p == null) return a || { niveau: null, txt: 'mesure aussi le passif pour connaître l\'écart' };
      const e = p - v, pc = p > 0 ? v / p : 1, court = pc < PART, loin = r.ecart != null && e > r.ecart;
      if (e < -5) return { niveau: 1, txt: 'l\'actif dépasse le passif : à remesurer' };
      if (court || loin) return { niveau: 2, txt: `actif à ${Math.floor(pc * 100)} % du passif${court ? ' (80 % au moins)' : ''}, ${n(e)} de moins${loin ? ` (${n(r.ecart)} au plus)` : ''}`, suite: FORCE };
      if (a && a.niveau) return a;
      return { niveau: 0, txt: e > 0 ? `actif à ${Math.floor(pc * 100)} % du passif, ${n(e)} de moins` : 'l\'actif va aussi loin que le passif' };
    }
    const x = seuil(v, r.min, r.marge, l.pa ? 'passif de ' : '');
    if (x.niveau === 2) x.suite = 'Amplitude à gagner';
    return x;
  }

  /* Toute la ligne : les deux côtés, l'écart passif / actif et la symétrie. Rend { niveau, raisons } ou null s'il n'y a rien à lire */
  function lire(f, l) {
    const t = f.tests[l.id] || {}, r = de(l.id), mal = Fiche.douleurTxt(t, true);
    const raisons = [], suites = new Set(); let niveau = null;
    const dire = (x, txt) => { niveau = Math.max(niveau || 0, x); if (txt) raisons.push(txt); };
    /* Dos rond, dos creux : pas d'angle, un point où tout le mouvement se concentre est à travailler */
    if (l.texte) {
      if (t.lev) dire(t.lev === 'Oui' ? 2 : 0, t.lev === 'Oui' ? 'Le mouvement se concentre en un point' : 'Mouvement bien réparti');
      if (mal) dire(1, mal);
      return niveau == null ? null : { niveau, raisons };
    }
    if (!r) return null;
    [['g', 'À gauche'], ['d', 'À droite']].forEach(([c, nom]) => (l.pa ? ['p', 'a'] : ['']).forEach((m) => {
      const x = valeur(l, t, c + m, t[c + m]);
      if (x && x.niveau == null) raisons.push(`${nom}, ${x.txt}`); else if (x) { dire(x.niveau, x.niveau ? `${nom}, ${x.txt}` : null); if (x.suite) suites.add(x.suite); }
    }));
    if (mal) dire(1, mal);
    if (niveau == null) return raisons.length ? { niveau, raisons } : null;
    const m = !l.pa ? '' : t.gp != null && t.dp != null ? 'p' : 'a', e = t['g' + m] != null && t['d' + m] != null ? Math.abs(t['g' + m] - t['d' + m]) : 0;
    if (e > r.cote || (l.id === 'genou_mur' && e === r.cote)) dire(1, `${n(e)} d'écart entre les deux côtés`);
    if (l.id === 'epaule_ri') {
      const x = f.tests.epaule_re || {}, k = ['gp', 'dp'].every((q) => t[q] != null && x[q] != null) ? 'p' : 'a', arc = ['g', 'd'].map((c) => (t[c + k] != null && x[c + k] != null ? t[c + k] + x[c + k] : null));
      if (arc[0] != null && arc[1] != null && Math.abs(arc[0] - arc[1]) > 10) dire(1, `Interne plus externe : ${n(arc[0])} à gauche, ${n(arc[1])} à droite`);
    }
    return { niveau, raisons: raisons.concat([...suites]) };
  }
  const propose = (x) => (x && x.niveau === 0 ? 'OK' : x && x.niveau === 2 ? 'À travailler' : null);

  const SOURCES = [
    ['Hanche et genou, passif et actif, 987 jeunes adultes', 'https://dergipark.org.tr/en/pub/aott/article/192008'],
    ['Épaule, passif et actif, 622 élèves officiers', 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3475119/'],
    ['Hanche de 20 rugbymen d\'académie, comparés à 20 sportifs', 'https://research.stmarys.ac.uk/1960/1/95.pdf'],
    ['Repères usuels par articulation (Physiopedia)', 'https://www.physio-pedia.com/Range_of_Motion_Normative_Values']];

  function fenetre(apres) {
    const corps = h('div', {});
    const dessiner = () => {
      const M = Store.reperes(), champ = (l, k, nom) => {
        const i = h('input', { class: 'input', inputmode: 'decimal', autocomplete: 'off', value: U.num(de(l.id)[k]), 'aria-label': `${l.nom}, ${nom}`, onchange: () => {
          const v = U.readNum(i.value);
          if (v == null || v < 0 || v > 200) { i.value = U.num(de(l.id)[k]); U.toast('Un nombre de degrés, par exemple 40.'); return; }
          M[l.id] = M[l.id] || {};
          if (v === BASE[l.id][k]) delete M[l.id][k]; else M[l.id][k] = v;
          if (!Object.keys(M[l.id]).length) delete M[l.id];
          Store.save(); apres();
        } });
        return h('label', { class: 'rp-c' }, h('span', { class: 'cf-l' }, nom), h('span', { class: 'avec-unite' }, i, h('span', { class: 'unite' }, '°')));
      };
      U.clear(corps).append(
        h('p', { class: 'texte' }, 'Ces seuils servent à te proposer un verdict. Tu gardes la main, et le joueur ne les voit jamais.'),
        h('p', { class: 'texte' }, 'L\'actif est suffisant s\'il atteint 80 % du passif et s\'il reste dans l\'écart en degrés. Quand aucun écart n\'est publié, les 80 % s\'appliquent seuls.'),
        ...Fiche.LIGNES.filter((l) => BASE[l.id]).map((l) => {
          const b = BASE[l.id];
          return h('div', { class: 'rp-l' + (b.minA != null ? ' plus' : '') }, h('div', { class: 'rp-n' }, h('strong', {}, l.nom), h('span', { class: 'petit doux' }, b.note || `Moyenne : ${b.moy[0]}° en passif, ${b.moy[1]}° en actif`)),
            champ(l, 'min', b.inverse ? 'Manque maximum' : l.pa ? 'Passif minimum' : 'Actif minimum'), b.ecart != null ? champ(l, 'ecart', 'Écart passif / actif') : h('span', { class: 'rp-c' }), champ(l, 'cote', 'Écart gauche / droite'), b.minA != null ? champ(l, 'minA', 'Actif minimum') : null);
        }),
        h('p', { class: 'note' }, 'Aucune étude trouvée ne fixe l\'écart suffisant entre passif et actif. Ici, c\'est l\'écart moyen mesuré chez de jeunes adultes, plus 5° d\'erreur de mesure. Les repères usuels viennent de tables de référence, pas de sportifs.'),
        h('ul', { class: 'rp-s' }, SOURCES.map(([t, u]) => h('li', {}, h('a', { href: u, target: '_blank', rel: 'noopener' }, t)))),
        h('button', { type: 'button', class: 'btn ghost', onclick: () => { Object.keys(M).forEach((k) => delete M[k]); Store.save(); dessiner(); apres(); } }, 'Revenir aux seuils de départ'));
    };
    dessiner(); U.sheet('Mes seuils de mobilité', corps, { large: true });
  }

  window.Reperes = { ETATS, BASE, de, valeur, lire, propose, fenetre };
})();
