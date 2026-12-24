/* Fiche récapitulative du joueur (analyse morphologique et articulaire) : données, affichage dans l'appli et PDF.
   Elle reprend le gabarit « 02 Joueurs/Sur-mesure/Fiche récapitulative/ ». Le contenu des bilans (tests, rotations contrôlées, proportions) est dans js/bilan.js.
   Le joueur voit les valeurs et le verdict, jamais les seuils (règle de Matthieu : au re-test, il ne peut pas viser le chiffre). */
(function () {
  const { h } = U;
  const VERDICTS = ['OK', 'À travailler'];
  const ETATS = ['Guérie', 'Gêne de temps en temps', 'Douleur encore présente'];
  const COUL = { 'OK': '#2E7D4F', 'À travailler': '#B42D27', 'Guérie': '#1C44C7', 'Gêne de temps en temps': '#C27A12', 'Douleur encore présente': '#B42D27' };

  const { ARTS, GROUPES, CARS } = Bilan;
  const LIGNES = GROUPES.flatMap((g) => g.lignes.map((l) => ({ ...l, n: g.n, art: g.art })));
  const MVTS = [{ id: 'squat', nom: 'Squat arrière' }, { id: 'sdt', nom: 'Soulevé de terre' }, { id: 'dc', nom: 'Développé couché' }, { id: 'traction', nom: 'Traction lestée', precision: 'Poids de corps + lest' }];

  const vide = () => ({ date: U.today(), partagee: false, age: '', taille: '', poids: '', sport: '', poste: '', niveau: '', objectif: '', echeance: '',
    contraintes: [], ressources: [], blessures: [], autres: '', tests: {}, cars: {}, morpho: {}, force: {}, axes: [], ecartes: [], angles: {} });

  /* Priorités de travail (f.axes, dans l'ordre) : tout ce qui est jugé « À travailler » y entre tout seul, l'entraîneur classe, complète ou écarte.
     refs = tests ou mouvements concernés ; auto = ajouté tout seul et pas encore retouché ; f.ecartes = ce que l'entraîneur a retiré alors que c'est à travailler. */
  const carDe = (id) => CARS.find((x) => x.id === id);
  const nomRef = (id) => { const k = carDe(id); return k ? `Rotations contrôlées, ${k.nom.toLowerCase()}` : (MVTS.concat(LIGNES).find((x) => x.id === id) || {}).nom; };
  const artDe = (id) => (LIGNES.concat(CARS).find((x) => x.id === id) || {}).art || null;
  const famille = (a) => ((a.refs || []).some((id) => MVTS.some((m) => m.id === id)) ? 'Force' : (a.refs || []).length ? 'Mobilité' : null);
  const TR = 'À travailler';
  const aTravailler = (f) => MVTS.filter((m) => (f.force[m.id] || {}).v === TR).concat(LIGNES.filter((l) => (f.tests[l.id] || {}).v === TR), CARS.filter((k) => (f.cars[k.id] || {}).v === TR)).map((x) => x.id);
  /* Avec un bilan complet, une priorité par test ferait une liste sans fin : ce qui s'ajoute tout seul se regroupe par articulation, tant que l'entraîneur n'y a pas touché ni séparé (seul). */
  function ranger(f) {
    const ids = aTravailler(f), libre = (a) => a.auto && !a.texte;
    f.ecartes = (f.ecartes || []).filter((id) => ids.includes(id));
    f.axes.filter(libre).forEach((a) => { a.refs = a.refs.filter((id) => ids.includes(id)); });
    f.axes = f.axes.filter((a) => !libre(a) || a.refs.length);
    const pris = f.axes.flatMap((a) => a.refs || []).concat(f.ecartes);
    ids.filter((id) => !pris.includes(id)).forEach((id) => {
      const art = artDe(id), a = art && f.axes.find((x) => libre(x) && !x.seul && artDe(x.refs[0]) === art);
      if (a) a.refs.push(id); else f.axes.push({ titre: '', texte: '', refs: [id], auto: true });
    });
    f.axes.filter(libre).forEach((a) => { a.titre = a.refs.length > 1 ? ARTS.find(([k]) => k === artDe(a.refs[0]))[1] : nomRef(a.refs[0]); });
    return f;
  }
  /* Une priorité par test, pour les classer séparément. Le texte écrit reste sur la première. */
  function separer(f, i) {
    const a = f.axes[i];
    f.axes.splice(i, 1, ...a.refs.map((id, k) => ({ titre: nomRef(id), texte: k ? '' : a.texte, refs: [id], auto: true, seul: true })));
  }

  /* Max estimé à partir d'une série de travail (Epley), en comptant 1 répétition en réserve : le questionnaire demande une série où il en restait 1 ou 2.
     Traction : le poids de corps s'ajoute au lest. */
  function maxEstime(id, kg, reps, poids) {
    const p = U.readNum(poids);
    if (kg == null || !reps || (id === 'traction' && !p)) return null;
    return Math.round((kg + (id === 'traction' ? p : 0)) * (1 + (reps + 1) / 30));
  }
  const ratio = (f, id) => { const m = (f.force[id] || {}).max, p = U.readNum(f.poids); return m && p ? Math.round((m / p) * 100) / 100 : null; };

  /* Premier jet à partir du questionnaire en ligne : l'entraîneur corrige et complète après l'appel */
  function depuis(r) {
    const f = vide(), JOUR = { Lun: 'lundi', Mar: 'mardi', Mer: 'mercredi', Jeu: 'jeudi', Ven: 'vendredi', Sam: 'samedi', Dim: 'dimanche' };
    const liste = (t) => (t.length > 1 ? `${t.slice(0, -1).join(', ')} et ${t[t.length - 1]}` : t[0] || '');
    const maj = (t) => (t ? t[0].toUpperCase() + t.slice(1) : '');
    ['age', 'taille', 'poids', 'sport', 'poste', 'niveau', 'objectif', 'echeance'].forEach((k) => { f[k] = r[k] || ''; });
    const c = f.contraintes, s = f.ressources;
    if (r.nb_seances) c.push(['Séances', `${r.nb_seances} par semaine${r.duree_max ? `, ${r.duree_max} maximum` : ''}`]);
    if ((r.jours || []).length) c.push(['Jours', maj(liste(r.jours.map((j) => JOUR[j]))) + ((r.moment || []).length ? ` (${liste(r.moment).toLowerCase()})` : '')]);
    const q = [r.travail ? `travail ${r.travail.toLowerCase()}` : null, r.sommeil ? `${r.sommeil} de sommeil`.toLowerCase() : null, r.stress ? `stress ${r.stress.toLowerCase()}` : null].filter(Boolean);
    if (q.length) c.push(['Quotidien', maj(q.join(', '))]);
    if (r.indispos) c.push(['Absences', r.indispos]);
    if ((r.lieu || []).length) s.push(['Lieu', maj(liste(r.lieu).toLowerCase())]);
    if ((r.materiel || []).length) s.push(['Matériel', maj(r.materiel.join(', ').toLowerCase())]);
    const M = { 'Chaque week-end': 'match chaque week-end', '1 sur 2': 'match un week-end sur deux', 'Irrégulier': 'matchs irréguliers', 'Hors saison': 'hors saison' };
    if (r.entr_nb) s.push(['Sport', [`${r.entr_nb} entraînement${Number(r.entr_nb) > 1 ? 's' : ''} par semaine${r.entr_duree ? ` de ${r.entr_duree} min` : ''}`, M[r.matchs]].filter(Boolean).join(', ')]);
    if (r.muscu_anciennete) s.push(['Musculation', r.muscu_anciennete]);
    if (r.blessure_passee === 'Oui') for (const n of [1, 2, 3]) {
      const p = `b${n}_`;
      if (!r[p + 'zone']) break;
      f.blessures.push({ zone: r[p + 'zone'], cote: r[p + 'cote'] || '', type: r[p + 'type'] || '', quand: r[p + 'quand'] || '', operee: r[p + 'operee'] === 'Oui', etat: r[p + 'aujourdhui'] || '' });
      if (r[p + 'autre'] !== 'Oui') break;
    }
    f.autres = [r.blessures_autres, r.douleur === 'Oui' && r.douleur_detail ? `Douleur en ce moment : ${r.douleur_detail}` : null, r.contre_indic === 'Oui' && r.contre_indic_detail ? `Contre-indication : ${r.contre_indic_detail}` : null].filter(Boolean).join('\n');
    MVTS.forEach((m) => { const x = r[m.id]; if (x && x.kg != null && x.reps) { const kg = U.readNum(x.kg), reps = U.readNum(x.reps); f.force[m.id] = { kg, reps, max: maxEstime(m.id, kg, reps, f.poids) }; } });
    return f;
  }

  /* ---------- Textes communs à l'appli et au PDF ---------- */
  const deg = (v) => (v == null || v === '' ? '—' : `${U.num(v)}°`);
  const valeur = (l, t, cote) => (l.pa ? (t[cote + 'p'] == null && t[cote + 'a'] == null ? '—' : `${deg(t[cote + 'p'])} / ${deg(t[cote + 'a'])}`) : deg(t[cote]));
  const rempli = (t) => !!t && ['g', 'd', 'gp', 'ga', 'dp', 'da', 'txt', 'lev', 'note', 'dlg', 'dld'].some((k) => t[k] != null && t[k] !== '');
  /* Sous le nom du test : douleur et note */
  const douleurTxt = (t, detail) => { const l = [['dlg', 'gauche'], ['dld', 'droite']].filter(([k]) => t[k]); return l.length ? `Douleur ${l.length === 2 ? 'des deux côtés' : `à ${l[0][1]}`}${detail ? ` (${[...new Set(l.map(([k]) => t[k].toLowerCase()))].join(', ')})` : ''}` : ''; };
  const noteTxt = (t) => [douleurTxt(t), t.note].filter(Boolean).join('. ');
  /* Ce qui s'écrit au lieu d'un angle : dos rond, dos creux */
  const obsDe = (t) => [t.lev === 'Oui' ? `Le mouvement se concentre en un point${t.ou ? ` (${t.ou.toLowerCase()})` : ''}` : t.lev === 'Non' ? 'Mouvement bien réparti' : null, t.txt].filter(Boolean).join('. ');
  const testsFaits = (f) => LIGNES.filter((l) => rempli(f.tests[l.id]) || (f.tests[l.id] || {}).v);
  const carsFaites = (f) => CARS.filter((k) => Bilan.carRemplie(f.cars[k.id]) || (f.cars[k.id] || {}).v);
  /* Tests et rotations contrôlées, articulation par articulation : { nom, sous, pa, obs | a, b, v } */
  const parArt = (f) => ARTS.map(([art, nom]) => ({ nom, lignes: testsFaits(f).filter((l) => l.art === art).map((l) => { const t = f.tests[l.id];
    return { nom: l.bref, pa: l.pa, note: noteTxt(t), v: t.v, ...(l.texte ? { obs: obsDe(t) || '—' } : { a: valeur(l, t, 'g'), b: valeur(l, t, 'd') }) }; })
    .concat(carsFaites(f).filter((k) => k.art === art).map((k) => ({ nom: 'Rotations contrôlées', obs: Bilan.carTexte(f.cars[k.id]) || '—', v: f.cars[k.id].v }))) })).filter((x) => x.lignes.length);
  /* Proportions : les mesures sont dans le relevé (joueur ou entraîneur), les conseils relus dans la fiche */
  const props = (c, f) => Bilan.proportions(f.taille, Store.releve(c.id).os, f.morpho.vus).map((p) => ({ ...p, conseil: (f.morpho.textes || {})[p.id] || '' }));
  const muscles = (f) => [['Points forts', f.morpho.forts], ['À développer', f.morpho.faibles]].filter(([, t]) => t);
  const forceFaite = (f) => MVTS.filter((m) => (f.force[m.id] || {}).max);
  const zoneTxt = (b) => `${b.zone || 'Zone à préciser'}${b.cote === 'Les deux' ? ', des deux côtés' : b.cote && b.cote !== 'Sans objet' ? `, côté ${b.cote === 'Droite' ? 'droit' : 'gauche'}` : ''}`;
  const detailB = (b) => [b.type, b.quand, b.operee ? 'opérée' : null].filter(Boolean).join(' · ');
  const moisAn = (iso) => { const d = U.parse(iso), m = U.MOIS[d.getMonth()]; return `${m[0].toUpperCase()}${m.slice(1)} ${d.getFullYear()}`; };
  const axesDe = (f) => f.axes.filter((a) => a.titre || a.texte);
  const kvDe = (l) => l.filter(([a, b]) => a || b);
  /* Morphologie : les mesures hebdomadaires, de la première à la dernière */
  const morpho = (c) => Store.mesuresDe(c).map((m) => { const s = Store.serieMesure(c.id, m.id); return s.length ? { m, debut: s[0], fin: s[s.length - 1], delta: Math.round((s[s.length - 1].v - s[0].v) * 10) / 10 } : null; }).filter(Boolean);
  const deltaTxt = (x) => (x.debut.date === x.fin.date ? `le ${U.fmtDM(x.fin.date)}` : x.delta ? `${x.delta > 0 ? '+' : '−'}${U.num(Math.abs(x.delta))} ${x.m.unite} depuis le ${U.fmtDM(x.debut.date)}` : `stable depuis le ${U.fmtDM(x.debut.date)}`);

  /* ---------- Schéma du corps : demi-silhouette en miroir, de face et de dos (même tracé que le gabarit) ---------- */
  const DEMI = 'M100,10 C116,10 126,22 126,38 C126,52 119,61 111,64 L111,73 C120,79 134,79 146,84 C155,88 159,99 159,113 L163,170 C164,195 167,215 167,236 C169,248 169,262 163,268 C157,273 152,263 152,250 L150,239 C148,216 146,196 145,176 L137,118 C134,140 127,165 127,190 C127,208 134,221 134,240 C136,270 134,300 129,322 C126,346 124,376 121,402 C123,412 129,420 127,428 L106,430 C106,420 108,410 108,400 C108,371 110,346 110,325 C110,300 106,271 102,252 L100,250';
  const ZONES = {
    'Tête (commotion)': { v: 'face', x: 100, y: 36, r: 22, c: true }, 'Cou': { v: 'dos', x: 100, y: 70, r: 12, c: true }, 'Épaule': { v: 'face', x: 146, y: 97, r: 14 },
    'Coude, poignet ou main': { v: 'face', x: 156, y: 200, r: 17 }, 'Haut du dos': { v: 'dos', x: 117, y: 135, r: 15, cr: 20 }, 'Bas du dos': { v: 'dos', x: 112, y: 200, r: 14, cr: 18 },
    'Hanche ou aine': { v: 'face', x: 121, y: 242, r: 14 }, 'Cuisse avant': { v: 'face', x: 120, y: 285, r: 15 }, 'Ischios': { v: 'dos', x: 120, y: 288, r: 15 }, 'Genou': { v: 'face', x: 119, y: 322, r: 13 },
    'Mollet ou tendon d\'Achille': { v: 'dos', x: 116, y: 372, r: 13 }, 'Cheville ou pied': { v: 'face', x: 115, y: 410, r: 13 },
  };
  const DEC = { face: 10, dos: 230 };
  function marques(blessures) {
    const out = [];
    blessures.forEach((b, i) => {
      const z = ZONES[b.zone];
      if (!z) return;
      /* De face, la gauche du joueur est à droite de l'image ; de dos, c'est sa droite */
      const aDroite = z.v === 'face' ? 'Gauche' : 'Droite';
      let xs = z.c ? [100] : b.cote === 'Les deux' ? [z.x, 200 - z.x] : b.cote === aDroite ? [z.x] : ['Gauche', 'Droite'].includes(b.cote) ? [200 - z.x] : null, r = z.r;
      if (!xs) { xs = [100]; r = z.cr || z.r; }
      xs.forEach((x) => out.push({ n: i + 1, x: x + DEC[z.v], y: z.y, r, col: COUL[b.etat] || '#525C6E' }));
    });
    return out;
  }
  function corps(blessures) {
    const vue = (v, nom, a, b) => `<g transform="translate(${DEC[v]},0)"><path d="${DEMI} Z" fill="#E6EDFC"/><path d="${DEMI} Z" fill="#E6EDFC" transform="translate(200,0) scale(-1,1)"/>
      <path d="${DEMI}" class="co-tr"/><path d="${DEMI}" class="co-tr" transform="translate(200,0) scale(-1,1)"/>${v === 'dos' ? '<path d="M100,80 L100,232" class="co-tr" stroke-dasharray="3 3"/>' : ''}
      <text x="100" y="462" class="co-nom">${nom}</text><text x="40" y="444" class="co-cote">${a}</text><text x="160" y="444" class="co-cote">${b}</text></g>`;
    const m = marques(blessures).map((k) => `<circle cx="${k.x}" cy="${k.y}" r="${k.r}" fill="none" stroke="${k.col}" stroke-width="3"/><circle cx="${k.x + k.r * 0.78}" cy="${k.y - k.r * 0.78}" r="9" fill="${k.col}"/><text x="${k.x + k.r * 0.78}" y="${k.y - k.r * 0.78 + 4}" class="co-num">${k.n}</text>`).join('');
    return h('div', { class: 'fi-corps', html: `<svg viewBox="0 0 440 470" role="img" aria-label="Schéma du corps, de face et de dos, avec tes blessures">${vue('face', 'De face', 'droite', 'gauche')}${vue('dos', 'De dos', 'gauche', 'droite')}${m}</svg>` });
  }

  /* ---------- Dans l'appli ---------- */
  const pastille = (v) => (v ? h('span', { class: 'verdict', style: { background: COUL[v] } }, v) : null);
  const carte = (titre, ...k) => h('section', { class: 'carte' }, titre ? h('h2', { class: 'fi-t' }, titre) : null, k);
  function vue(c) {
    const f = Store.fiche(c.id), kv = (l) => h('dl', { class: 'fi-kv' }, kvDe(l).map(([a, b]) => [h('dt', {}, a), h('dd', {}, b)]));
    const ids = [['Âge', f.age && `${f.age} ans`], ['Taille', f.taille && `${f.taille} cm`], ['Poids', f.poids && `${f.poids} kg`], ['Sport', f.sport, f.poste], ['Niveau', f.niveau]].filter((x) => x[1]);
    const mo = morpho(c), arts = parArt(f), pr = props(c, f), mu = muscles(f), force = forceFaite(f), axes = axesDe(f);
    return [
      carte('Ton point de départ', h('div', { class: 'petit doux' }, `Bilan de ${moisAn(f.date).toLowerCase()}`),
        h('div', { class: 'fi-ids' }, ids.map(([l, v, s]) => h('div', {}, h('span', { class: 'fi-l' }, l), h('strong', {}, v), s ? h('span', { class: 'petit doux' }, s) : null))),
        f.objectif ? h('div', { class: 'fi-obj' }, h('span', { class: 'fi-l' }, 'Ton objectif'), h('p', {}, `« ${f.objectif} »`), f.echeance ? h('span', { class: 'petit' }, `Échéance : ${f.echeance}`) : null) : null),
      kvDe(f.contraintes).length || kvDe(f.ressources).length ? h('div', { class: 'deux' }, kvDe(f.contraintes).length ? carte('Tes contraintes', kv(f.contraintes)) : null, kvDe(f.ressources).length ? carte('Tes ressources', kv(f.ressources)) : null) : null,
      mo.length ? carte('Ta morphologie', h('div', { class: 'fi-mo' }, mo.map((x) => h('div', {}, h('span', { class: 'fi-l' }, x.m.nom), h('strong', {}, `${U.num(x.fin.v)} ${x.m.unite}`), h('span', { class: 'petit doux' }, deltaTxt(x)))))) : null,
      carte('Tes blessures', f.blessures.length ? h('div', { class: 'fi-inj' }, corps(f.blessures), h('ol', {}, f.blessures.map((b, i) => h('li', {},
        h('span', { class: 'fi-n', style: { background: COUL[b.etat] || '#525C6E' } }, i + 1), h('div', {}, h('strong', {}, zoneTxt(b)), h('span', { class: 'petit doux' }, detailB(b)), pastille(b.etat)))))) : h('p', { class: 'texte doux' }, 'Aucune blessure de plus de 2 semaines à signaler.'),
        f.autres ? h('p', { class: 'fi-autres' }, f.autres) : null),
      arts.length ? carte('Ton bilan articulaire', arts.map((g) => h('div', { class: 'fi-tab' }, h('div', { class: 'fi-r tete art' }, h('strong', {}, g.nom), h('span', { 'aria-hidden': 'true' }, 'Gauche'), h('span', { 'aria-hidden': 'true' }, 'Droite'), h('span', {}, '')),
        g.lignes.map((l) => h('div', { class: 'fi-r' + (l.obs != null ? ' txt' : '') }, h('div', {}, l.pa ? `${l.nom} ` : l.nom, l.pa ? h('span', { class: 'petit doux' }, 'passif / actif') : null),
          l.obs != null ? h('span', { class: 'fi-obs' }, l.obs) : [h('span', { 'data-l': 'Gauche' }, l.a), h('span', { 'data-l': 'Droite' }, l.b)], l.note ? h('p', { class: 'fi-note' }, l.note) : null, h('span', { class: 'fi-v' }, pastille(l.v))))))) : null,
      pr.length || mu.length ? carte('Tes proportions', pr.length ? h('ul', { class: 'fi-pr' }, pr.map((p) => h('li', {}, h('div', {}, h('strong', {}, p.nom), h('span', { class: 'petit doux' }, p.mesure != null ? `${U.num(p.mesure)} cm` : '')), h('span', { class: 'fi-pe' }, p.etat || ''), p.conseil ? h('p', {}, p.conseil) : null))) : null,
        mu.map(([t, x]) => h('div', { class: 'fi-mu' }, h('strong', {}, t), h('p', {}, x))),
        pr.length ? h('p', { class: 'note' }, 'Tes proportions ne sont ni bonnes ni mauvaises : elles servent à choisir tes variantes d\'exercices.') : null) : null,
      force.length ? carte('Force estimée', h('div', { class: 'fi-tab' }, h('div', { class: 'fi-r tete', 'aria-hidden': 'true' }, h('span', {}, 'Mouvement'), h('span', {}, 'Max estimé'), h('span', {}, '× poids du corps'), h('span', {}, '')),
        force.map((m) => { const x = f.force[m.id], q = ratio(f, m.id); return h('div', { class: 'fi-r' }, h('div', {}, m.nom, m.precision ? h('span', { class: 'petit doux' }, m.precision) : null),
          h('span', { 'data-l': 'Max estimé' }, `${U.num(x.max)} kg`), h('span', { 'data-l': '× poids du corps' }, q ? U.num(q) : '—'), h('span', {}, pastille(x.v))); })),
        h('p', { class: 'note' }, 'Estimation à partir de ta série de travail habituelle, pas un test de force maximale.')) : null,
      axes.length ? carte('Tes priorités de travail', h('ol', { class: 'fi-axes' }, axes.map((a, i) => h('li', {}, h('span', { class: 'fi-an' }, i + 1), h('div', {}, h('strong', {}, a.titre), a.texte ? h('p', {}, a.texte) : null))))) : null,
      h('p', { class: 'note' }, 'Ce bilan ne remplace pas un avis médical.')].filter(Boolean);
  }

  /* L'essentiel pour prescrire, affiché à l'entraîneur pendant qu'il construit une séance */
  function resume(c) {
    const f = Store.fiche(c.id);
    if (!f) return null;
    const l = [
      ['Priorités', axesDe(f).map((a, i) => `${i + 1}. ${a.titre}`)],
      ['Blessures', f.blessures.map((b) => `${zoneTxt(b)} (${[b.type, b.etat].filter(Boolean).join(', ').toLowerCase()})`).concat(f.autres ? [f.autres.replace(/\n/g, ' ')] : [])],
      ['Mobilité à travailler', LIGNES.filter((x) => (f.tests[x.id] || {}).v === TR).map((x) => { const t = f.tests[x.id], d = douleurTxt(t).toLowerCase(); return x.texte ? `${x.nom} : ${[obsDe(t), d].filter(Boolean).join(', ')}` : `${x.nom} (G ${valeur(x, t, 'g')}, D ${valeur(x, t, 'd')}${d ? `, ${d}` : ''})`; })],
      ['Contrôle à travailler', CARS.filter((k) => (f.cars[k.id] || {}).v === TR).map((k) => `${k.nom} : ${Bilan.carTexte(f.cars[k.id])}`)],
      ['Force à travailler', MVTS.filter((m) => (f.force[m.id] || {}).v === 'À travailler').map((m) => `${m.nom}, ${U.num(ratio(f, m.id))} × son poids`)],
      ['Proportions', props(c, f).filter((p) => p.etat && !['Moyennes', 'Moyenne', 'Moyen', Bilan.MOYEN].includes(p.etat)).map((p) => `${p.nom} : ${p.etat.toLowerCase()}`)],
      ['À développer', f.morpho.faibles ? [f.morpho.faibles] : []],
      ['Contraintes', kvDe(f.contraintes).map(([a, b]) => `${a} : ${b}`)],
      ['Ressources', kvDe(f.ressources).map(([a, b]) => `${a} : ${b}`)]].filter(([, x]) => x.length);
    return l.length ? l : null;
  }

  /* ---------- PDF : des pages A4 dessinées comme le gabarit, puis rangées dans un fichier PDF. Sans bibliothèque ni connexion. ---------- */
  const LARG = 1654, K = LARG / 210, HAUT = Math.round(297 * K), PT = 0.3528;
  const image = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  async function pagesDe(c) {
    const f = Store.fiche(c.id);
    const [logo, symbole] = await Promise.all([image('img/logo-blanc.svg'), image('img/symbole-blanc.svg'), ...['400 20px Poppins', '600 20px Poppins', '600 20px "Clash Display"'].map((p) => document.fonts.load(p, 'Aé'))]);
    const N = '#0D1B2A', B = '#1C44C7', LV = '#DBE9FE', G = '#525C6E', LI = '#DCE3F3', pages = [];
    let x, y, sec = false, entete = null;

    const rect = (X, Y, W, H, o = {}) => {
      if (sec) return;
      const r = Math.min(o.r || 0, W / 2, H / 2) * K, a = X * K, b = Y * K, w = W * K, g = H * K;
      x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + g, r); x.arcTo(a + w, b + g, a, b + g, r); x.arcTo(a, b + g, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath();
      if (o.f) { x.fillStyle = o.f; x.fill(); }
      if (o.s) { x.strokeStyle = o.s; x.lineWidth = (o.e || 0.25) * K; x.stroke(); }
    };
    const rond = (X, Y, r, col) => { if (sec) return; x.beginPath(); x.arc(X * K, Y * K, r * K, 0, 7); x.fillStyle = col; x.fill(); };
    const police = (o) => { x.font = `${o.c || o.g ? 600 : 400} ${(o.t || 9.4) * PT * K}px ${o.c ? '"Clash Display"' : 'Poppins'}, sans-serif`; };
    const large = (t, o) => { police(o); return (x.measureText(t).width + (o.esp || 0) * t.length * (o.t || 9.4) * PT * K) / K; };
    /* Écrit un texte sur la largeur o.max, à partir du haut Y ; rend le bas du texte */
    const ecrire = (t, X, Y, o = {}) => {
      const lh = (o.t || 9.4) * PT * (o.lh || 1.4), lignes = [];
      String(t).split('\n').forEach((par) => {
        let l = '';
        par.split(' ').forEach((m) => { const e = l ? `${l} ${m}` : m; if (o.max && l && large(e, o) > o.max) { lignes.push(l); l = m; } else l = e; });
        lignes.push(l);
      });
      if (!sec) {
        police(o); x.fillStyle = o.col || N; x.globalAlpha = o.op || 1; x.textBaseline = 'alphabetic';
        lignes.forEach((l, i) => {
          const base = (Y + i * lh + lh / 2 + (o.t || 9.4) * PT * 0.35) * K, w = large(l, o);
          let px = (o.al === 'd' ? X - w : o.al === 'm' ? X - w / 2 : X) * K;
          if (!o.esp) { x.fillText(l, px, base); return; }
          for (const ch of l) { x.fillText(ch, px, base); px += x.measureText(ch).width + o.esp * (o.t || 9.4) * PT * K; }
        });
        x.globalAlpha = 1;
      }
      return Y + lignes.length * lh;
    };
    const puce = (t, X, Y, al) => { const w = large(t, { t: 8, g: true }) + 5.4; rect(al === 'd' ? X - w : X, Y, w, 4.9, { r: 2.5, f: COUL[t] }); ecrire(t, (al === 'd' ? X - w : X) + 2.7, Y + 0.45, { t: 8, g: true, col: '#fff' }); return Y + 4.9; };

    const page = () => {
      const cv = document.createElement('canvas'); cv.width = LARG; cv.height = HAUT; x = cv.getContext('2d'); pages.push(cv);
      rect(0, 0, 210, 297, { f: '#F5F7FF' }); rect(0, 0, 210, 31.8, { f: N });
      ecrire(entete[0].toUpperCase(), 14, 9.6, { t: 8.2, g: true, col: LV, esp: 0.16, op: 0.85 });
      ecrire(entete[1].toUpperCase(), 14, 14.2, { t: 24, c: true, col: '#F5F7FF', lh: 1.1 });
      if (logo) x.drawImage(logo, (196 - 12 * 2.9456) * K, 13 * K, 12 * 2.9456 * K, 12 * K);
      y = 36.8;
      if (pages.length === 1) {
        rect(0, 31.8, 210, 12.4, { f: LV });
        ecrire('BILAN DE', 14, 34.9, { t: 12, c: true }); ecrire(c.prenom, 14 + large('BILAN DE ', { t: 12, c: true }) + 1.5, 34.9, { t: 12, c: true, col: B });
        ecrire(moisAn(f.date), 196, 35.6, { t: 9.6, col: G, al: 'd' });
        y = 49.2;
      }
    };
    const BAS = 283;
    const poser = (bloc, ecart = 4) => { sec = true; const fin = bloc(y); sec = false; if (fin > BAS) page(); y = bloc(y) + ecart; };
    const titre = (t, Y) => ecrire(t.toUpperCase(), 14, Y, { t: 12.5, c: true }) + 1.4;

    /* Recto */
    entete = ['Bilan complet · Ta fiche récapitulative', 'Ton point de départ']; page();
    poser((Y) => {
      const l = (182 - 12) / 5;
      const V = [['Âge', f.age, 'ans'], ['Taille', f.taille, 'cm'], ['Poids', f.poids, 'kg'], ['Sport', f.sport, null, f.poste], ['Niveau', f.niveau]];
      let bas = Y + 17;
      const dessin = (H) => V.forEach(([a, v, u, sous], i) => {
        const X = 14 + i * (l + 3); rect(X, Y, l, H, { r: 2, f: '#fff', s: LI });
        ecrire(a.toUpperCase(), X + 3.5, Y + 2.8, { t: 7.6, g: true, col: G, esp: 0.08 });
        let b;
        if (u) { ecrire(U.num(U.readNum(v)) || '—', X + 3.5, Y + 7, { t: 15, c: true, col: B, lh: 1.15 }); ecrire(u, X + 4.6 + large(U.num(U.readNum(v)) || '—', { t: 15, c: true }), Y + 8.6, { t: 9, g: true }); b = Y + 15; }
        else { b = ecrire(v || '—', X + 3.5, Y + 7.4, { t: 11, c: true, lh: 1.15, max: l - 6 }); if (sous) b = ecrire(sous, X + 3.5, b + 0.3, { t: 8.2, col: G, max: l - 6, lh: 1.25 }); }
        bas = Math.max(bas, b + 2.6);
      });
      const garde = sec; sec = true; dessin(1); sec = garde; dessin(bas - Y);
      return bas;
    });
    if (f.objectif) poser((Y) => {
      const corpsObj = () => { let b = ecrire('TON OBJECTIF', 20, Y + 4.4, { t: 8, g: true, col: LV, esp: 0.16, op: 0.85 }); b = ecrire(`« ${f.objectif} »`, 20, b + 1, { t: 15, c: true, col: '#F5F7FF', lh: 1.25, max: 170 }); return f.echeance ? ecrire(`Échéance : ${f.echeance}`, 20, b + 1.4, { t: 9.4, col: LV, max: 170 }) : b; };
      const garde = sec; sec = true; const b = corpsObj() + 4.4; sec = garde;
      rect(14, Y, 182, b - Y, { r: 2, f: N }); corpsObj(); return b;
    });
    const kv = [['Tes contraintes', kvDe(f.contraintes)], ['Tes ressources', kvDe(f.ressources)]].filter(([, l]) => l.length);
    if (kv.length) poser((Y) => {
      const l = 88.75, colonne = ([t, lignes], i) => { const X = 14 + i * (l + 4.5); let b = ecrire(t.toUpperCase(), X + 5, Y + 3.8, { t: 11, c: true, col: B }) + 1.6; lignes.forEach(([a, v]) => { ecrire(a, X + 5, b + 0.2, { t: 8.6, g: true, col: G, max: 25 }); b = ecrire(v, X + 34, b, { max: l - 38 }) + 1.4; }); return b + 2.2; };
      const garde = sec; sec = true; const bas = Math.max(...kv.map(colonne)); sec = garde;
      kv.forEach((_, i) => rect(14 + i * (l + 4.5), Y, l, bas - Y, { r: 2, f: '#fff', s: LI })); kv.forEach(colonne); return bas;
    });
    const mo = morpho(c);
    if (mo.length) poser((Y) => {
      const b = titre('Ta morphologie', Y), l = 182 / mo.length;
      rect(14, b, 182, 15.6, { r: 2, f: '#fff', s: LI });
      mo.forEach((m, i) => {
        const X = 14 + i * l + 3; if (i) rect(14 + i * l, b + 2.6, 0.2, 10.4, { f: LI });
        ecrire(m.m.nom, X, b + 1.9, { t: 7.8, g: true, col: G }); ecrire(`${U.num(m.fin.v)} ${m.m.unite}`, X, b + 5.6, { t: 11, c: true, lh: 1.2 });
        ecrire(m.debut.date === m.fin.date ? `le ${U.fmtDM(m.fin.date)}` : m.delta ? `${m.delta > 0 ? '+' : '−'}${U.num(Math.abs(m.delta))} ${m.m.unite}` : 'stable', X, b + 10.4, { t: 7.8, col: G });
      });
      return b + 15.6;
    });
    poser((Y) => {
      const T = titre('Tes blessures', Y);
      let lx = 196;
      ETATS.slice().reverse().forEach((e) => { const w = large(e, { t: 8 }); ecrire(e, lx, Y + 1, { t: 8, col: G, al: 'd' }); rond(lx - w - 2.6, Y + 3, 1.3, COUL[e]); lx -= w + 7.6; });
      if (!sec) {
        const s = (66 / 440) * K, half = new Path2D(DEMI), plein = new Path2D(`${DEMI} Z`);
        ['face', 'dos'].forEach((v) => {
          for (const miroir of [false, true]) {
            x.save(); x.translate(14 * K + DEC[v] * s, T * K); if (miroir) x.transform(-s, 0, 0, s, 200 * s, 0); else x.scale(s, s);
            x.fillStyle = '#E6EDFC'; x.fill(plein); x.strokeStyle = '#8FA3D6'; x.lineWidth = 1.6; x.lineJoin = 'round'; x.stroke(half); x.restore();
          }
          const X = 14 + (DEC[v] + 100) * 0.15;
          ecrire(v === 'face' ? 'DE FACE' : 'DE DOS', X, T + 66.6, { t: 7.4, c: true, al: 'm' });
          ecrire(v === 'face' ? 'droite' : 'gauche', X - 9.4, T + 64, { t: 6.4, col: G, al: 'm' }); ecrire(v === 'face' ? 'gauche' : 'droite', X + 9.4, T + 64, { t: 6.4, col: G, al: 'm' });
        });
        marques(f.blessures).forEach((m) => {
          x.beginPath(); x.arc(14 * K + m.x * s, T * K + m.y * s, m.r * s, 0, 7); x.strokeStyle = m.col; x.lineWidth = 3 * s; x.stroke();
          const a = 14 + (m.x + m.r * 0.78) * 0.15, b = T + (m.y - m.r * 0.78) * 0.15; rond(a, b, 1.3, m.col); ecrire(m.n, a, b - 1.3, { t: 5.4, c: true, col: '#fff', al: 'm', lh: 1.4 });
        });
      }
      let b = T;
      const item = (n, col, tt, det, etat) => {
        const dedans = () => { let q = ecrire(tt, 98.5, b + 2.2, { t: 9.8, g: true, max: 94 }); if (det) q = ecrire(det, 98.5, q, { t: 8.6, col: G, max: 94 }); return (etat ? puce(etat, 98.5, q + 0.9) : q) + 2.4; };
        const garde = sec; sec = true; const bas = dedans(); sec = garde;
        rect(86, b, 110, bas - b, { r: 2, f: '#fff', s: LI }); if (n) { rond(92, b + 5.4, 3, col); ecrire(n, 92, b + 2.9, { t: 9.5, c: true, col: '#fff', al: 'm', lh: 1.5 }); }
        dedans(); b = bas + 2;
      };
      f.blessures.forEach((e, i) => item(i + 1, COUL[e.etat] || G, zoneTxt(e), detailB(e), e.etat));
      if (f.autres) item(null, null, 'Autres', f.autres);
      if (!f.blessures.length && !f.autres) ecrire('Aucune blessure de plus de 2 semaines à signaler.', 86, T + 3, { col: G, t: 9.6 });
      return Math.max(b, T + 70.4);
    });

    /* Verso */
    const arts = parArt(f), pr = props(c, f), mu = muscles(f), force = forceFaite(f), axes = axesDe(f);
    if (arts.length || pr.length || mu.length || force.length || axes.length) {
      entete = ['Bilan complet · Tes tests', 'Tes tests et tes priorités']; page();
      /* Un tableau tient d'un bloc : un par articulation, pour que la page se coupe entre deux articulations. l.obs : du texte à la place des deux colonnes ; l.sous : précision ; l.note : ligne libre */
      const tableau = (T, colonnes, lignes) => (Y) => {
        const h0 = T ? titre(T, Y) : Y; let b;
        const tout = () => {
          b = h0; rect(14, b, 182, 6.8, { r: 2, f: B }); rect(14, b + 3.8, 182, 3, { f: B });
          ecrire(colonnes[0], 17, b + 1.2, { t: 8.8, g: true, col: '#fff' }); ecrire(colonnes[1], 124, b + 1.3, { t: 8.4, g: true, col: '#fff', al: 'm' }); ecrire(colonnes[2], 152, b + 1.3, { t: 8.4, g: true, col: '#fff', al: 'm' }); if (colonnes[3]) ecrire(colonnes[3], 193, b + 1.3, { t: 8.4, g: true, col: '#fff', al: 'd' });
          b += 6.8;
          lignes.forEach((l, i) => {
            if (i) rect(14, b, 182, 0.2, { f: LI });
            const Y0 = b + 1.1, OB = 66; let q = ecrire(l.nom, 17, Y0, { t: 9.2, max: l.obs != null ? OB - 19 : 92 });
            if (l.pa) ecrire('passif / actif', 18.6 + large(l.nom, { t: 9.2 }), Y0 + 0.45, { t: 7.6, col: G });
            if (l.obs != null) q = Math.max(q, ecrire(l.obs, OB, Y0, { t: 9.2, max: l.v ? 168 - OB : 192 - OB })); else { ecrire(l.a, 124, Y0, { al: 'm', t: 9.2 }); ecrire(l.b, 152, Y0, { al: 'm', t: 9.2, g: l.gras }); }
            if (l.v) puce(l.v, 193, Y0 - 0.2, 'd');
            if (l.note) q = ecrire(l.note, 17, q, { t: 8, col: G, max: 150 });
            b = Math.max(q, Y0 + 4.6) + 1;
          });
        };
        const garde = sec; sec = true; tout(); sec = garde; rect(14, h0, 182, b - h0, { r: 2, f: '#fff', s: LI }); tout();
        return b;
      };
      arts.forEach((g, i) => poser(tableau(i ? null : 'Ton bilan articulaire', [g.nom, 'Gauche', 'Droite', 'Verdict'], g.lignes), i === arts.length - 1 ? 4 : 2.6));
      if (pr.length) {
        poser(tableau('Tes proportions', ['Segment', 'Mesure', 'Pour ta taille'], pr.map((p) => ({ nom: p.nom, a: p.mesure != null ? `${U.num(p.mesure)} cm` : 'à l\'œil', b: p.etat || '—', note: p.conseil }))), 0.8);
        poser((Y) => ecrire('Tes proportions ne sont ni bonnes ni mauvaises : elles servent à choisir tes variantes d\'exercices.', 14, Y, { t: 8.2, col: G }), 3.4);
      }
      if (mu.length) poser((Y) => { const lignes = () => mu.reduce((q, [t, v]) => { ecrire(t, 19, q, { t: 9.2, g: true, col: B }); return ecrire(v, 52, q, { t: 9.2, max: 138 }) + 1.6; }, Y + 3) + 1.4; const garde = sec; sec = true; const b = lignes(); sec = garde; rect(14, Y, 182, b - Y, { r: 2, f: '#fff', s: LI }); lignes(); return b; }, 4);
      if (force.length) {
        poser(tableau('Force estimée', ['Mouvement', 'Max estimé', '× poids du corps', 'Verdict'], force.map((m) => ({ nom: m.nom, note: m.precision, a: `${U.num(f.force[m.id].max)} kg`, b: ratio(f, m.id) ? U.num(ratio(f, m.id)) : '—', v: f.force[m.id].v }))), 0.8);
        poser((Y) => ecrire('Estimation à partir de ta série de travail habituelle, pas un test de force maximale.', 14, Y, { t: 8.2, col: G }), 3.4);
      }
      for (let i = 0; i < axes.length; i += 2) poser((Y) => {
        const T = i ? Y : titre('Tes priorités de travail', Y), deux = axes.slice(i, i + 2), l = 89.5;
        const un = (a, k) => { const X = 14 + k * (l + 3), n = String(i + k + 1); ecrire(n, X + 5.4, T + 2.2, { t: 16, c: true, col: B, lh: 1.1 }); const b = ecrire(a.titre.toUpperCase(), X + 8.4 + large(n, { t: 16, c: true }), T + 3.3, { t: 11, c: true, lh: 1.25, max: l - 17 }); return (a.texte ? ecrire(a.texte, X + 5.4, b + 1.3, { t: 9.2, max: l - 10 }) : b) + 2.6; };
        const garde = sec; sec = true; const bas = Math.max(...deux.map(un)); sec = garde;
        deux.forEach((_, k) => { const X = 14 + k * (l + 3); rect(X, T, l, bas - T, { r: 2, f: B }); rect(X + 1.6, T, l - 1.6, bas - T, { r: 1.4, f: '#fff', s: LI }); });
        deux.forEach(un); return bas;
      }, 3);
    }
    pages.forEach((p, i) => {
      x = p.getContext('2d'); rect(0, 285.4, 210, 11.6, { f: N });
      if (symbole) x.drawImage(symbole, 14 * K, 288.7 * K, 5 * 1.2196 * K, 5 * K);
      ecrire('Document personnel · Ce bilan ne remplace pas un avis médical', 23, 289.3, { t: 7.6, col: LV }); ecrire(`${i + 1} / ${pages.length}`, 196, 289.3, { t: 7.6, col: LV, al: 'd' });
    });
    return pages;
  }

  async function pdf(c) {
    const pages = await pagesDe(c), enc = new TextEncoder(), morceaux = [], pos = [];
    let taille = 0;
    const mettre = (d) => { const o = typeof d === 'string' ? enc.encode(d) : d; morceaux.push(o); taille += o.length; };
    const objet = (n, entete, flux) => { pos[n] = taille; mettre(`${n} 0 obj\n${entete}\n`); if (flux) { mettre('stream\n'); mettre(flux); mettre('\nendstream\n'); } mettre('endobj\n'); };
    const utf16 = (t) => `<FEFF${[...t].map((ch) => ch.charCodeAt(0).toString(16).padStart(4, '0')).join('').toUpperCase()}>`;
    mettre('%PDF-1.4\n%\u00e2\u00e3\n');
    objet(1, '<< /Type /Catalog /Pages 2 0 R >>');
    objet(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] >>`);
    objet(3, `<< /Title ${utf16(`Fiche récapitulative - ${c.prenom}`)} /Author ${utf16('Matthieu Janura Coaching')} >>`);
    for (let i = 0; i < pages.length; i++) {
      const n = 4 + i * 3, jpg = new Uint8Array(await (await new Promise((ok) => pages[i].toBlob(ok, 'image/jpeg', 0.92))).arrayBuffer());
      const dessin = enc.encode('q 595.28 0 0 841.89 0 0 cm /Im Do Q');
      objet(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im ${n + 1} 0 R >> >> /Contents ${n + 2} 0 R >>`);
      objet(n + 1, `<< /Type /XObject /Subtype /Image /Width ${LARG} /Height ${HAUT} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>`, jpg);
      objet(n + 2, `<< /Length ${dessin.length} >>`, dessin);
    }
    const debut = taille, nb = 4 + pages.length * 3;
    mettre(`xref\n0 ${nb}\n0000000000 65535 f \n${pos.slice(1).map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${nb} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${debut}\n%%EOF`);
    return new Blob(morceaux, { type: 'application/pdf' });
  }

  /* Sur téléphone, la feuille de partage (Fichiers, WhatsApp, impression) ; sur ordinateur, un téléchargement */
  async function telecharger(c, bouton) {
    const dit = bouton.textContent;
    bouton.disabled = true; bouton.textContent = 'Je prépare la fiche…';
    try {
      const fichier = new File([await pdf(c)], `Fiche récapitulative - ${c.prenom}.pdf`, { type: 'application/pdf' });
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [fichier] })) {
        try { await navigator.share({ files: [fichier] }); return; } catch (e) { if (e.name === 'AbortError') return; }
      }
      const url = URL.createObjectURL(fichier), a = h('a', { href: url, download: fichier.name });
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { U.toast('La fiche n\'a pas pu être créée. Réessaie.'); } finally { bouton.disabled = false; bouton.textContent = dit; }
  }
  const bouton = (c, texte, cls = 'btn ghost') => { const b = h('button', { type: 'button', class: cls, onclick: () => telecharger(c, b) }, texte); return b; };

  window.Fiche = { DEMI, VERDICTS, ETATS, COUL, GROUPES, LIGNES, MVTS, ZONES: Object.keys(ZONES).concat('Autre'), vide, depuis, separer, obsDe, douleurTxt, maxEstime, ratio, vue, resume, corps, pdf, pagesDe, bouton, rempli, ranger, nomRef, famille, valeur };
})();
