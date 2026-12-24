/* Côté entraîneur : remplir la fiche récapitulative d'un joueur et mesurer les angles sur ses photos et vidéos.
   Tout s'enregistre au fur et à mesure ; le joueur ne voit la fiche qu'une fois partagée. */
(function () {
  const { h } = U;
  /* Articulations dépliées, par client : elles le restent quand la page se redessine */
  const ouvertes = new Set();
  const TYPES = ['Entorse', 'Élongation ou déchirure musculaire', 'Tendinite ou tendinopathie', 'Luxation', 'Fracture', 'Ligament rompu', 'Commotion', 'Je ne sais pas', 'Autre'];

  function onglet(c) {
    const { champ, saisie, liste, petit, bouton, redessiner } = Coach.outils;
    const f = Store.fiche(c.id);
    if (!f) return h('section', { class: 'carte' }, h('p', { class: 'texte' }, `${c.prenom} n'a pas encore de fiche.`), bouton('Créer sa fiche', () => { const r = Store.reponses(c.id); Store.setFiche(c.id, r ? Fiche.depuis(r) : Fiche.vide()); if (r) Store.releve(c.id).repris = true; Store.save(); redessiner(); }, ''));
    const Q = Store.releve(c.id), A = Q.accord;
    const dit = A ? `Accord pour ses données de santé donné le ${U.fmtDM(A.date)}${A.majeur ? '' : ', mineur avec l\'accord d\'un parent'}.` : 'Pas encore d\'accord pour ses données de santé : il est demandé à la première ouverture de son espace.';
    const garder = () => Store.setFiche(c.id, f);
    const lier = (o, k, attrs = {}, tag) => { const el = tag === 'long' ? h('textarea', { class: 'input', rows: 2, ...attrs, oninput: () => { o[k] = el.value; garder(); } }, o[k] || '') : saisie(o[k], { ...attrs, oninput: () => { o[k] = el.value; garder(); } }); return el; };
    const nombre = (o, k, attrs, apres) => { const el = saisie(o[k] == null ? '' : U.num(o[k]), { inputmode: 'decimal', ...attrs, onchange: () => {
      const v = U.readNum(el.value);
      if (el.value.trim() && v == null) { el.value = o[k] == null ? '' : U.num(o[k]); U.toast('Un nombre, par exemple 42.'); return; }
      if (v == null) delete o[k]; else o[k] = v;
      garder(); if (apres) apres();
    } }); return el; };
    const verdict = (o, nom, conseil) => h('div', { class: 'vd', role: 'group', 'aria-label': `Verdict, ${nom}` }, Fiche.VERDICTS.map((v) => {
      const b = h('button', { type: 'button', class: 'opt' + (o.v === v ? ' on' : ''), 'aria-pressed': String(o.v === v), onclick: () => {
        if (o.v === v) delete o.v; else o.v = v;
        Fiche.ranger(f); garder(); b.parentNode.querySelectorAll('.opt').forEach((x) => { const on = x.textContent === o.v; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
        if (conseil) conseil(); priorites();
      } }, v); return b;
    }));
    const carte = (titre, ...k) => h('section', { class: 'carte an' }, h('h2', { class: 'fi-t' }, titre), k);
    const lignes = (cle, titre, ajout) => carte(titre, f[cle].map((l, i) => h('div', { class: 'an-kv' }, lier(l, 0, { placeholder: 'Séances', 'aria-label': `${titre}, libellé ${i + 1}` }), lier(l, 1, { rows: 1, class: 'input auto', 'aria-label': `${titre}, détail ${i + 1}` }, 'long'), petit('Retirer', () => { f[cle].splice(i, 1); garder(); redessiner(); }, { label: `Retirer la ligne ${i + 1}, ${titre}` }))),
      petit(ajout, () => { f[cle].push(['', '']); garder(); redessiner(); }));

    /* Bilan articulaire : une section repliable par articulation, avec les fichiers reçus, ce que le joueur a senti et une ligne par mesure */
    const R = Store.releve(c.id), nbs = [], relire = [], etats = [], poses = [];
    const fichiers = Medias.liste(c.id).catch(() => []);
    const lienMesure = (g, sans, avec) => { const a = h('a', { class: 'lien-btn', href: `#/coach/c/${c.id}/mesure/${g.n}` }, sans); fichiers.then((l) => { const n = l.filter((m) => m.n === g.n).length; if (n) a.textContent = `${avec || sans} (${n})`; }); return a; };
    const sentiDe = (g) => { const r = R[g.n] || {}, seul = !r.d && (g.n === 8 || g.art === 'cou' || (g.car && g.art === 'dos')); return [r.g && (seul ? r.g : `${r.g} à gauche`), r.d && `${r.d} à droite`].filter(Boolean).join(', ').toLowerCase() + (r.ou ? ` (${r.ou})` : ''); };
    const entete = (g, nom, lien) => { const s = sentiDe(g); return [h('div', { class: 'an-gt' }, h('strong', {}, nom), lien), s ? h('p', { class: 'an-senti' }, `Senti par ${c.prenom} : ${s}`) : null]; };
    /* Ce que disent les seuils : une proposition, l'entraîneur tranche avec les deux boutons */
    const avecAvis = (o, nom, avis) => {
      const lu = h('p', { class: 'an-lu', role: 'status' });
      const lire = () => { const { x, v } = avis(); U.clear(lu); lu.hidden = !x; if (x) lu.append(...x); vd.querySelectorAll('.opt').forEach((b) => b.classList.toggle('propose', !o.v && b.textContent === v)); resumer(); };
      const vd = verdict(o, nom, lire); relire.push(lire); poses.push(() => (o.v ? null : { o, v: avis().v }));
      return { vd, lu };
    };
    const ligneTest = (g, l) => {
      const t = f.tests[l.id] || (f.tests[l.id] = {}), maj = () => relire.forEach((r2) => r2());
      const { vd, lu } = avecAvis(t, l.nom, () => { const x = Reperes.lire(f, l); return { v: Reperes.propose(x), x: x && [x.niveau != null ? h('strong', { class: `lu${x.niveau}` }, Reperes.ETATS[x.niveau]) : null, x.raisons.length ? h('span', {}, `${x.raisons.join('. ')}.`) : null].filter(Boolean) }; });
      const cote = (k, nom) => h('div', { class: 'an-c' }, h('span', { class: 'cf-l' }, l.pa ? `${nom}, passif puis actif` : nom),
        (l.pa ? [['p', 'passif'], ['a', 'actif']] : [['', '']]).map(([m, mn]) => h('span', { class: 'avec-unite' }, nombre(t, k + m, { placeholder: mn, 'aria-label': `${l.nom}, ${nom.toLowerCase()} ${mn}` }, maj), h('span', { class: 'unite' }, '°'))));
      const choisir = (k, options, nom) => { const s = liste([['', nom]].concat(options.map((x) => [x, x])), t[k] || '', (v) => { if (v) t[k] = v; else delete t[k]; garder(); dire(); maj(); }); s.setAttribute('aria-label', `${l.nom}, ${nom.toLowerCase()}`); return s; };
      const id = `notes-${l.id}`, resume = h('summary', {}), dire = () => { const x = [Fiche.douleurTxt(t, true), t.note].filter(Boolean).join('. '); resume.textContent = x || 'Douleur et note'; resume.classList.toggle('plein', !!x); };
      dire();
      return h('div', { class: 'an-l' + (l.texte ? ' dos' : '') }, l.court ? h('span', { class: 'an-n' }, l.court) : null,
        l.texte ? [choisir('lev', ['Oui', 'Non'], 'Point de levier ?'), choisir('ou', Bilan.LEVIERS, 'Où ?'), lier(t, 'txt', { placeholder: 'Ce que tu observes', 'aria-label': `${l.nom}, observation` })] : [cote('g', 'Gauche'), cote('d', 'Droite')], vd, lu,
        h('details', { class: 'an-dn' }, resume, h('div', {}, choisir('dlg', Bilan.DOULEURS, 'Douleur à gauche'), choisir('dld', Bilan.DOULEURS, 'Douleur à droite'),
          lier(t, 'note', { placeholder: 'Note, lue par le joueur', list: id, 'aria-label': `${l.nom}, note`, onchange: dire }), h('datalist', { id }, Bilan.NOTES.map((x) => h('option', { value: x }))))));
    };
    const ligneCar = (k) => {
      const x = f.cars[k.id] || (f.cars[k.id] = {});
      const { vd, lu } = avecAvis(x, `rotations contrôlées, ${k.nom}`, () => { const t = Bilan.carTexte(x); return { v: Bilan.carPropose(k, x), x: t ? [h('span', {}, t)] : null }; });
      return h('div', { class: 'an-g' }, entete(k, 'Rotations contrôlées', lienMesure(k, 'Cocher la grille', 'Regarder et cocher')), h('div', { class: 'an-l car' }, lu, vd));
    };
    const TR = 'À travailler', bilan = Bilan.ARTS.map(([art, nom]) => {
      const etat = h('span', { class: 'petit doux' }), cle = `${c.id}.${art}`, gs = Fiche.GROUPES.filter((g) => g.art === art), ks = Bilan.CARS.filter((k) => k.art === art);
      const vs = () => gs.flatMap((g) => g.lignes.map((l) => (f.tests[l.id] || {}).v)).concat(ks.map((k) => (f.cars[k.id] || {}).v));
      etats.push(() => { const l = vs(), n = l.filter(Boolean).length, t = l.filter((v) => v === TR).length; U.clear(etat).append(`${n} sur ${l.length} jugés`); if (t) etat.append(h('span', { class: 'an-at' }, `${t} à travailler`)); });
      const d = h('details', { class: 'an-art', open: ouvertes.has(cle), ontoggle: () => { if (d.open) ouvertes.add(cle); else ouvertes.delete(cle); } }, h('summary', {}, h('strong', {}, nom), etat),
        gs.map((g) => h('div', { class: 'an-g' }, entete(g, g.nom, lienMesure(g, g.points ? 'Mesurer les angles' : 'Voir la vidéo')), g.lignes.map((l) => ligneTest(g, l)))), ks.map(ligneCar));
      return d;
    });
    const reprendre = h('button', { type: 'button', class: 'btn ghost', onclick: () => {
      const l = poses.map((p) => p()).filter((x) => x && x.v); l.forEach((x) => { x.o.v = x.v; }); Fiche.ranger(f); garder(); redessiner(); U.toast(`${l.length} verdict${l.length > 1 ? 's' : ''} repris. Tu peux corriger chacun.`);
    } });
    function resumer() { etats.forEach((e) => e()); const n = poses.map((p) => p()).filter((x) => x && x.v).length; reprendre.hidden = !n; reprendre.textContent = n > 1 ? `Reprendre les ${n} verdicts proposés` : 'Reprendre le verdict proposé'; }
    relire.forEach((r2) => r2());

    /* Proportions : les longueurs viennent du joueur ou d'ici, les conseils ne partent dans la fiche qu'une fois repris ou écrits */
    const M = f.morpho, O = R.os || (R.os = {}), props = h('div', {});
    M.textes = M.textes || {}; M.vus = M.vus || {};
    function proportions() {
      const l = Bilan.proportions(f.taille, O, M.vus), pc = (x) => `${U.num(Math.round(x * 1000) / 10)} %`, aReprendre = l.filter((p) => !M.textes[p.id] && Bilan.conseil(p));
      /* Un conseil proposé, repris sans retouche, suit la mesure */
      Object.keys(M.textes).forEach((id) => { if (Bilan.estPropose(id, M.textes[id])) { const p = l.find((x) => x.id === id), t = p && Bilan.conseil(p); if (t) M.textes[id] = t; else delete M.textes[id]; } });
      U.clear(props).append(...[
        l.length ? h('div', { class: 'an-prs' }, l.map((p) => h('div', { class: 'an-pr' }, h('div', {}, h('strong', {}, p.nom), h('span', { class: p.etat && p.etat !== Bilan.MOYEN ? 'an-pe' : 'petit doux' }, p.etat || 'Il manque sa taille'),
          p.part != null ? h('span', { class: 'petit doux' }, `${U.num(p.mesure)} cm, ${pc(p.part)} de sa taille, ${pc(p.ref)} en moyenne`) : null),
          lier(M.textes, p.id, { rows: 1, class: 'input auto', placeholder: Bilan.conseil(p) || 'Rien à adapter', 'aria-label': `Conseil, ${p.nom}` }, 'long')))) : h('p', { class: 'petit doux' }, `Aucune longueur pour l'instant. ${c.prenom} peut les entrer dans son espace, ou toi ici.`),
        aReprendre.length ? bouton(aReprendre.length > 1 ? `Reprendre les ${aReprendre.length} conseils proposés` : 'Reprendre le conseil proposé', () => { aReprendre.forEach((p) => { M.textes[p.id] = Bilan.conseil(p); }); garder(); proportions(); }) : null].filter(Boolean));
      props.querySelectorAll('textarea.auto').forEach((t) => { t.style.height = 'auto'; if (t.scrollHeight) t.style.height = `${t.scrollHeight + 2}px`; });
    }
    requestAnimationFrame(proportions);
    const taille = () => { garder(); proportions(); };

    /* Priorités : une seule liste, dans l'ordre. Se redessine seule pour ne pas perdre la place dans la page */
    const prio = h('div', {});
    function priorites() {
      const n = f.axes.length, changer = () => { garder(); priorites(); }, mettre = (i, j) => { const [a] = f.axes.splice(i, 1); f.axes.splice(j, 0, a); changer(); };
      const detail = (a) => (id) => { const l = Fiche.LIGNES.find((x) => x.id === id), t = f.tests[id], k = Bilan.CARS.find((x) => x.id === id); if (k) return `${Fiche.nomRef(id)} : ${Bilan.carTexte(f.cars[id])}`; if (a.refs.length > 1 && l) return `${l.nom}${l.texte ? '' : ` (G ${Fiche.valeur(l, t, 'g')}, D ${Fiche.valeur(l, t, 'd')})`}`; return l ? (l.texte ? Fiche.obsDe(t || {}) : t && `G ${Fiche.valeur(l, t, 'g')}, D ${Fiche.valeur(l, t, 'd')}`) : Fiche.ratio(f, id) ? `${Fiche.nomRef(id)}, ${U.num(Fiche.ratio(f, id))} × son poids` : Fiche.nomRef(id); };
      U.clear(prio).append(
        h('p', { class: 'petit doux' }, 'Tout ce que tu juges « À travailler » s\'ajoute ici, regroupé par articulation. Classe du plus urgent au moins urgent : le joueur voit la même liste.'),
        ...f.axes.map((a, i) => { const nom = a.titre || `priorité ${i + 1}`; return h('div', { class: 'an-axe' },
          (() => { const s = liste(f.axes.map((_, k) => [String(k), String(k + 1)]), String(i), (v) => mettre(i, Number(v))); s.classList.add('an-rang'); s.setAttribute('aria-label', `Rang de ${nom}`); return s; })(),
          h('div', {}, lier(a, 'titre', { placeholder: 'Vitesse, endurance, technique…', 'aria-label': `Priorité ${i + 1}, titre`, onchange: () => { delete a.auto; garder(); } }),
            Fiche.famille(a) ? h('p', { class: 'an-ref' }, h('strong', {}, Fiche.famille(a)), ` ${a.refs.map(detail(a)).filter(Boolean).join(' · ')}`) : null,
            lier(a, 'texte', { rows: 1, class: 'input auto', placeholder: 'Ce qu\'on fait, dit au joueur (facultatif)', 'aria-label': `Priorité ${i + 1}, explication` }, 'long')),
          h('div', { class: 'eb-act' }, petit('↑', () => mettre(i, i - 1), { label: `Monter ${nom}`, off: i === 0 }), petit('↓', () => mettre(i, i + 1), { label: `Descendre ${nom}`, off: i === n - 1 }),
            (a.refs || []).length > 1 ? petit('Séparer', () => { Fiche.separer(f, i); changer(); }, { label: `Séparer ${nom}, une priorité par test` }) : null,
            petit('Retirer', () => { f.axes.splice(i, 1); f.ecartes = (f.ecartes || []).concat(a.refs || []); Fiche.ranger(f); changer(); }, { label: `Retirer ${nom}` }))); }),
        ...((f.ecartes || []).length ? [h('p', { class: 'petit an-ecartes' }, 'Retiré de la liste, mais jugé à travailler : ', f.ecartes.map((id) => petit(Fiche.nomRef(id), () => { f.ecartes = f.ecartes.filter((x) => x !== id); Fiche.ranger(f); changer(); }, { label: `Remettre ${Fiche.nomRef(id)} dans les priorités` })))] : []),
        petit('Ajouter une priorité', () => { f.axes.push({ titre: '', texte: '', refs: [] }); changer(); const t = prio.querySelectorAll('.an-axe .input:not(select)'); if (t.length > 1) t[t.length - 2].focus(); }));
    }
    Fiche.ranger(f); priorites();

    const force = Fiche.MVTS.map((m) => {
      const x = f.force[m.id] || (f.force[m.id] = {}), q = h('span', { class: 'an-q' });
      const max = nombre(x, 'max', { 'aria-label': `${m.nom}, max estimé` }, () => { dire(); priorites(); });
      const dire = () => { const v = Fiche.ratio(f, m.id); q.textContent = v ? `${U.num(v)} × son poids` : ''; };
      const calcul = () => { const v = Fiche.maxEstime(m.id, x.kg, x.reps, f.poids); if (v) x.max = v; else delete x.max; max.value = v || ''; garder(); dire(); priorites(); };
      dire();
      return h('div', { class: 'an-l force' }, h('span', { class: 'an-n' }, m.nom), champ(m.id === 'traction' ? 'Lest (kg)' : 'Charge (kg)', nombre(x, 'kg', {}, calcul)), champ('Rép.', nombre(x, 'reps', {}, calcul)), champ('Max estimé (kg)', max), q, verdict(x, m.nom));
    });

    return [
      Q.questionnaire && !Q.repris ? h('section', { class: 'carte an-etat' }, h('div', {}, h('strong', {}, `${c.prenom} a rempli son questionnaire`), h('div', { class: 'petit doux' }, 'Ses réponses complètent sa fiche : profil, objectif, contraintes, ressources, blessures et charges. Tes tests et tes notes ne bougent pas.')),
        h('div', { class: 'co-actions' }, bouton('Reprendre ses réponses', () => { const n = Fiche.depuis(Q.questionnaire); ['age', 'taille', 'poids', 'sport', 'poste', 'niveau', 'objectif', 'echeance', 'contraintes', 'ressources', 'blessures', 'autres'].forEach((k) => { if (n[k] && n[k].length) f[k] = n[k]; }); Object.entries(n.force).forEach(([k, x]) => { if (!f.force[k]) f.force[k] = x; }); Q.repris = true; garder(); redessiner(); U.toast('Fiche complétée.'); }, ''))) : null,
      h('section', { class: 'carte an-etat' },
        h('div', {}, h('strong', {}, f.partagee ? `Partagée avec ${c.prenom}` : 'Brouillon'), h('div', { class: 'petit doux' }, f.partagee ? 'Tes changements sont visibles tout de suite.' : `${c.prenom} ne la voit pas encore.`), h('div', { class: 'petit doux' }, dit)),
        h('div', { class: 'co-actions' }, Fiche.bouton(c, 'Télécharger la fiche'), bouton(f.partagee ? 'Ne plus partager' : `Partager avec ${c.prenom}`, () => { f.partagee = !f.partagee; garder(); redessiner(); U.toast(f.partagee ? `${c.prenom} peut lire et télécharger sa fiche.` : 'La fiche n\'est plus visible.'); }, f.partagee ? 'ghost' : ''))),
      carte('Point de départ', h('div', { class: 'an-ids' },
        champ('Date du bilan', saisie(f.date, { type: 'date', onchange: (ev) => { if (ev.target.value) { f.date = ev.target.value; garder(); } } })), champ('Âge', lier(f, 'age', { inputmode: 'numeric' })), champ('Taille (cm)', lier(f, 'taille', { inputmode: 'numeric', onchange: taille })),
        champ('Poids (kg)', lier(f, 'poids', { inputmode: 'decimal', onchange: () => redessiner() })), champ('Sport', lier(f, 'sport')), champ('Poste ou discipline', lier(f, 'poste')), champ('Niveau', lier(f, 'niveau'))),
        champ('Son objectif, avec ses mots', lier(f, 'objectif', {}, 'long')), champ('Échéance', lier(f, 'echeance'))),
      h('div', { class: 'deux' }, lignes('contraintes', 'Contraintes', 'Ajouter une contrainte'), lignes('ressources', 'Ressources', 'Ajouter une ressource')),
      carte('Blessures', f.blessures.map((b, i) => h('div', { class: 'an-b' }, h('span', { class: 'fi-n', style: { background: Fiche.COUL[b.etat] || '#525C6E' } }, i + 1), h('div', { class: 'an-bg' },
        champ('Zone', liste([['', 'À choisir']].concat(Fiche.ZONES.map((z) => [z, z])), b.zone, (v) => { b.zone = v; garder(); })), champ('Côté', liste(['', 'Gauche', 'Droite', 'Les deux', 'Sans objet'].map((z) => [z, z || 'À choisir']), b.cote, (v) => { b.cote = v; garder(); })),
        champ('Type', liste([''].concat(TYPES).map((z) => [z, z || 'À choisir']), b.type, (v) => { b.type = v; garder(); })), champ('Quand', lier(b, 'quand', { placeholder: 'mars 2025' })),
        champ('Aujourd\'hui', liste([''].concat(Fiche.ETATS).map((z) => [z, z || 'À choisir']), b.etat, (v) => { b.etat = v; garder(); redessiner(); })),
        h('label', { class: 'case' }, h('input', { type: 'checkbox', checked: b.operee, onchange: (ev) => { b.operee = ev.target.checked; garder(); } }), h('span', {}, 'Opérée'))),
        petit('Retirer', () => { f.blessures.splice(i, 1); garder(); redessiner(); }, { label: `Retirer la blessure ${i + 1}` }))),
        petit('Ajouter une blessure', () => { f.blessures.push({ zone: '', cote: '', type: '', quand: '', operee: false, etat: '' }); garder(); redessiner(); }),
        champ('Autres antécédents, douleur en ce moment, contre-indication', lier(f, 'autres', {}, 'long'))),
      carte('Bilan articulaire', h('div', { class: 'an-intro' }, h('p', { class: 'petit doux' }, 'Le joueur voit les valeurs, tes notes et ton verdict, jamais les seuils.'), petit('Voir et régler mes seuils', () => Reperes.fenetre(() => relire.forEach((r2) => r2())))), bilan, reprendre),
      carte('Proportions du corps', h('p', { class: 'petit doux' }, 'Chaque longueur est comparée à sa taille. Un conseil en gris est une proposition : il n\'apparaît chez le joueur que si tu le reprends ou si tu l\'écris.'),
        h('div', { class: 'an-os' }, Bilan.OS.map((s) => h('div', { class: 'cf' }, h('label', { class: 'cf-l', for: `co-os-${s.id}` }, `${s.nom} (cm)`), nombre(O, s.id, { id: `co-os-${s.id}` }, proportions), h('button', { type: 'button', class: 'mes-ou', 'aria-label': `Où prendre la mesure ? ${s.nom}`, onclick: () => U.sheet(s.nom, h('div', {}, Schemas.svg(s.id, s.nom), h('p', { class: 'texte' }, Schemas.texte(s.id)))) }, 'Où prendre la mesure\u00a0?')))), h('div', { class: 'an-os' }, Bilan.VISUELS.map((s) => champ(`${s.nom}, à l'œil`, liste([['', 'À choisir']].concat(s.choix.map((x) => [x, x])), M.vus[s.id] || '', (v) => { if (v) M.vus[s.id] = v; else delete M.vus[s.id]; garder(); proportions(); })))),
        h('p', { class: 'an-ph' }, lienMesure(Bilan.PHOTOS, 'Voir ses photos')), props,
        h('div', { class: 'deux an-mu' }, champ('Points forts', lier(M, 'forts', {}, 'long')), champ('À développer', lier(M, 'faibles', {}, 'long')))),
      carte('Force estimée', h('p', { class: 'petit doux' }, 'Le max se calcule à partir de sa série de travail. Tu peux le corriger.'), force),
      carte('Priorités de travail', prio)];
  }

  /* ---------- Mesure des angles ---------- */
  const CALCULS = [['haut', 'Par rapport à la verticale'], ['bas', 'Par rapport à la verticale'], ['angle', 'Angle au point 2'], ['reste', '180° moins l\'angle au point 2'], ['droit', 'Écart à 90° de l\'angle au point 2']];
  function angle(p, calcul, W, H) {
    const P = p.map(([x, y]) => [x * W, y * H]), arrondi = (r) => Math.round((r * 180) / Math.PI);
    if (calcul === 'haut' || calcul === 'bas') { const dx = P[1][0] - P[0][0], dy = P[1][1] - P[0][1], l = Math.hypot(dx, dy); return l ? arrondi(Math.acos(Math.max(-1, Math.min(1, (calcul === 'bas' ? dy : -dy) / l)))) : null; }
    const a = [P[0][0] - P[1][0], P[0][1] - P[1][1]], b = [P[2][0] - P[1][0], P[2][1] - P[1][1]], n = Math.hypot(...a) * Math.hypot(...b);
    if (!n) return null;
    const v = arrondi(Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1]) / n)))); return calcul === 'reste' ? 180 - v : calcul === 'droit' ? Math.abs(90 - v) : v;
  }

  /* Rotations contrôlées : la grille se coche en regardant la vidéo. Bon, ou manque à gauche, à droite, des deux côtés. */
  function grille(c, f, k) {
    const x = f.cars[k.id] || (f.cars[k.id] = {}), zone = h('div', { class: 'cr' });
    x.m = x.m || {}; x.comp = x.comp || [];
    const garder = () => { Fiche.ranger(f); Store.setFiche(c.id, f); dessiner(); };
    const poser = (nom, v) => { const a = x.m[nom] || '', G = a.includes('G'), D = a.includes('D'); let r;
      if (v === 'B' || v === 'M') r = a === v ? '' : v; else r = (v === 'G' ? !G : G) ? ((v === 'D' ? !D : D) ? 'GD' : 'G') : ((v === 'D' ? !D : D) ? 'D' : '');
      if (r) x.m[nom] = r; else delete x.m[nom]; garder(); };
    const case_ = (nom, v, dit, on, cl) => h('button', { type: 'button', class: 'opt cr-b' + (cl || '') + (on ? ' on' : ''), 'aria-pressed': String(on), 'aria-label': `${nom}, ${dit.toLowerCase()}`, onclick: () => poser(nom, v) }, on ? '✓' : '');
    function dessiner() {
      const v = Bilan.carPropose(k, x), actif = document.activeElement && zone.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
      U.clear(zone).append(...[
        h('div', { class: 'cr-l tete', 'aria-hidden': 'true' }, h('span', {}, ''), h('span', {}, 'Bon'), k.mvts.some((m) => m.c) ? [h('span', {}, 'Manque gauche'), h('span', {}, 'Manque droite')] : h('span', { class: 'cr-2' }, 'Manque')),
        ...k.mvts.map((m) => { const a = x.m[m.nom] || ''; return h('div', { class: 'cr-l' }, h('span', {}, m.nom), case_(m.nom, 'B', 'Bon', a === 'B'), m.c ? [case_(m.nom, 'G', 'Manque à gauche', a.includes('G')), case_(m.nom, 'D', 'Manque à droite', a.includes('D'))] : case_(m.nom, 'M', 'Manque', a === 'M', ' cr-2')); }),
        h('button', { type: 'button', class: 'lien-btn', onclick: () => { k.mvts.forEach((m) => { x.m[m.nom] = 'B'; }); x.comp = []; x.ctrl = true; garder(); } }, 'Tout est bon'),
        h('div', { class: 'carte-titre' }, 'Compense avec'),
        h('div', { class: 'cr-c' }, k.comp.map((n) => { const on = x.comp.includes(n); return h('button', { type: 'button', class: 'opt' + (on ? ' on' : ''), 'aria-pressed': String(on), 'aria-label': `Compense avec : ${n}`, onclick: () => { x.comp = on ? x.comp.filter((q) => q !== n) : x.comp.concat(n); garder(); } }, n); })),
        h('label', { class: 'case' }, h('input', { type: 'checkbox', checked: !!x.ctrl, 'aria-label': 'Bon contrôle moteur', onchange: (ev) => { if (ev.target.checked) x.ctrl = true; else delete x.ctrl; garder(); } }), h('span', {}, 'Bon contrôle moteur')),
        (() => { const i = h('input', { class: 'input', placeholder: 'Note, lue par le joueur', 'aria-label': 'Note', value: x.note || '', oninput: () => { if (i.value) x.note = i.value; else delete x.note; Store.setFiche(c.id, f); } }); return i; })(),
        h('div', { class: 'vd', role: 'group', 'aria-label': 'Verdict' }, Fiche.VERDICTS.map((w) => h('button', { type: 'button', class: 'opt' + (x.v === w ? ' on' : '') + (!x.v && v === w ? ' propose' : ''), 'aria-pressed': String(x.v === w), onclick: () => { if (x.v === w) delete x.v; else x.v = w; garder(); } }, w)))]);
      if (actif) { const b = [...zone.querySelectorAll('[aria-label]')].find((e) => e.getAttribute('aria-label') === actif); if (b) b.focus({ preventScroll: true }); }
    }
    dessiner(); return zone;
  }

  function mesure(c, n) {
    const { bouton, petit } = Coach.outils, g = Bilan.parN(n) || Fiche.GROUPES[0];
    const f = Store.fiche(c.id) || Store.setFiche(c.id, Fiche.vide());
    ouvertes.add(`${c.id}.${g.art}`);
    const cibles = !g.points ? [] : g.lignes.flatMap((l) => (l.pa ? [['p', 'passif'], ['a', 'actif']] : [['', '']]).flatMap(([m, mn]) => [['g', 'gauche'], ['d', 'droite']].map(([k, kn]) => ({ l, k: k + m, nom: [l.court, kn, mn].filter(Boolean).join(', ') }))));
    let rep = g, medias = [], media = null, cible = cibles.find((x) => (f.tests[x.l.id] || {})[x.k] == null) || cibles[0], pts = [], vue = null, W = 0, H = 0, pris = -1, sens = 0;
    const scene = h('div', { class: 'gn-scene' }), bande = h('div', { class: 'vgns' }), panneau = h('div', { class: 'gn-panneau' }), cmd = h('div', { class: 'gn-cmd' });
    const cle = (x) => `${x.l.id}.${x.k}`;
    const NS = 'http://www.w3.org/2000/svg', el = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
    const svg = el('svg', { class: 'gn-svg' }), loupe = h('canvas', { class: 'gn-loupe', width: 220, height: 220, hidden: true });
    /* L'alternative en deux points peut changer entre l'actif et le passif (rotation d'épaule : à plat ventre puis sur le dos) */
    const alt = () => (g.altP && cible && cible.k[1] === 'p' ? g.altP : g.alt);
    const valeur = () => { const v = g.points && pts.length === rep.points.length ? angle(pts, rep.calcul, W, H) : null; return v != null && g.signe && sens ? -v : v; };

    function tracer() {
      U.clear(svg); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      if (!W) return;
      const u = W / (scene.clientWidth || W), P = pts.map(([x, y]) => [x * W, y * H]), ligne = (a, b, cl) => { svg.append(el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'gn-halo', 'stroke-width': 6 * u }), el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: cl || 'gn-trait', 'stroke-width': 2.5 * u, 'stroke-dasharray': cl ? `${7 * u} ${5 * u}` : 'none' })); };
      if (['haut', 'bas'].includes(rep.calcul) && P.length) { const l = P[1] ? Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]) : H * 0.25; ligne(P[0], [P[0][0], P[0][1] + (rep.calcul === 'bas' ? l : -l)], 'gn-vert'); }
      for (let i = 1; i < P.length; i++) ligne(P[i - 1], P[i]);
      P.forEach((p, i) => { svg.append(el('circle', { cx: p[0], cy: p[1], r: 11 * u, class: 'gn-pt', 'stroke-width': 2.5 * u }), el('circle', { cx: p[0], cy: p[1], r: 2 * u, class: 'gn-centre' })); const t = el('text', { x: p[0] + 15 * u, y: p[1] - 11 * u, class: 'gn-num', 'font-size': 15 * u, 'stroke-width': 4 * u }); t.textContent = i + 1; svg.append(t); });
    }
    /* Grossit l'image autour du point tenu, pour viser juste même au doigt */
    function grossir(p) {
      loupe.hidden = !p; if (!p) return;
      const x = loupe.getContext('2d'), t = (W / scene.clientWidth) * 44, gauche = p[0] > 0.5;
      loupe.style.left = gauche ? '10px' : 'auto'; loupe.style.right = gauche ? 'auto' : '10px';
      x.fillStyle = '#0D1B2A'; x.fillRect(0, 0, 220, 220);
      try { x.drawImage(vue, p[0] * W - t / 2, p[1] * H - t / 2, t, t, 0, 0, 220, 220); } catch (e) { return; }
      x.strokeStyle = '#1C44C7'; x.lineWidth = 2; x.beginPath(); x.moveTo(110, 82); x.lineTo(110, 138); x.moveTo(82, 110); x.lineTo(138, 110); x.stroke();
    }
    const lire = (ev) => { const r = svg.getBoundingClientRect(); return [Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height))]; };
    svg.addEventListener('pointerdown', (ev) => {
      if (!g.points || !W) return;
      ev.preventDefault(); if (vue.pause) vue.pause();
      const p = lire(ev), r = svg.getBoundingClientRect(), d = pts.map((q) => Math.hypot((q[0] - p[0]) * r.width, (q[1] - p[1]) * r.height)), i = d.indexOf(Math.min(...d));
      if (d.length && d[i] < 26) pris = i; else if (pts.length < rep.points.length) { pts.push(p); pris = pts.length - 1; } else return;
      try { svg.setPointerCapture(ev.pointerId); } catch (e) { /* sans gravité */ }
      grossir(pts[pris]); tracer(); dessiner();
    });
    svg.addEventListener('pointermove', (ev) => { if (pris < 0) return; pts[pris] = lire(ev); grossir(pts[pris]); tracer(); dessiner(); });
    ['pointerup', 'pointercancel'].forEach((t) => svg.addEventListener(t, () => { pris = -1; grossir(null); }));

    function afficher(m, t) {
      media = m; W = 0; U.clear(scene); U.clear(cmd); U.clear(svg);
      [...bande.children].forEach((b, i) => b.classList.toggle('on', medias[i] === m));
      if (!m) { vue = null; scene.append(h('div', { class: 'gn-vide' }, h('p', {}, `${c.prenom} n'a rien importé ici.`), bouton('Importer', importer))); return; }
      if (!m.fichier) {
        const dit = h('p', { role: 'status' }, m.ok ? 'Téléchargement…' : 'Cette vidéo n\'est pas encore arrivée.'); vue = null; scene.append(h('div', { class: 'gn-vide' }, dit));
        if (m.ok) Medias.charger(m, (p) => { dit.textContent = `Téléchargement ${p} %`; }).then(() => { if (media === m && scene.isConnected) { afficher(m, t); dessiner(); } }).catch((e) => { dit.textContent = e.message; });
        return;
      }
      const pret = () => { W = vue.videoWidth || vue.naturalWidth; H = vue.videoHeight || vue.naturalHeight; scene.style.setProperty('--ratio', W / H); tracer(); dessiner(); };
      const rate = () => { U.clear(scene).append(h('div', { class: 'gn-vide' }, h('p', {}, 'Ce fichier ne se lit pas dans ce navigateur.'))); };
      if (Medias.estVideo(m)) {
        const pos = h('input', { type: 'range', min: 0, max: 1, step: 0.001, value: 0, 'aria-label': 'Position dans la vidéo', oninput: () => { vue.pause(); if (vue.duration) vue.currentTime = pos.value * vue.duration; } });
        const jouer = petit('Lecture', () => { if (vue.paused) vue.play(); else vue.pause(); });
        vue = h('video', { src: Medias.url(m), playsinline: true, muted: true, preload: 'auto', onloadedmetadata: () => { vue.currentTime = t || 0.01; pret(); }, onerror: rate,
          ontimeupdate: () => { if (vue.duration) pos.value = vue.currentTime / vue.duration; }, onplay: () => { jouer.textContent = 'Pause'; }, onpause: () => { jouer.textContent = 'Lecture'; } });
        vue.muted = true;
        const image = (s) => { vue.pause(); vue.currentTime = Math.max(0, vue.currentTime + s / 30); };
        cmd.append(jouer, petit('‹ Image', () => image(-1), { label: 'Image précédente' }), pos, petit('Image ›', () => image(1), { label: 'Image suivante' }));
      } else vue = h('img', { src: Medias.url(m), alt: '', onload: pret, onerror: rate });
      scene.append(vue, svg, loupe);
    }
    const importer = () => Medias.importer(c.id, g.n, () => charger(true));
    /* Vidéo mal filmée, ou déjà analysée : elle part aussi du Drive et de l'espace du joueur */
    const supprimer = async () => {
      const m = media; if (!m) return;
      if (Store.enLigne && !m.ok && !m.etat) return U.toast('Elle est encore en cours d\'envoi chez le joueur.');
      const notes = Object.values(f.angles).some((a) => a.f === m.id) ? 'Les angles déjà notés restent dans la fiche.' : '';
      if (await Medias.demanderSuppr(m, [notes, medias.length === 1 && !f.partagee && !g.photo ? `Le test redevient « À filmer » pour ${c.prenom}.` : ''].filter(Boolean).join(' '))) charger('premier');
    };
    const choisir = (x) => {
      cible = x; const a = f.angles[cle(x)], m = a && medias.find((k) => k.id === a.f);
      pts = m ? a.pts.map((p) => p.slice()) : [];
      if (m) rep = g.alt && a.pts.length === g.alt.points.length ? alt() : g; else if (rep !== g) rep = alt();
      sens = a && a.ar ? 1 : 0;
      if (m) afficher(m, a.t); else tracer();
      dessiner();
    };
    /* Suffisant ou non, d'après les seuils de l'entraîneur ; sans points posés, on lit la valeur déjà notée */
    const avis = (v, t) => { const x = Reperes.valeur(cible.l, t, cible.k, v != null ? v : t[cible.k]); return x ? h('p', { class: 'an-lu' }, x.niveau != null ? h('strong', { class: `lu${x.niveau}` }, Reperes.ETATS[x.niveau]) : null, h('span', {}, `${x.txt[0].toUpperCase()}${x.txt.slice(1)}.${x.suite ? ` ${x.suite}.` : ''}`)) : null; };
    function dessiner() {
      const v = valeur(), t = cible && (f.tests[cible.l.id] || (f.tests[cible.l.id] = {}));
      U.clear(panneau).append(...[
        g.points ? h('div', {}, h('div', { class: 'carte-titre' }, 'Ce que tu mesures'), h('div', { class: 'gn-cibles' }, cibles.map((x) => { const d = (f.tests[x.l.id] || {})[x.k]; return h('button', { type: 'button', class: 'opt' + (x === cible ? ' on' : ''), 'aria-pressed': String(x === cible), onclick: () => choisir(x) }, h('span', {}, x.nom[0].toUpperCase() + x.nom.slice(1)), h('strong', {}, d != null ? `${U.num(d)}°` : '—')); }))) : null,
        g.points && media ? h('div', {}, h('div', { class: 'carte-titre' }, 'Tes points'),
          g.alt ? h('div', { class: 'gn-modes', role: 'group', 'aria-label': 'Nombre de points' }, [[g, '3 points'], [alt(), '2 points et la verticale']].map(([x, nom]) => h('button', { type: 'button', class: 'opt' + (rep === x ? ' on' : ''), 'aria-pressed': String(rep === x), onclick: () => { if (rep === x) return; rep = x; pts = []; tracer(); dessiner(); } }, nom))) : null,
          h('ol', { class: 'gn-pts' }, rep.points.map((p, i) => h('li', { class: i < pts.length ? 'fait' : i === pts.length ? 'ici' : null }, p))),
          h('div', { class: 'gn-val' }, v != null ? `${v}°` : '—'), h('div', { class: 'petit doux' }, CALCULS.find(([k]) => k === rep.calcul)[1]), g.signe ? h('div', { class: 'gn-modes', role: 'group', 'aria-label': 'Sens' }, g.signe.map((nom, i) => h('button', { type: 'button', class: 'opt' + (sens === i ? ' on' : ''), 'aria-pressed': String(sens === i), onclick: () => { sens = i; dessiner(); } }, nom))) : null, avis(v, t),
          ['haut', 'bas'].includes(rep.calcul) ? h('p', { class: 'note' }, 'La verticale est celle de l\'image : le téléphone doit être posé droit.') : null,
          h('div', { class: 'ligne-btn' }, bouton('Reporter dans la fiche', () => {
            if (v == null || !vue) return U.toast(`Place d'abord ${rep.points.length} points sur l'image.`);
            t[cible.k] = v; f.angles[cle(cible)] = { f: media.id, t: vue.currentTime || 0, pts: pts.map((p) => p.map((q) => Math.round(q * 1e4) / 1e4)), ...(g.signe && sens ? { ar: 1 } : {}) };
            Store.setFiche(c.id, f); U.toast(`${v}° noté : ${cible.nom}.`);
            const suite = cibles.slice(cibles.indexOf(cible) + 1).concat(cibles).find((x) => (f.tests[x.l.id] || {})[x.k] == null);
            if (suite) choisir(suite); else dessiner();
          }, '')), pts.length ? petit('Effacer les points', () => { pts = []; tracer(); dessiner(); }) : null) : null,
        g.car ? grille(c, f, g) : null,
        !g.points && g.lignes ? h('div', {}, h('div', { class: 'carte-titre' }, 'Ce que tu observes'), g.lignes.map((l) => { const o = f.tests[l.id] || (f.tests[l.id] = {}), a = h('textarea', { class: 'input', rows: 2, oninput: () => { o.txt = a.value; Store.setFiche(c.id, f); } }, o.txt || ''); return h('label', { class: 'cf' }, h('span', { class: 'cf-l' }, l.court), a); })) : null,
        g.photo ? h('p', { class: 'texte' }, 'Clavicules, cage thoracique et abdomen se choisissent dans l\'analyse, sous « Proportions du corps ».') : null].filter(Boolean));
    }
    async function charger(dernier) {
      try { medias = await Medias.liste(c.id, g.n); } catch (e) { medias = []; }
      U.clear(bande).append(...medias.map((m) => Medias.vignette(m, () => { pts = []; afficher(m); dessiner(); })), ...(medias.length ? [petit('Importer', importer), petit('Supprimer', supprimer, { label: 'Supprimer le fichier affiché' })] : []));
      if (dernier) { pts = []; afficher(dernier === 'premier' ? medias[0] || null : medias[medias.length - 1]); dessiner(); } else if (cible && f.angles[cle(cible)]) choisir(cible); else { afficher(medias[0] || null); dessiner(); }
    }
    dessiner(); charger();
    /* Suivant et précédent : dans l'ordre des articulations, comme dans l'analyse */
    const suite = Bilan.ARTS.flatMap(([art]) => Fiche.GROUPES.concat(Bilan.CARS).filter((x) => x.art === art)), i = suite.indexOf(g), voisin = (x, nom) => (x ? h('a', { class: 'btn ghost', href: `#/coach/c/${c.id}/mesure/${x.n}` }, nom) : null);
    return { titre: g.car ? `Rotations contrôlées, ${g.nom.toLowerCase()}` : g.nom, actions: i < 0 ? [] : [voisin(suite[i - 1], 'Test précédent'), voisin(suite[i + 1], 'Test suivant')],
      contenu: h('div', { class: 'gn' }, h('div', { class: 'gn-g' }, bande, h('div', { class: 'gn-cadre' }, scene), cmd), h('section', { class: 'carte' }, panneau)) };
  }

  window.Analyse = { onglet, mesure, angle };
})();
