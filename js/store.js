/* Données de l'appli.
   Mode démo (pas d'adresse de serveur dans js/config.js) : données fictives, tout est gardé dans ce navigateur.
   En ligne : le serveur garde tout, document par document (« seance:c01:s4a », « log:c01:s4a »…). À chaque enregistrement, on compare
   avec la dernière version connue et seuls les documents changés partent. Le téléphone du client garde une copie de son espace,
   pour s'entraîner sans réseau ; l'ordinateur de l'entraîneur ne garde rien, à part ce qui attend d'être envoyé. */
(function () {
  const CLE = 'cmj-appli-demo-v1';
  /* À augmenter, ici et dans demo.js, quand la forme des données change : la démo repart de zéro */
  const VERSION = 10;
  let D = null;
  /* En ligne : qui utilise l'appli, ce que le serveur connaît déjà, la file d'envoi, la liste des photos et vidéos par client */
  let role = null, moi = null, ref = {}, fixe = '', attente = null, file = null, MED = {};
  const SESSION = 'cmj-session', COPIE = 'cmj-mon-espace';

  const Store = {
    CLE, VERSION,
    /* État de forme avant chaque séance : mêmes cinq questions que l'appli F-18, de 1 (mauvais) à 5 (bon), donc sur 25 */
    FORME: [
      { k: 'fatigue', q: 'Fatigue', l: ['Très forte', 'Forte', 'Normale', 'En forme', 'Très en forme'] },
      { k: 'sommeil', q: 'Sommeil', l: ['Très mauvais', 'Agité', 'Correct', 'Bon', 'Très reposant'] },
      { k: 'courbatures', q: 'Courbatures', l: ['Très douloureuses', 'Douloureuses', 'Normales', 'Légères', 'Aucune'] },
      { k: 'stress', q: 'Stress', l: ['Très élevé', 'Élevé', 'Normal', 'Faible', 'Très faible'] },
      { k: 'humeur', q: 'Humeur', l: ['Très mauvaise', 'Irritable', 'Normale', 'Bonne', 'Excellente'] },
    ],
    scoreForme: (f) => (f ? Store.FORME.reduce((t, it) => t + (+f[it.k] || 0), 0) : null),

    /* Mesures de la semaine. min et max servent seulement à repérer une faute de frappe.
       client.mesures (liste d'identifiants) permet d'en demander moins à un client ; sans elle, toutes sont proposées. */
    MESURES: [
      { id: 'poids', nom: 'Poids', unite: 'kg', aide: 'Le matin, avant de manger', min: 30, max: 250 },
      { id: 'taille', nom: 'Tour de taille', unite: 'cm', min: 40, max: 200 },
      /* Poitrine si on se mesure seul, épaules si quelqu'un peut tenir le mètre (Matthieu, 2026-12-22) */
      { id: 'poitrine', nom: 'Tour de poitrine', unite: 'cm', aide: 'Se prend sans aide', min: 50, max: 200 },
      { id: 'epaules', nom: 'Tour d\'épaules', unite: 'cm', aide: 'Avec l\'aide de quelqu\'un', min: 60, max: 220 },
      { id: 'bras', nom: 'Tour de bras', unite: 'cm', min: 15, max: 80 },
      { id: 'cuisse', nom: 'Tour de cuisse', unite: 'cm', min: 25, max: 120 },
    ],
    mesuresDe: (c) => (c.mesures ? Store.MESURES.filter((m) => c.mesures.includes(m.id)) : Store.MESURES),
    mesure: (cid, lundi) => ((D.mesures[cid] || {})[lundi]) || {},
    setMesure(cid, lundi, val) { D.mesures[cid] = D.mesures[cid] || {}; D.mesures[cid][lundi] = val; Store.save(); },
    /* Toutes les valeurs d'une mesure, de la plus ancienne à la plus récente (une par semaine, datée du lundi) */
    serieMesure: (cid, id) => Object.entries(D.mesures[cid] || {}).filter(([, v]) => v[id] != null).map(([date, v]) => ({ date, v: v[id] })).sort((a, b) => (a.date < b.date ? -1 : 1)),

    /* État de forme et RPE, séance par séance, de la plus ancienne à la plus récente */
    ressentis(cid) {
      return Store.programme(cid).map((s) => ({ s, L: Store.log(cid, s.id) }))
        .filter(({ L }) => L && (L.forme || L.rpe != null))
        .map(({ s, L }) => ({ seance: s, date: L.date || (L.forme && L.forme.date) || s.date, forme: L.forme || null, score: Store.scoreForme(L.forme), rpe: L.rpe != null ? L.rpe : null, commentaire: L.commentaire || '' }))
        .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    },

    /* Profil : une seule source, le relevé, que le joueur et l'entraîneur peuvent corriger. La fiche en garde une copie. */
    PROFIL: [
      { k: 'age', nom: 'Âge', unite: 'ans', min: 8, max: 99 }, { k: 'taille', nom: 'Taille', unite: 'cm', min: 100, max: 230 }, { k: 'poids', nom: 'Poids', unite: 'kg', min: 30, max: 250 },
      { k: 'sport', nom: 'Sport', ex: 'Rugby, trail, football…' }, { k: 'poste', nom: 'Poste ou discipline', ex: 'Pilier droit, trail de 50 km…' }, { k: 'niveau', nom: 'Niveau', ex: 'Division, catégorie ou loisir' }],
    profil: (cid) => { const R = Store.releve(cid); return R.profil || (R.profil = {}); },
    setProfil(cid, k, v) { Store.profil(cid)[k] = v; if (D.fiches[cid]) D.fiches[cid][k] = v; Store.save(); },
    accorder(c) {
      const f = D.fiches[c.id], P = Store.profil(c.id);
      Store.PROFIL.forEach(({ k }) => { if (P[k]) { if (f && f[k] !== P[k]) f[k] = P[k]; } else if (f && f[k]) P[k] = f[k]; });
    },
    /* Versement pas réglé à sa date limite (la date prévue, sauf si l'entraîneur l'a repoussée) : les séances pas encore faites se ferment */
    limite: (p) => p.limite || p.date,
    impayes(c) { const auj = U.today(); return c.paiements.filter((p) => !p.paye && !p.sansBlocage && Store.limite(p) < auj).sort((a, b) => (a.date < b.date ? -1 : 1)); },
    /* Réponses au questionnaire : celui de la demande, ou celui rempli dans son espace */
    reponses(cid) { const d = D.demandes.find((x) => x.client === cid); return d ? d.reponses : Store.releve(cid).questionnaire || null; },
    setQuestionnaire(cid, r) { const R = Store.releve(cid); R.questionnaire = r; delete R.repris; Store.PROFIL.forEach(({ k }) => { if (r[k]) Store.profil(cid)[k] = String(r[k]); }); Store.save(); },

    load() {
      if (Api.actif) return;
      try { D = JSON.parse(localStorage.getItem(CLE)); } catch (e) { D = null; }
      /* Passage de la v0.5 à la v0.6 : on garde les essais, on range seulement les priorités */
      if (D && D.version === 7) {
        const L = DEMO.build(U.today()).fiches.c01.axes, f = D.fiches.c01;
        if (f) f.axes.forEach((a) => { const m = L.find((x) => x.titre === a.titre); if (m) a.refs = m.refs; });
        D.version = 8;
      }
      /* Passage à la v0.7 : bilans complets. Les rotations d'épaule notées en actif seul deviennent passif + actif ; les exemples de Léo se complètent sans toucher à ce qui est déjà noté. */
      if (D && D.version === 8) {
        const N = DEMO.build(U.today()), R = D.reperes || {};
        Object.values(D.fiches).forEach((f) => {
          f.cars = f.cars || {}; f.morpho = f.morpho || {}; f.angles = f.angles || {};
          ['epaule_ri', 'epaule_re'].forEach((id) => { const t = f.tests[id]; if (t) ['g', 'd'].forEach((k) => { if (t[k] != null) { t[k + 'a'] = t[k]; delete t[k]; } if (f.angles[`${id}.${k}`]) { f.angles[`${id}.${k}a`] = f.angles[`${id}.${k}`]; delete f.angles[`${id}.${k}`]; } }); });
        });
        ['epaule_ri', 'epaule_re'].forEach((id) => { if (R[id] && R[id].min != null) { R[id].minA = R[id].min; delete R[id].min; } });
        const f = D.fiches.c01, m = N.fiches.c01;
        if (f) { Object.entries(m.tests).forEach(([id, t]) => { if (!Fiche.rempli(f.tests[id])) f.tests[id] = t; else if (id.startsWith('epaule_r')) f.tests[id] = { ...t, ...f.tests[id] }; }); f.cars = { ...m.cars, ...f.cars }; f.morpho = { ...m.morpho, ...f.morpho }; Store.releve('c01').os = Store.releve('c01').os || N.releves.c01.os; }
        Object.values(D.fiches).forEach(Fiche.ranger);
        /* « Vacances » était noté client par client : ce sont celles de l'entraîneur, elles passent dans son calendrier */
        const vac = new Set();
        D.clients.forEach((k) => (k.prolongations || []).filter((p) => p.motif === 'Vacances').forEach((p) => { for (let i = 0; i < p.semaines; i++) vac.add(U.addDays(U.weekStart(p.debut), 7 * i)); Store.retirerProlongation(k, p); }));
        vac.forEach((l) => Store.setIndispo(l, true));
        /* Durées des séances d'exemple */
        Object.entries(N.logs).forEach(([cid, l]) => Object.entries(l).forEach(([sid, x]) => { const y = Store.log(cid, sid); if (y && y.fini && y.duree == null) y.duree = x.duree; }));
        if (f) f.contraintes = f.contraintes.filter((x) => !(x[0] === 'Absences' && x[1] === 'Une semaine de vacances'));
        D.version = 9;
      }
      /* Passage à la v0.9 : profil rempli par le joueur, accord à la première ouverture, douleur sur la silhouette */
      if (D && D.version === 9) {
        D.clients.forEach(Store.accorder);
        const l = Store.client('c01'), x = Store.log('c01', 's3b');
        if (l) { l.questionnaire = true; Store.releve('c01').accord = { date: l.debut, majeur: true }; }
        if (x && x.forme && x.forme.douleur === 'Épaule droite, 2 sur 10.') { x.forme.douleur = 'Épaule côté droit'; x.forme.zones = [{ v: 'face', zone: 'Épaule', cote: 'droit' }]; }
        D.version = 10; Store.save();
      }
      if (!D || D.version !== VERSION) D = DEMO.build(U.today());
      /* Maquette déjà ouverte : le joueur d'exemple devient un pilier de 105 kg, avec des charges à sa mesure */
      const ex = (D.fiches || {}).c01;
      if (!Api.actif && ex && ex.poids === '85' && ex.poste === 'Centre') {
        const N = DEMO.build(U.today()), n = N.fiches.c01;
        ['taille', 'poids', 'poste', 'objectif', 'force'].forEach((k) => { ex[k] = n[k]; });
        ['s1', 's2', 's3'].forEach((w) => ['a', 'b'].forEach((l) => { const x = Store.log('c01', w + l), y = N.logs.c01[w + l]; if (x && y) Object.entries(x.exos).forEach(([k, e]) => { const z = y.exos[k]; if (z) e.sets.forEach((t, i) => { if (t.charge != null && z.sets[i]) t.charge = z.sets[i].charge; }); }); }));
        Object.values(N.mesures.c01).forEach((m, i) => { const c = Object.keys(D.mesures.c01 || {}).sort()[i]; if (c) Object.assign(D.mesures.c01[c], m); });
      }
      D.clients.forEach((c) => { Store.reprendre(c); Store.accorder(c); }); Store.save();
      return D;
    },
    save() {
      if (!Api.actif) { localStorage.setItem(CLE, JSON.stringify(D)); return; }
      if (!role) return;
      clearTimeout(attente); attente = setTimeout(Store.pousser, 300);
    },

    /* ---------- En ligne ---------- */
    role: () => role,
    enAttente: () => (file ? file.enAttente() : 0),
    enLigne: Api.actif,
    sessionCoach: () => (Api.actif ? localStorage.getItem(SESSION) : null),
    estPret: (r, token) => role === r && (r === 'coach' || (moi && moi.token === token)),
    /* Tout ce que l'utilisateur a le droit d'écrire, à plat */
    aplatir() {
      const o = {}, deux = (nom, x, seul) => Object.entries(x || {}).forEach(([cid, l]) => { if (!seul || cid === seul) Object.entries(l).forEach(([k, v]) => { o[`${nom}:${cid}:${k}`] = v; }); });
      const un = (nom, x, seul) => Object.entries(x || {}).forEach(([cid, v]) => { if ((!seul || cid === seul) && (Object.keys(v).length || ref[`${nom}:${cid}`])) o[`${nom}:${cid}`] = v; });
      const s = role === 'client' ? moi.id : null;
      deux('log', D.logs, s); deux('mesure', D.mesures, s); un('releve', D.releves, s);
      if (s) return o;
      D.clients.forEach((c) => { o[`client:${c.id}`] = c; });
      Object.entries(D.programmes).forEach(([cid, l]) => l.forEach((x) => { o[`seance:${cid}:${x.id}`] = x; }));
      un('fiche', D.fiches); D.exos.forEach((e) => { o[`exo:${e.id}`] = e; }); D.demandes.forEach((d) => { o[`demande:${d.id}`] = d; });
      if (Object.keys(D.reperes || {}).length || ref.reperes) o.reperes = D.reperes || {};
      if ((D.indispos || []).length || ref.indispos) o.indispos = { l: D.indispos || [] };
      return o;
    },
    assembler(docs) {
      const N = { version: VERSION, indispos: [], exos: [], clients: [], programmes: {}, logs: {}, mesures: {}, demandes: [], fiches: {}, releves: {}, reperes: {} };
      const dans = (x, cid, k, v) => { (x[cid] = x[cid] || {})[k] = v; };
      Object.entries(docs).forEach(([cle, v]) => {
        const [t, a, b] = cle.split(':');
        if (t === 'client') { N.clients.push(v); N.programmes[v.id] = N.programmes[v.id] || []; } else if (t === 'seance') (N.programmes[a] = N.programmes[a] || []).push(v);
        else if (t === 'log') dans(N.logs, a, b, v); else if (t === 'mesure') dans(N.mesures, a, b, v);
        else if (t === 'fiche') N.fiches[a] = v; else if (t === 'releve') N.releves[a] = v; else if (t === 'exo') N.exos.push(v);
        else if (t === 'demande') N.demandes.push(v); else if (t === 'reperes') N.reperes = v; else if (t === 'indispos') N.indispos = v.l || [];
      });
      N.clients.sort((x, y) => (x.code < y.code ? -1 : 1));
      return N;
    },
    /* Envoie ce qui a changé depuis la dernière fois. Les suppressions partent après, résultats d'abord. */
    pousser() {
      clearTimeout(attente); attente = null;
      if (!role) return;
      const a = Store.aplatir(), neuf = {}, ops = [];
      Object.keys(a).forEach((k) => { const t = neuf[k] = JSON.stringify(a[k]); if (ref[k] !== t) ops.push({ cle: k, avant: ref[k] ? JSON.parse(ref[k]) : null, apres: JSON.parse(t) }); });
      const partis = Object.keys(ref).filter((k) => k.startsWith('client:') && !(k in neuf)).map((k) => k.slice(7));   /* client supprimé : le serveur efface tout le reste avec lui */
      if (role === 'coach') Object.keys(ref).filter((k) => !(k in neuf) && !(partis.includes(k.split(':')[1]) && !k.startsWith('client:'))).sort((x, y) => (y.startsWith('log:') - x.startsWith('log:'))).forEach((k) => ops.push({ cle: k, avant: JSON.parse(ref[k]), apres: null }));
      ref = neuf;
      if (role === 'client') Store.copier();
      if (ops.length) file.ajouter(ops);
    },
    copier() { if (localStorage.getItem(SESSION)) return; /* l'entraîneur regarde l'espace d'un client : rien à garder */ try { localStorage.setItem(COPIE, JSON.stringify({ token: moi.token, version: VERSION, D, MED })); } catch (e) { /* plus de place : la file d'envoi suffit */ } },
    noterRef() { ref = {}; const a = Store.aplatir(); Object.keys(a).forEach((k) => { ref[k] = JSON.stringify(a[k]); }); },
    poserDonnees(r) {
      D = Store.assembler(r.docs); MED = role === 'coach' ? r.medias : { [moi ? moi.id : D.clients[0].id]: r.medias };
      if (role === 'client') { moi = D.clients[0]; Store.noterRef(); fixe = JSON.stringify(Object.entries(r.docs).filter(([k]) => !/^(log|mesure|releve):/.test(k))); Store.copier(); return; }
      Store.noterRef();
      if (!D.exos.length) D.exos = DEMO.build(U.today()).exos;   /* première ouverture : bibliothèque de départ */
      D.clients.forEach((c) => { Store.reprendre(c); Store.accorder(c); });
      Store.pousser();
    },
    fermer() { if (role) Store.pousser(); if (file) file.arreter(); role = null; moi = null; file = null; ref = {}; D = null; MED = {}; },

    async connecter(code) { const r = await Api.appel('coach.connexion', { code }); localStorage.setItem(SESSION, r.session); return r; },
    async changerCode(ancien, nouveau) { const r = await Api.appel('coach.code', { session: localStorage.getItem(SESSION), ancien, nouveau }); localStorage.setItem(SESSION, r.session); },
    async deconnecter() {
      if (role === 'coach') { Store.pousser(); await file.vider(); if (file.enAttente()) throw new Error('Des enregistrements attendent encore le réseau.'); }
      const s = localStorage.getItem(SESSION); localStorage.removeItem(SESSION); Store.fermer(); await Medias.vider(); Api.appel('coach.deconnexion', { session: s }).catch(() => {});
    },
    oublierSession() { localStorage.removeItem(SESSION); if (role === 'coach') { file.arreter(); role = null; file = null; D = null; ref = {}; } },
    async ouvrirCoach() {
      if (role) Store.fermer();
      const auth = () => ({ session: localStorage.getItem(SESSION) }), f = Api.file('cmj-file-coach', 'coach.ecrire', auth);
      try { await f.vider(); const r = await Api.appel('coach.charger', auth()); if (f.enAttente()) throw new Error('Des enregistrements attendent encore. Réessaie dans un instant.'); role = 'coach'; file = f; Store.poserDonnees(r); Medias.envoyer(); return r; }
      catch (e) { f.arreter(); role = null; throw e; }
    },
    /* true : l'espace s'affiche tout de suite depuis la copie du téléphone, puis se met à jour */
    async ouvrirClient(token) {
      if (role) Store.fermer();
      let k = null; try { k = JSON.parse(localStorage.getItem(COPIE)); } catch (e) { k = null; }
      const f = Api.file('cmj-file-' + token, 'client.ecrire', () => ({ token }));
      if (k && k.token === token && k.version === VERSION) { role = 'client'; file = f; D = k.D; MED = k.MED || {}; moi = D.clients[0]; Store.noterRef(); f.vider(); return true; }
      try { await f.vider(); const r = await Api.appel('client.charger', { token }); role = 'client'; file = f; Store.poserDonnees(r); }
      catch (e) { f.arreter(); role = null; throw e; }
      return false;
    },
    oublierClient(token) { localStorage.removeItem(COPIE); localStorage.removeItem('cmj-file-' + token); if (role === 'client') { file.arreter(); role = null; file = null; D = null; moi = null; ref = {}; } },
    /* Va chercher les nouveautés. libre() dit si l'écran peut se redessiner sans gêner une saisie. Rend vrai si quelque chose a changé. */
    async tirer(libre) {
      if (!role || Store.tirage) return false;
      Store.tirage = true;
      try {
        const qui = role, tok = moi && moi.token;
        Store.pousser(); await file.vider(); if (file.enAttente()) return false;
        const r = await Api.appel(qui === 'coach' ? 'coach.charger' : 'client.charger', qui === 'coach' ? { session: localStorage.getItem(SESSION) } : { token: tok });
        if (role !== qui || (moi && moi.token !== tok) || attente || file.enAttente() || !libre()) return false;
        if (Store.connu(r)) return false;   /* rien de neuf : on ne remplace pas les objets que l'écran utilise */
        Store.poserDonnees(r);
        return true;
      } finally { Store.tirage = false; }
    },
    /* Le serveur a-t-il envoyé la même chose que ce qu'on a déjà ? */
    connu(r) {
      const tri = (l) => JSON.stringify((l || []).slice().sort((x, y) => (x.id < y.id ? -1 : 1)).map((m) => [m.id, m.n, !!m.ok]));
      const med = role === 'coach' ? r.medias : { [moi.id]: r.medias };
      if (Object.keys(med).some((k) => tri(med[k]) !== tri(MED[k]))) return false;
      const libres = Object.keys(r.docs).filter((k) => role === 'coach' || /^(log|mesure|releve):/.test(k));
      if (libres.length !== Object.keys(ref).length || libres.some((k) => ref[k] !== JSON.stringify(r.docs[k]))) return false;
      return role === 'coach' || JSON.stringify(Object.entries(r.docs).filter(([k]) => !libres.includes(k))) === fixe;
    },
    medias: (cid) => MED[cid] || (MED[cid] = []),
    accesMedia: (cid) => (role === 'coach' ? { session: localStorage.getItem(SESSION), cid } : role === 'client' && moi.id === cid ? { token: moi.token } : null),
    noterMedia(cid, m, parti) { MED[cid] = Store.medias(cid).filter((x) => x.id !== m.id).concat(parti ? [] : [m]); if (role === 'client') Store.copier(); },
    reset() { localStorage.removeItem(CLE); localStorage.removeItem('cmj-demande-brouillon'); Medias.vider(); D = DEMO.build(U.today()); D.clients.forEach((c) => { Store.reprendre(c); Store.accorder(c); }); Store.save(); },
    data: () => D,

    exo: (id) => D.exos.find((e) => e.id === id) || { id, nom: id, mesure: 'kg' },
    /* Ce que le client note pour cet exercice : 'kg', 'temps', 'm', 'km' ou rien (null).
       L'exercice de la bibliothèque donne la valeur par défaut, la prescription peut la changer. */
    mesureExo: (p) => (p.mesure !== undefined ? p.mesure : Store.exo(p.exo).mesure || null),
    /* Deux séances se comparent si c'est le même exercice, noté pareil et, en course, sur la même distance ou la même durée */
    cleCarnet(p) {
      const m = Store.mesureExo(p);
      return [p.exo, m || '', m && Store.exo(p.exo).course ? p.reps : ''].join('|');
    },
    clientParToken: (t) => D.clients.find((c) => c.token === t) || null,
    /* Ce que voit le client : les brouillons n'y sont pas. programmeComplet est pour le coach. */
    programme: (cid) => Store.programmeComplet(cid).filter((s) => !s.brouillon),
    programmeComplet: (cid) => (D.programmes[cid] || []).slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1)),
    seance: (cid, sid) => (D.programmes[cid] || []).find((s) => s.id === sid) || null,
    log: (cid, sid) => ((D.logs[cid] || {})[sid]) || null,
    setLog(cid, sid, log) { D.logs[cid] = D.logs[cid] || {}; D.logs[cid][sid] = log; Store.save(); },

    /* Toutes les fois où le client a fait cet exercice, de la plus récente à la plus ancienne */
    historique(cid, presc, saufSeance) {
      const out = [], cle = Store.cleCarnet(presc);
      Store.programme(cid).forEach((s) => {
        if (s.id === saufSeance) return;
        const L = Store.log(cid, s.id);
        if (!L) return;
        s.blocs.forEach((b) => b.exos.forEach((p, i) => {
          if (Store.cleCarnet(p) !== cle) return;
          const e = L.exos && L.exos[`${b.lettre}${i + 1}`];
          const sets = e ? e.sets.filter((x) => x.fait) : [];
          if (sets.length) out.push({ date: L.date || s.date, seance: s, prescription: p, sets, note: e.note || '' });
        }));
      });
      return out.sort((a, b) => (a.date < b.date ? 1 : -1));
    },

    /* Suivi : 12 semaines comptées, plus celles qui ne comptent pas. Deux raisons de ne pas compter, jamais dites au client :
       - l'entraîneur est indisponible (D.indispos, liste de lundis, pour tous ses clients) : la semaine d'avant est reprise à l'identique ;
       - une pause propre à un client (c.prolongations : blessure, maladie) : pas de séance. */
    indispos: () => D.indispos || (D.indispos = []),
    finSuivi: (c) => { const l = Store.semaines(c); return U.addDays(l[l.length - 1], 6); },
    enPause(c, iso) {
      const p = (c.prolongations || []).find((x) => iso >= x.debut && iso < U.addDays(x.debut, x.semaines * 7));
      if (p) return p;
      const lundi = U.weekStart(iso);
      return Store.indispos().includes(lundi) ? { debut: lundi, semaines: 1, motif: 'Indisponible', reprise: true } : null;
    },
    /* Semaine d'accompagnement en cours : une semaine qui ne compte pas garde le numéro de la précédente */
    semaineEnCours(c, iso) {
      if (iso < c.debut) return 0;
      let w = 0;
      for (let d = c.debut; d <= iso; d = U.addDays(d, 7)) if (!Store.enPause(c, d)) w++;
      return Math.min(w, c.semaines);
    },

    /* Fiche récapitulative (analyse) et relevé des tests rempli par le joueur : étirement ou pincement, par test et par côté ; os : ses longueurs en cm, notées par lui ou par l'entraîneur */
    fiche: (cid) => D.fiches[cid] || null,
    /* Seuils modifiés par l'entraîneur ; ceux de départ sont dans js/reperes.js */
    reperes: () => D.reperes || (D.reperes = {}),
    setFiche(cid, f) { D.fiches[cid] = f; const P = Store.profil(cid); Store.PROFIL.forEach(({ k }) => { P[k] = f[k] || ''; }); Store.save(); return f; },
    releve: (cid) => D.releves[cid] || (D.releves[cid] = {}),

    /* ---------- Côté coach ---------- */
    clients: () => D.clients,
    client: (id) => D.clients.find((c) => c.id === id) || null,
    exos: () => D.exos.slice().sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
    sauverExo(e) { const i = D.exos.findIndex((x) => x.id === e.id); if (i < 0) D.exos.push(e); else D.exos[i] = e; Store.save(); return e; },
    usageExo: (id) => Object.values(D.programmes).flat().filter((s) => s.blocs.some((b) => b.exos.some((p) => p.exo === id))).length,
    supprimerExo(id) { D.exos = D.exos.filter((e) => e.id !== id); Store.save(); },

    /* Dès qu'une série est saisie, la séance ne se modifie plus : les résultats sont rangés par place (B1, B2…) */
    commencee(cid, sid) {
      const L = Store.log(cid, sid);
      return !!L && (L.fini || Object.values(L.exos || {}).some((x) => x.note || x.sets.some((s) => s.fait || ['charge', 'temps', 'km', 'm', 'reps', 'rer'].some((k) => s[k] != null))));
    },
    seanceNo: (c, iso) => Store.semaineEnCours(c, iso),
    sauverSeance(cid, s) {
      const l = D.programmes[cid] = D.programmes[cid] || [], i = l.findIndex((x) => x.id === s.id);
      s.semaine = Store.seanceNo(Store.client(cid), s.date);
      s.blocs.forEach((b, k) => { b.lettre = String.fromCharCode(65 + k); });
      if (i < 0) l.push(s); else l[i] = s;
      Store.reprendre(Store.client(cid)); Store.save(); return s;
    },
    supprimerSeance(cid, sid) { D.programmes[cid] = (D.programmes[cid] || []).filter((s) => s.id !== sid); if (D.logs[cid]) delete D.logs[cid][sid]; Store.reprendre(Store.client(cid)); Store.save(); },
    /* Copie en brouillon, sans les résultats */
    /* Le chrono à tenir en course ; une ancienne valeur posée sur un autre exercice garde le nom « Cible » */
    cibleTxt: (p) => (p.cible ? `${(Store.exo(p.exo) || {}).course ? 'Chrono cible' : 'Cible'} ${p.cible}` : null),
    copierSeance(cid, sid, cible, date) {
      const s = JSON.parse(JSON.stringify(Store.seance(cid, sid))); delete s.repris;
      return Store.sauverSeance(cible, { ...s, id: 's' + U.uid(), date, brouillon: true });
    },
    seancesSemaine: (cid, lundi) => Store.programmeComplet(cid).filter((s) => s.date >= lundi && s.date < U.addDays(lundi, 7)),
    copierSemaine(cid, lundi, cible, lundiCible, remplacer) {
      const source = Store.seancesSemaine(cid, lundi);
      if (remplacer) Store.seancesSemaine(cible, lundiCible).filter((s) => !Store.commencee(cible, s.id)).forEach((s) => Store.supprimerSeance(cible, s.id));
      return source.map((s) => Store.copierSeance(cid, s.id, cible, U.addDays(lundiCible, U.diffDays(lundi, s.date))));
    },
    publier(cid, seances, visible) { seances.forEach((s) => { if (visible) delete s.brouillon; else s.brouillon = true; }); Store.reprendre(Store.client(cid)); Store.save(); },
    /* Les lundis du suivi, semaines non comptées comprises : on avance jusqu'à avoir compté toutes les semaines vendues */
    semaines(c) { const l = []; for (let d = c.debut, n = 0; n < c.semaines && l.length < 300; d = U.addDays(d, 7)) { l.push(d); if (!Store.enPause(c, d)) n++; } return l; },

    renumeroter(c) { (D.programmes[c.id] || []).forEach((s) => { s.semaine = Store.seanceNo(c, s.date); }); },
    aDecaler: (c, debut) => Store.programmeComplet(c.id).filter((s) => s.date >= debut && !s.repris && !Store.commencee(c.id, s.id)),
    /* Change les semaines qui comptent (changer), puis remet chaque séance pas commencée sur la même semaine comptée et le même jour */
    replacer(clients, changer) {
      const rang = (c, lundi) => { let w = 0; for (let d = c.debut; d <= lundi; d = U.addDays(d, 7)) if (!Store.enPause(c, d)) w++; return w; };
      const avant = clients.map((c) => Store.aDecaler(c, c.debut).filter((s) => !Store.enPause(c, s.date)).map((s) => { const l = U.weekStart(s.date); return { s, w: rang(c, l), j: U.diffDays(l, s.date) }; }));
      changer();
      clients.forEach((c, i) => {
        const lundis = []; for (let d = c.debut, k = 0; k < 400; k++, d = U.addDays(d, 7)) if (!Store.enPause(c, d)) lundis.push(d);
        avant[i].forEach(({ s, w, j }) => { s.date = U.addDays(lundis[w - 1], j); });
        Store.reprendre(c); Store.renumeroter(c);
      });
      Store.save();
    },
    /* Semaine d'indisponibilité : copie automatique de la semaine d'avant, tenue à jour jusqu'à ce que le client la commence. Rien ne bouge dans les semaines passées. */
    reprendre(c) {
      if (!c || !D.programmes[c.id]) return;
      const cette = U.weekStart(U.today()), dans = (s, l) => s.date >= l && s.date < U.addDays(l, 7), suivi = Store.semaines(c);
      /* Copies d'une semaine redevenue disponible, ou sortie du suivi */
      const perdue = (s) => { const l = U.weekStart(s.date); return s.repris && l >= cette && !Store.commencee(c.id, s.id) && !((Store.enPause(c, l) || {}).reprise && suivi.includes(l)); };
      const jeter = (f) => { D.programmes[c.id] = D.programmes[c.id].filter((s) => { if (!f(s)) return true; if (D.logs[c.id]) delete D.logs[c.id][s.id]; return false; }); };
      jeter(perdue);
      suivi.filter((l) => l >= cette && (Store.enPause(c, l) || {}).reprise).forEach((l) => {
        const P = D.programmes[c.id], prises = P.filter((s) => dans(s, l) && !s.repris && Store.commencee(c.id, s.id)).map((s) => s.date);
        const voulues = P.filter((s) => dans(s, U.addDays(l, -7))).map((s) => ({ ...JSON.parse(JSON.stringify(s)), id: `r${l}_${s.repris || s.id}`, repris: s.repris || s.id, date: U.addDays(s.date, 7) })).filter((s) => !prises.includes(s.date));
        jeter((s) => s.repris && dans(s, l) && !voulues.some((v) => v.id === s.id) && !Store.commencee(c.id, s.id));
        voulues.forEach((v) => { const i = D.programmes[c.id].findIndex((s) => s.id === v.id); if (i < 0) D.programmes[c.id].push(v); else if (!Store.commencee(c.id, v.id)) D.programmes[c.id][i] = v; });
      });
      D.programmes[c.id].filter((s) => s.repris).forEach((s) => { s.semaine = Store.seanceNo(c, s.date); });
    },
    /* Rend l'indisponibilité ou l'enlève, chez tous les clients d'un coup */
    setIndispo(lundi, oui) { Store.replacer(D.clients, () => { D.indispos = Store.indispos().filter((d) => d !== lundi).concat(oui ? [lundi] : []).sort(); }); },
    /* Clients déjà lancés dans leur semaine reprise : on ne peut plus la rendre normale */
    repriseCommencee: (lundi) => D.clients.filter((c) => Store.seancesSemaine(c.id, lundi).some((s) => s.repris && Store.commencee(c.id, s.id))),
    suivisLe: (lundi) => D.clients.filter((c) => Store.semaines(c).includes(lundi)),

    /* Pause propre à un client : les séances pas encore commencées reculent d'autant */
    prolonger(c, p) { Store.replacer([c], () => { c.prolongations = (c.prolongations || []).concat(p).sort((a, b) => (a.debut < b.debut ? -1 : 1)); }); },
    retirerProlongation(c, p) { Store.replacer([c], () => { c.prolongations = c.prolongations.filter((x) => x !== p); }); },
    sauverClient(c) {
      c.total = c.paiements.reduce((t, p) => t + p.montant, 0);
      if (!D.clients.includes(c)) { D.clients.push(c); D.programmes[c.id] = D.programmes[c.id] || []; D.logs[c.id] = D.logs[c.id] || {}; D.mesures[c.id] = D.mesures[c.id] || {}; }
      Store.reprendre(c); Store.renumeroter(c); Store.save(); return c;
    },
    supprimerClient(id) { D.clients = D.clients.filter((c) => c.id !== id); D.demandes = D.demandes.filter((d) => d.client !== id); ['programmes', 'logs', 'mesures', 'fiches', 'releves'].forEach((k) => delete D[k][id]); Medias.viderClient(id).catch(() => {}); Store.save(); },
    codeSuivant() { const n = Math.max(0, ...D.clients.map((c) => parseInt(c.code.replace(/\D/g, ''), 10) || 0)) + 1; return `Client ${String(n).padStart(2, '0')}`; },
    demandes: () => D.demandes.slice().sort((a, b) => (a.date < b.date ? 1 : -1)),
    supprimerDemande(id) { D.demandes = D.demandes.filter((d) => d.id !== id); Store.save(); },

    async ajouterDemande(rep) { if (Api.actif) return Api.appel('demande', { reponses: rep }); D.demandes.push({ id: U.uid(), date: new Date().toISOString(), reponses: rep, rdv: null }); Store.save(); return D.demandes[D.demandes.length - 1]; },
    marquerRdv(id, info) { if (Api.actif) { Api.appel('demande.rdv', { id }).catch(() => {}); return; } const d = D.demandes.find((x) => x.id === id); if (d) { d.rdv = info || true; Store.save(); } },
  };

  window.Store = Store;
})();
