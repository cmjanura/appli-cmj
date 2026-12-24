/* Côté coach : clients, programmes (calendrier et séance), bibliothèque, demandes, finances.
   Tout s'enregistre au fur et à mesure. Une séance créée ou copiée reste en brouillon : le client ne la voit qu'une fois publiée. */
(function () {
  const { h } = U;
  let racine;

  const NOTE = { kg: 'kg', temps: 'Temps', m: 'Distance (mètres)', km: 'Distance (km)', '': 'Rien' };
  const CATS = ['Mobilité', 'Force', 'Vitesse', 'Endurance', 'Prévention', 'Gainage'];
  const NAV = [['', 'Clients'], ['demandes', 'Demandes'], ['bibliotheque', 'Bibliothèque'], ['calendrier', 'Calendrier'], ['finances', 'Finances']];
  const aller = (suite) => { location.hash = '#/coach' + (suite ? '/' + suite : ''); };
  const redessiner = () => Coach.mount(racine, location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).slice(1), true);
  const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
  const nomClient = (c) => `${c.prenom} · ${c.code}`;
  const lienClient = (c) => `${location.origin}${location.pathname}#/c/${c.token}`;

  /* ---------- Cadre ---------- */
  function cadre(ici, titre, contenu, o = {}) {
    document.title = `${titre} · coach`;
    const nb = Store.demandes().filter((d) => !d.client).length;
    U.clear(racine).append(h('div', { class: 'co' },
      h('aside', { class: 'co-menu' },
        h('img', { class: 'co-logo', src: 'img/logo-horizontal.svg', alt: 'Matthieu Janura Coaching' }),
        h('nav', { 'aria-label': 'Menu coach' }, NAV.map(([k, nom]) =>
          h('a', { href: '#/coach' + (k ? '/' + k : ''), class: ici === k ? 'on' : null, 'aria-current': ici === k ? 'page' : null }, nom,
            k === 'demandes' && nb ? h('span', { class: 'co-nb', 'aria-label': `${nb} à traiter` }, nb) : null)))),
      h('main', { class: 'co-corps' },
        o.retour ? h('a', { class: 'retour', href: '#/coach' + o.retour[0] }, `‹ ${o.retour[1]}`) : null,
        h('header', { class: 'co-tete' }, h('div', {}, h('h1', { class: 'co-titre' }, titre), o.sous ? h('div', { class: 'co-sous' }, o.sous) : null),
          o.actions ? h('div', { class: 'co-actions' }, o.actions) : null),
        contenu, pied())));
  }
  /* En ligne : ce qui n'est pas encore parti, et la connexion */
  function pied() {
    if (!Store.enLigne) return null;
    const p = h('p', { class: 'petit doux', role: 'status' }), dire = () => { const n = Store.enAttente(); p.textContent = n ? `${pluriel(n, 'modification')} en attente du réseau. Garde cette page ouverte.` : 'Tout est enregistré.'; };
    const f = () => { if (p.isConnected) dire(); else window.removeEventListener('cmj-file', f); };
    window.addEventListener('cmj-file', f); dire();
    return h('footer', { class: 'co-pied' }, p, h('a', { class: 'lien-btn', href: '#/coach/code' }, 'Changer mon code'),
      petit('Se déconnecter', async () => { try { await Store.deconnecter(); aller(''); window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (e) { U.toast(e.message); } }));
  }
  const bouton = (nom, onclick, cls = 'ghost') => h('button', { type: 'button', class: `btn ${cls}`, onclick }, nom);
  const petit = (nom, onclick, o = {}) => h('button', { type: 'button', class: 'lien-btn', onclick, 'aria-label': o.label || null, disabled: o.off || null }, nom);
  const champ = (label, input, aide) => h('label', { class: 'cf' }, h('span', { class: 'cf-l' }, label), input, aide ? h('span', { class: 'cf-a' }, aide) : null);
  const saisie = (value, o = {}) => h('input', { class: 'input', autocomplete: 'off', value: value == null ? '' : value, ...o });
  const liste = (options, valeur, onchange) => {
    const s = h('select', { class: 'input', onchange: onchange ? () => onchange(s.value) : null }, options.map(([v, t]) => h('option', { value: v }, t)));
    s.value = valeur == null ? '' : valeur; return s;
  };
  const kv = (k, v) => h('div', { class: 'ligne-kv' }, h('span', { class: 'doux' }, k), h('span', {}, v));
  async function copier(texte, dit) {
    try { await navigator.clipboard.writeText(texte); U.toast(dit); }
    catch (e) { U.sheet('À copier', h('input', { class: 'input', value: texte, readonly: true, onfocus: (ev) => ev.target.select() })); }
  }

  /* ---------- Ce qu'il faut savoir d'un client ---------- */
  function etat(c) {
    const auj = U.today(), lundi = U.weekStart(auj), fin = Store.finSuivi(c);
    const sem = Store.seancesSemaine(c.id, lundi).filter((s) => !s.brouillon);
    const faites = sem.filter((s) => (Store.log(c.id, s.id) || {}).fini).length;
    const ress = Store.ressentis(c.id), dernier = ress[ress.length - 1] || null;
    const du = c.paiements.filter((p) => !p.paye).sort((a, b) => (a.date < b.date ? -1 : 1));
    const alertes = [];
    if (dernier && dernier.forme && dernier.forme.douleur && U.diffDays(dernier.date, auj) <= 7) alertes.push(['fort', `Douleur : ${dernier.forme.douleur}`]);
    const fermes = Store.impayes(c);
    du.filter((p) => p.date < auj).forEach((p) => alertes.push(['fort', `${U.euros(p.montant)} en retard depuis le ${U.fmtDM(p.date)}${fermes.includes(p) ? ', séances bloquées' : ''}`]));
    if (du[0] && du[0].date >= auj && U.diffDays(auj, du[0].date) <= 7) alertes.push(['', `${U.euros(du[0].montant)} prévus le ${U.fmtDM(du[0].date)}`]);
    if (U.diffDays(fin, auj) > 30) alertes.push(['fort', 'Suivi terminé : ses données de santé et ses vidéos sont à supprimer']);
    if (auj <= fin) {
      /* La semaine en cours et la prochaine semaine d'entraînement doivent avoir au moins une séance publiée */
      const vide = Store.semaines(c).filter((d) => d >= lundi && !Store.enPause(c, d)).slice(0, 2).find((d) => !Store.seancesSemaine(c.id, d).some((s) => !s.brouillon));
      if (vide) alertes.push(['', `Rien de publié la semaine du ${U.fmtDM(vide)}`]);
      if (U.diffDays(auj, fin) <= 14) alertes.push(['', `Suivi terminé le ${U.fmtDM(fin)}`]);
    }
    return { auj, fin, no: Store.semaineEnCours(c, auj), pause: Store.enPause(c, auj), sem, faites, dernier, du, alertes };
  }
  const restant = (c, e) => {
    if (e.auj > e.fin) return 'Suivi terminé';
    if (e.auj < c.debut) return `Commence le ${U.fmtDM(c.debut)}`;
    const n = c.semaines - e.no; return n ? `${pluriel(n, 'semaine')} après celle-ci` : 'Dernière semaine';
  };

  /* ---------- Clients ---------- */
  function vueClients() {
    const l = Store.clients();
    cadre('', 'Clients', [placeDrive(), l.length ? h('div', { class: 'co-grille' }, l.map((c) => {
      const e = etat(c);
      return h('a', { class: 'carte co-client', href: `#/coach/c/${c.id}` },
        h('div', { class: 'co-client-t' }, h('strong', {}, c.prenom), h('span', { class: 'doux' }, c.code)),
        h('div', { class: 'barre' }, h('span', { style: { width: `${(e.no / c.semaines) * 100}%` } })),
        kv(e.pause ? e.pause.motif : e.no ? `Semaine ${e.no} sur ${c.semaines}` : 'Pas commencé', `Fin le ${U.fmtDM(e.fin)}`),
        kv('Cette semaine', e.sem.length ? `${e.faites} sur ${pluriel(e.sem.length, 'séance')}` : 'Pas de séance'),
        kv('Dernière séance', e.dernier ? `${e.dernier.score != null ? `Forme ${e.dernier.score}/25` : ''}${e.dernier.rpe != null ? ` · RPE ${e.dernier.rpe}` : ''}` : '—'),
        e.alertes.length ? h('div', { class: 'alertes' }, e.alertes.map(([t, m]) => h('span', { class: 'alerte ' + t }, m))) : null);
    })) : h('p', { class: 'texte' }, 'Pas encore de client.')], { actions: bouton('Nouveau client', () => nouveauClient(), '') });
  }

  /* La place prise dans le compte Google : une ligne discrète, une alerte à partir de 80 %. Relue une fois par heure au plus. */
  let place = null;
  function placeDrive() {
    if (!Store.enLigne) return null;
    const el = h('p', { class: 'petit doux co-place', hidden: true, role: 'status' }), go = (o) => `${U.num(Math.round((o / 1073741824) * 10) / 10)} Go`;
    const poser = () => {
      if (!place || !place.total) return;
      const part = place.pris / place.total, plein = part >= 0.8;
      el.textContent = `Compte Google : ${go(place.pris)} pris sur ${go(place.total)}.${plein ? ' Il se remplit : supprime des vidéos déjà analysées ou prends plus de place. Une fois plein, les vidéos n\'arrivent plus et Gmail ne reçoit plus rien.' : ''}`;
      el.classList.toggle('plein', plein); el.hidden = false;
    };
    if (place && Date.now() - place.lu < 3600000) poser();
    else Api.appel('coach.stockage', { session: Store.sessionCoach() }).then((p) => { place = { ...p, lu: Date.now() }; poser(); }).catch(() => {});
    return el;
  }

  function nouveauClient(demande) {
    const r = demande ? demande.reponses : {};
    const prenom = saisie(r.prenom || ''), debut = saisie(U.addDays(U.weekStart(U.today()), 7), { type: 'date' });
    const semaines = saisie(12, { inputmode: 'numeric' }), total = saisie(600, { inputmode: 'numeric' });
    const fois = liste([['1', 'En 1 fois'], ['2', 'En 2 fois']], '2');
    const s = U.sheet('Nouveau client', h('div', { class: 'formulaire' },
      champ('Prénom', prenom), champ('Début du suivi', debut, 'Le suivi démarre toujours un lundi.'), champ('Durée, en semaines', semaines),
      champ('Montant total, en euros', total), champ('Paiement', fois, 'En 2 fois : le deuxième versement est prévu 4 semaines après le début.'),
      h('button', { class: 'btn large', onclick: creer }, 'Créer son espace')));
    function creer() {
      const n = parseInt(semaines.value, 10), m = U.readNum(total.value);
      if (!prenom.value.trim()) { prenom.focus(); return U.toast('Il manque le prénom.'); }
      if (!debut.value) { debut.focus(); return U.toast('Il manque la date de début.'); }
      if (!(n >= 1 && n <= 104)) { semaines.focus(); return U.toast('Durée à vérifier.'); }
      if (!(m >= 0)) { total.focus(); return U.toast('Montant à vérifier.'); }
      const d = U.weekStart(debut.value), moitie = Math.round(m / 2);
      const c = Store.sauverClient({
        id: 'c' + U.uid(), code: Store.codeSuivant(), prenom: prenom.value.trim(), token: U.token(), debut: d, semaines: n, prolongations: [],
        formule: n === 12 ? 'Sur-mesure · 3 mois' : `Sur-mesure · ${n} semaines`,
        paiements: !m ? [] : fois.value === '1' ? [{ libelle: 'Versement unique', montant: m, date: d, paye: false }]
          : [{ libelle: '1er versement', montant: moitie, date: d, paye: false }, { libelle: '2e versement', montant: m - moitie, date: U.addDays(d, 28), paye: false }],
      });
      if (demande) rattacher(demande, c);
      s.fermer(); aller('c/' + c.id); U.toast(`${c.code} créé.`);
    }
  }

  /* Une demande donne au client sa fiche et son profil. Une fiche déjà commencée n'est pas remplacée : les réponses restent à reprendre depuis « Analyse ». */
  function rattacher(d, c) {
    d.client = c.id; c.questionnaire = true;
    if (!Store.fiche(c.id)) Store.setFiche(c.id, Fiche.depuis(d.reponses)); else { Store.setQuestionnaire(c.id, d.reponses); }
    Store.sauverClient(c);
  }
  function choisirClient(d) {
    const l = Store.clients().filter((c) => !Store.demandes().some((x) => x.client === c.id));
    if (!l.length) return U.toast('Tous tes clients ont déjà une demande.');
    const s = U.sheet('Rattacher à un client', h('div', { class: 'liste' }, l.map((c) => h('button', { type: 'button', class: 'btn ghost large', onclick: () => { rattacher(d, c); s.fermer(); aller(`c/${c.id}/analyse`); } }, nomClient(c)))));
  }

  /* ---------- Un client ---------- */
  function vueClient(c, onglet, reste) {
    const d = Store.demandes().find((x) => x.client === c.id);
    const e = etat(c), T = [['', 'Programme'], ['analyse', 'Analyse'], ['suivi', 'Suivi'], ['formule', 'Formule']];
    const contenu = onglet === 'analyse' ? Analyse.onglet(c) : onglet === 'suivi' ? ongletSuivi(c, reste) : onglet === 'formule' ? ongletFormule(c, e) : ongletProgramme(c);
    cadre('', nomClient(c), [
      h('nav', { class: 'volets co-onglets', 'aria-label': 'Client' }, T.map(([k, nom]) => h('a', { href: `#/coach/c/${c.id}${k ? '/' + k : ''}`, class: onglet === k ? 'on' : null, 'aria-current': onglet === k ? 'page' : null }, nom))),
      contenu],
    { retour: ['', 'Clients'], sous: `${e.pause ? e.pause.motif : e.no ? `Semaine ${e.no} sur ${c.semaines}` : 'Pas commencé'} · ${restant(c, e)}`,
      actions: [d ? h('a', { class: 'btn ghost', href: `#/coach/demandes/${d.id}` }, 'Ses réponses') : Store.reponses(c.id) ? bouton('Ses réponses', () => U.sheet(`Questionnaire de ${c.prenom}`, h('div', {}, lignesReponses(Store.reponses(c.id))), { large: true })) : null, h('a', { class: 'btn ghost', href: `#/c/${c.token}`, target: Store.enLigne ? '_blank' : null }, 'Voir son espace'), bouton('Copier son lien', () => copier(lienClient(c), 'Lien copié.'))] });
    const ici = racine.querySelector('.cal-sem.ici');
    if (!onglet && ici && !vueClient.vu) ici.scrollIntoView({ block: 'center' });
    vueClient.vu = c.id;
  }

  /* Programme : une ligne par semaine, un jour par case. Une semaine détaillée se lit d'un coup : résumé, commentaire, puis prévu et réalisé. */
  const vues = {};
  const detaillee = (c, lundi) => { const v = vues[c.id] || {}; if (v[lundi] != null) return v[lundi]; if (v.tout != null) return v.tout; return Math.abs(U.diffDays(U.weekStart(U.today()), lundi)) <= 7; };
  function ongletProgramme(c) {
    const auj = U.today();
    let no = 0;
    const lundis = Store.semaines(c), toutes = lundis.every((d) => detaillee(c, d));
    return h('div', { class: 'cal' }, h('div', { class: 'cal-vue' }, petit(toutes ? 'Tout réduire' : 'Tout détailler', () => { vues[c.id] = { tout: !toutes }; redessiner(); })), lundis.map((lundi) => {
      const pause = Store.enPause(c, lundi), l = Store.seancesSemaine(c.id, lundi), brouillons = l.filter((s) => s.brouillon && !s.repris);
      if (!pause) no++;
      const reprise = pause && pause.reprise;
      const ici = auj >= lundi && auj < U.addDays(lundi, 7), det = detaillee(c, lundi) && l.length > 0;
      /* En détail, les jours sans séance se resserrent pour laisser la place aux autres */
      const cols = Array.from({ length: 7 }, (_, i) => (l.some((s) => s.date === U.addDays(lundi, i)) ? 'minmax(0, 1fr)' : '54px')).join(' ');
      return h('section', { class: 'cal-sem' + (ici ? ' ici' : '') + (pause ? ' pause' : '') + (det ? ' det' : '') },
        h('div', { class: 'cal-tete' },
          h('strong', {}, pause ? pause.motif : `Semaine ${no}`), h('span', { class: 'doux petit' }, `du ${U.fmtDM(lundi)} au ${U.fmtDM(U.addDays(lundi, 6))}${reprise ? `${l.some((s) => s.repris) ? `, semaine ${no} reprise` : ''}, ne compte pas` : ''}`),
          h('div', { class: 'cal-act' },
            brouillons.length ? petit(`Publier (${brouillons.length})`, () => { Store.publier(c.id, brouillons, true); redessiner(); U.toast('Semaine publiée.'); }, { label: `Publier la semaine du ${U.fmtDM(lundi)}` }) : null,
            l.length ? petit(det ? 'Réduire' : 'Détailler', () => { vues[c.id] = { ...(vues[c.id] || {}), [lundi]: !det }; redessiner(); }, { label: `${det ? 'Réduire' : 'Détailler'} la semaine du ${U.fmtDM(lundi)}` }) : null,
            l.length ? petit('Copier', () => copierVers(c, { lundi }), { label: `Copier la semaine du ${U.fmtDM(lundi)}` }) : null)),
        h('div', { class: 'cal-jours', style: { '--cols': cols } }, Array.from({ length: 7 }, (_, i) => {
          const d = U.addDays(lundi, i), dl = l.filter((s) => s.date === d);
          return h('div', { class: 'cal-j' + (d === auj ? ' auj' : '') + (dl.length ? '' : ' vide') },
            h('div', { class: 'cal-jt' }, h('span', {}, U.JOURS[U.parse(d).getDay()].slice(0, 3)), h('span', {}, U.parse(d).getDate()),
              reprise ? null : h('button', { type: 'button', class: 'cal-plus', 'aria-label': `Ajouter une séance le ${U.fmtLong(d)}`, onclick: () => creerSeance(c, d) }, '+')),
            dl.map((s) => (det ? lecture(c, s) : vignette(c, s))));
        })));
    }));
  }
  const etatSeance = (c, s, L) => (s.brouillon ? ['brouillon', s.repris ? 'Reprise, brouillon' : 'Brouillon'] : L && L.fini ? ['faite', `Faite · RPE ${L.rpe}`] : Store.commencee(c.id, s.id) ? ['encours', 'En cours'] : s.date < U.today() ? ['retard', 'Pas faite'] : ['afaire', s.repris ? 'Reprise' : 'Publiée']);
  function vignette(c, s) {
    const e = etatSeance(c, s, Store.log(c.id, s.id));
    return h('a', { class: 'cal-s ' + e[0], href: `#/coach/c/${c.id}/s/${s.id}` },
      h('strong', {}, s.nom || 'Sans nom'), h('span', {}, s.blocs.map((b) => b.nom).filter(Boolean).join(', ') || 'Vide'), h('em', {}, e[1]));
  }

  /* Un exercice, prévu et réalisé, en deux lignes courtes. etat : fait (comme prévu), ecart (autrement), non (pas fait) */
  /* Quatre valeurs au plus restent ensemble sur la ligne ; au-delà, on peut couper après un point */
  const serie = (l, dit = (v) => U.num(v)) => (l.every((v) => v === l[0]) ? dit(l[0]) : l.map(dit).join(l.length > 4 ? '\u00a0· ' : '\u00a0·\u00a0'));
  function compare(p, x) {
    const e = Store.exo(p.exo), m = Store.mesureExo(p), faits = x ? x.sets.filter((t) => t.fait) : [], borne = /\d\s*(?:s|m|min|km)\b/i.test(p.reps) ? null : /^(\d+)(?:\s*(?:-|à)\s*(\d+))?/i.exec(p.reps);
    const prevu = [`${p.series} × ${p.reps}`, p.cible ? Store.cibleTxt(p).toLowerCase() : null, p.rer != null ? `RER\u00a0${U.num(p.rer)}` : null].filter(Boolean).join(', ');
    if (!faits.length) return { etat: 'non', prevu };
    const de = (k) => faits.map((t) => t[k]).filter((v) => v != null), reps = de('reps'), rer = de('rer'), n = faits.length, sec = /^(?:(\d+):)?(\d+(?:[.,]\d+)?)\s*s?$/.exec(p.cible || '');
    const cote = /par côté|de chaque/i.exec(p.reps), val = { kg: 'charge', temps: 'temps', km: 'km', m: 'm' }[m], v = val ? de(val) : [];
    const quoi = !v.length ? null : m === 'temps' ? (Math.max(...v) < 60 ? `${serie(v)}\u00a0s` : serie(v, U.temps)) : `${m === 'kg' && e.aideCharge === 'Lest' ? 'lest ' : ''}${serie(v)}\u00a0${m}`;
    const fait = [borne && reps.length === n ? (reps.every((r) => r === reps[0]) ? `${n} × ${reps[0]}` : serie(reps)) + (cote ? ` ${cote[0].toLowerCase()}` : '') : `${n} × ${p.reps}`, quoi, rer.length ? `RER\u00a0${serie(rer)}` : null].filter(Boolean).join(', ');
    const limite = sec && Store.exo(p.exo).course ? Number(sec[1] || 0) * 60 + Number(sec[2].replace(',', '.')) : null;
    const juste = n >= p.series && (!borne || reps.every((r) => r >= Number(borne[1]) && r <= Number(borne[2] || borne[1]))) && (p.rer == null || rer.every((r) => r === p.rer)) && (limite == null || m !== 'temps' || v.every((t) => t <= limite));
    return { etat: juste ? 'fait' : 'ecart', prevu, fait };
  }
  function lecture(c, s) {
    const L = Store.log(c.id, s.id) || {}, e = etatSeance(c, s, Store.log(c.id, s.id)), lance = L.fini || Store.commencee(c.id, s.id);
    const lignes = s.blocs.flatMap((b) => b.exos.map((p, i) => { const code = `${b.lettre}${i + 1}`, x = (L.exos || {})[code]; return { code, p, note: x && x.note, ...compare(p, x) }; }));
    const chiffre = (nom, v) => h('span', {}, h('i', {}, nom), h('b', {}, v == null ? '–' : v)), mal = L.forme && L.forme.douleur;
    return h('a', { class: 'lec ' + e[0], href: `#/coach/c/${c.id}/s/${s.id}` },
      h('strong', { class: 'lec-nom' }, s.nom || 'Sans nom'),
      lance ? h('span', { class: 'lec-res' }, chiffre('Faits', `${lignes.filter((l) => l.etat !== 'non').length}/${lignes.length}`), chiffre('Forme', L.forme ? Store.scoreForme(L.forme) : null), chiffre('Min', L.duree), chiffre('RPE', L.rpe)) : h('span', { class: 'lec-etat' }, e[1]),
      mal ? h('span', { class: 'lec-mal' }, `Douleur : ${mal}`) : null,
      L.commentaire ? h('span', { class: 'lec-com' }, h('b', {}, c.prenom), L.commentaire) : null,
      lignes.length ? lignes.map((l) => h('span', { class: 'lec-l ' + l.etat },
        h('span', { class: 'lec-c' }, l.code),
        h('span', { class: 'lec-t' }, h('b', {}, Store.exo(l.p.exo).nom),
          l.etat === 'ecart' ? h('s', {}, h('span', { class: 'sr' }, 'Prévu : '), l.prevu) : h('span', {}, l.prevu),
          l.fait && l.fait !== l.prevu ? h('span', {}, h('span', { class: 'sr' }, 'Fait : '), l.fait) : null,
          l.note ? h('em', {}, l.note) : null))) : h('span', { class: 'doux' }, 'Vide'));
  }
  function creerSeance(c, date) {
    const s = Store.sauverSeance(c.id, { id: 's' + U.uid(), nom: 'Séance', date, brouillon: true, blocs: [{ nom: '', exos: [] }] });
    aller(`c/${c.id}/s/${s.id}`);
  }

  /* Copier une séance ou une semaine, vers ce client ou un autre, sur une ou plusieurs semaines */
  function copierVers(c, { seance, lundi }) {
    let cible = c;
    const zone = h('div', { class: 'formulaire' });
    const s = U.sheet(seance ? `Copier « ${seance.nom || 'Sans nom'} »` : `Copier la semaine du ${U.fmtDM(lundi)}`, zone);
    const dessiner = () => {
      const depuis = seance ? U.weekStart(seance.date) : lundi;
      const libres = Store.semaines(cible).filter((d) => !Store.enPause(cible, d));
      const semaine = liste(libres.map((d) => { const n = Store.seancesSemaine(cible.id, d).length; return [d, `Semaine ${Store.semaineEnCours(cible, d)}, du ${U.fmtDM(d)}${n ? ` (${pluriel(n, 'séance')})` : ''}`]; }),
        (cible === c && libres.find((d) => d > depuis)) || libres.find((d) => d >= U.weekStart(U.today())) || libres[libres.length - 1]);
      const jour = seance ? liste([1, 2, 3, 4, 5, 6, 0].map((j, i) => [String(i), U.JOURS[j]]), String(U.diffDays(U.weekStart(seance.date), seance.date))) : null;
      const fois = saisie(1, { inputmode: 'numeric' }), rempl = h('input', { type: 'checkbox' });
      U.clear(zone).append(...[
        champ('Client', liste(Store.clients().map((x) => [x.id, nomClient(x)]), cible.id, (v) => { cible = Store.client(v); dessiner(); })),
        champ('À partir de', semaine), jour ? champ('Jour', jour) : null,
        champ('Nombre de semaines', fois, 'La copie se répète sur les semaines suivantes, en sautant les semaines qui ne comptent pas.'),
        seance ? null : h('label', { class: 'case' }, rempl, h('span', {}, 'Remplacer les séances déjà prévues ces semaines-là, sauf celles qui sont commencées')),
        h('p', { class: 'note' }, 'Les copies arrivent en brouillon.'),
        h('button', { class: 'btn large', onclick: () => {
          const n = parseInt(fois.value, 10), i = libres.indexOf(semaine.value), vers = libres.slice(i, i + n);
          if (!(n >= 1)) { fois.focus(); return U.toast('Au moins une semaine.'); }
          /* La source est relue avant d'être remplacée si elle fait partie des semaines cibles */
          const cibles = vers.filter((d) => seance || !(cible === c && d === lundi));
          let nb = 0;
          cibles.forEach((d) => { if (seance) { Store.copierSeance(c.id, seance.id, cible.id, U.addDays(d, Number(jour.value))); nb++; } else nb += Store.copierSemaine(c.id, lundi, cible.id, d, rempl.checked).length; });
          s.fermer(); aller('c/' + cible.id); redessiner();
          U.toast(nb ? `${pluriel(nb, 'séance')} ${nb > 1 ? 'copiées' : 'copiée'} en brouillon${vers.length < n ? ' (fin du suivi atteinte)' : ''}.` : 'Choisis une autre semaine.');
        } }, 'Copier')].filter(Boolean));
    };
    dessiner();
  }

  /* ---------- Une séance ---------- */
  function vueSeance(c, s) {
    const L = Store.log(c.id, s.id), figee = Store.commencee(c.id, s.id);
    const garder = () => Store.sauverSeance(c.id, s);
    const refaire = () => { garder(); const y = window.scrollY; vueSeance(c, s); window.scrollTo(0, y); };
    const actions = [
      bouton('Copier', () => copierVers(c, { seance: s })),
      figee ? null : bouton('Supprimer', async () => { if (await U.confirmer('Supprimer cette séance ?', 'Supprimer')) { Store.supprimerSeance(c.id, s.id); aller('c/' + c.id); } }),
      figee ? null : s.brouillon ? bouton('Publier', () => {
        if (!s.blocs.some((b) => b.exos.length)) return U.toast('Ajoute au moins un exercice.');
        Store.publier(c.id, [s], true); refaire(); U.toast(`${c.prenom} voit maintenant cette séance.`);
      }, '') : bouton('Repasser en brouillon', () => { Store.publier(c.id, [s], false); refaire(); })];
    const sous = `Semaine ${s.semaine} · ${U.fmtLong(s.date)}${figee ? '' : s.brouillon ? ' · brouillon' : ' · publiée'}`;
    if (figee) return cadre('', s.nom || 'Sans nom', resultats(c, s, L), { retour: ['/c/' + c.id, c.prenom], sous, actions });

    /* Semaine d'indisponibilité : la copie suit l'originale, elle ne se modifie pas ici */
    if (s.repris) {
      const o = Store.programmeComplet(c.id).find((x) => x.id === s.repris);
      return cadre('', s.nom || 'Sans nom', [
        h('section', { class: 'carte' }, h('p', { class: 'texte' }, `Tu es indisponible cette semaine-là : cette séance reprend${o ? ` celle du ${U.fmtLong(o.date)}` : ' la semaine d\'avant'} à l'identique. Elle ne compte pas dans le suivi.`), o ? h('a', { class: 'lien-btn', href: `#/coach/c/${c.id}/s/${o.id}` }, 'Ouvrir la séance d\'origine') : null),
        s.blocs.map((b) => h('section', { class: 'carte' }, h('div', { class: 'carte-titre' }, `${b.lettre}. ${b.nom}`), b.exos.map((p) => h('div', { class: 'ligne-kv' }, h('span', {}, Store.exo(p.exo).nom), h('span', { class: 'doux' }, `${p.series} × ${p.reps}${p.rer != null ? `, RER ${p.rer}` : ''}`)))))],
      { retour: ['/c/' + c.id, c.prenom], sous });
    }
    const nom = saisie(s.nom, { oninput: () => { s.nom = nom.value; garder(); } });
    const date = saisie(s.date, { type: 'date', onchange: () => { if (!date.value) { date.value = s.date; return; } s.date = date.value; refaire(); } });
    cadre('', s.nom || 'Sans nom', [
      L && L.forme ? h('p', { class: 'carte texte' }, `${c.prenom} a rempli son état de forme : ${Store.scoreForme(L.forme)} sur 25${L.forme.douleur ? `. Douleur : ${L.forme.douleur}` : ''}`) : null,
      h('section', { class: 'carte se-infos' }, champ('Nom', nom), champ('Date', date)),
      laFiche(c),
      h('datalist', { id: 'noms-blocs' }, CATS.map((x) => h('option', { value: x }))),
      s.blocs.map((b, i) => editerBloc(c, s, b, i, garder, refaire)),
      h('button', { type: 'button', class: 'btn ghost large', onclick: () => { s.blocs.push({ nom: '', exos: [] }); refaire(); } }, 'Ajouter un bloc')],
    { retour: ['/c/' + c.id, c.prenom], sous, actions });
  }
  /* L'essentiel de sa fiche, sous les yeux pendant qu'on prescrit */
  let ficheOuverte = true;
  function laFiche(c) {
    const l = Fiche.resume(c);
    if (!l) return null;
    const d = h('details', { class: 'carte fi-det', open: ficheOuverte, ontoggle: () => { ficheOuverte = d.open; } }, h('summary', {}, `La fiche de ${c.prenom}`),
      h('dl', { class: 'fi-kv' }, l.map(([t, x]) => [h('dt', {}, t), h('dd', {}, x.map((y) => h('div', {}, y)))])), h('a', { class: 'lien-btn', href: `#/coach/c/${c.id}/analyse` }, 'Ouvrir son analyse'));
    return d;
  }
  const deplacer = (t, i, n) => { const [x] = t.splice(i, 1); t.splice(i + n, 0, x); };

  function editerBloc(c, s, b, i, garder, refaire) {
    const nom = saisie(b.nom, { list: 'noms-blocs', placeholder: 'Nom du bloc', 'aria-label': `Nom du bloc ${b.lettre}`, oninput: () => { b.nom = nom.value; garder(); } });
    return h('section', { class: 'carte eb' },
      h('div', { class: 'eb-tete' }, h('span', { class: 'bloc-lettre' }, String.fromCharCode(65 + i)), nom,
        h('div', { class: 'eb-act' },
          petit('↑', () => { deplacer(s.blocs, i, -1); refaire(); }, { label: 'Monter le bloc', off: i === 0 }), petit('↓', () => { deplacer(s.blocs, i, 1); refaire(); }, { label: 'Descendre le bloc', off: i === s.blocs.length - 1 }),
          petit('Supprimer', async () => { if (!b.exos.length || await U.confirmer('Supprimer ce bloc et ses exercices ?', 'Supprimer')) { s.blocs.splice(i, 1); refaire(); } }, { label: `Supprimer le bloc ${b.lettre}` }))),
      b.exos.map((p, k) => editerExo(c, s, b, p, k, garder, refaire)),
      h('button', { type: 'button', class: 'btn ghost', onclick: () => choisirExo((e) => { b.exos.push(defaut(c, e)); refaire(); }) }, 'Ajouter un exercice'));
  }

  /* Un exercice ajouté reprend la dernière prescription de ce client, sinon des valeurs de départ */
  function defaut(c, e) {
    const avant = Store.programmeComplet(c.id).flatMap((s) => s.blocs.flatMap((b) => b.exos)).filter((p) => p.exo === e.id).pop();
    if (avant) return JSON.parse(JSON.stringify(avant));
    if (e.course) return { exo: e.id, ...({ km: { series: 1, reps: '20 min' }, m: { series: 2, reps: '6 min', repos: 180 } }[e.mesure] || { series: 4, reps: '20 m', repos: 120 }) };
    return e.mesure === 'kg' ? { exo: e.id, series: 3, reps: '8', rer: 2, repos: 120 } : { exo: e.id, series: 2, reps: e.mesure === 'temps' ? 'max' : '10', repos: 60 };
  }

  /* « 2 min 30 », « 2:30 », « 90 s », « 90 ». Un nombre seul jusqu'à 10 est compris en minutes. */
  function lireRepos(t) {
    const x = String(t).trim().toLowerCase().replace(',', '.');
    if (!x) return null;
    let m = x.match(/^(\d+)\s*(?::|min|m|')\s*(\d{1,2})?\s*(?:s|sec|")?$/);
    if (m) return Number(m[1]) * 60 + Number(m[2] || 0);
    m = x.match(/^(\d+(?:\.\d+)?)\s*(s|sec)?$/);
    if (!m) return undefined;
    const n = Number(m[1]); return Math.round(!m[2] && n <= 10 ? n * 60 : n);
  }

  function editerExo(c, s, b, p, k, garder, refaire) {
    const e = Store.exo(p.exo), code = `${b.lettre}${k + 1}`, der = Store.historique(c.id, p, s.id).find((x) => x.date <= s.date) || null;
    const lab = (t) => `${t}, ${code}`;
    const texte = (cle, o = {}) => { const el = saisie(p[cle], { ...o, oninput: () => { const v = el.value.trim(); if (v) p[cle] = v; else delete p[cle]; garder(); } }); return el; };
    const nombre = (cle, min, max, nom, vide) => { const el = saisie(p[cle], { inputmode: 'numeric', 'aria-label': lab(nom), onchange: () => {
      const v = U.readNum(el.value);
      if (v == null && vide && !el.value.trim()) { delete p[cle]; garder(); return; }
      if (v == null || v < min || v > max) { el.value = p[cle] == null ? '' : p[cle]; U.toast(`${nom} : entre ${min} et ${max}.`); return; }
      p[cle] = Math.round(v); el.value = p[cle]; garder();
    } }); return el; };
    const tempo = texte('tempo', { placeholder: '3-1-X', 'aria-label': lab('Tempo'), onchange: () => { if (p.tempo && !Metronome.lireTempo(p.tempo)) U.toast('Tempo : descente-pause-montée, par exemple 3-1-X.'); } });
    const repos = saisie(p.repos ? U.reposTxt(p.repos) : '', { placeholder: '2 min', 'aria-label': lab('Repos'), onchange: () => {
      const v = lireRepos(repos.value);
      if (v === undefined) { repos.value = p.repos ? U.reposTxt(p.repos) : ''; U.toast('Repos : par exemple 90 s ou 2 min 30.'); return; }
      if (v) p.repos = v; else delete p.repos;
      repos.value = p.repos ? U.reposTxt(p.repos) : ''; garder();
    } });
    const m = Store.mesureExo(p) || '', avecCible = e.course || p.cible;
    return h('article', { class: 'ee' },
      h('div', { class: 'ee-tete' }, h('span', { class: 'exo-code' }, code),
        h('button', { type: 'button', class: 'ee-nom', 'aria-label': `${e.nom}, changer d'exercice`, onclick: () => choisirExo((x) => { p.exo = x.id; delete p.mesure; if (!x.course) delete p.cible; refaire(); }) }, e.nom),
        h('div', { class: 'eb-act' },
          petit('↑', () => { deplacer(b.exos, k, -1); refaire(); }, { label: lab('Monter'), off: k === 0 }), petit('↓', () => { deplacer(b.exos, k, 1); refaire(); }, { label: lab('Descendre'), off: k === b.exos.length - 1 }),
          petit('Retirer', () => { b.exos.splice(k, 1); refaire(); }, { label: lab('Retirer') }))),
      h('div', { class: 'ee-g' + (avecCible ? '' : ' six') },
        champ('Séries', nombre('series', 1, 20, 'Séries')), champ(e.course ? 'Distance ou durée' : 'Répétitions', texte('reps', { 'aria-label': lab(e.course ? 'Distance ou durée' : 'Répétitions') })),
        champ('Le client note', liste(Object.entries(NOTE).sort((x, y) => (x[0] === '') - (y[0] === '')), m, (v) => { if ((v || null) === (e.mesure || null)) delete p.mesure; else p.mesure = v || null; refaire(); })),
        champ('RER', nombre('rer', 0, 10, 'RER', true)), champ('Tempo', tempo), champ('Repos', repos), avecCible ? champ(e.course ? 'Chrono cible' : 'Cible', texte('cible', { placeholder: e.course ? '1:30' : '', 'aria-label': lab(e.course ? 'Chrono cible' : 'Cible') })) : null),
      champ('Consigne', texte('consigne', { 'aria-label': lab('Consigne') })),
      der ? h('p', { class: 'ee-der' }, h('strong', {}, 'Dernière fois '), `${Client.resume(der.prescription, der.sets)} (${U.fmtDM(der.date)})${der.note ? `. « ${der.note} »` : ''}`) : null);
  }

  /* Résultats d'une séance faite ou commencée : prescrit, fait, écart de RER */
  function resultats(c, s, L) {
    return [
      h('section', { class: 'carte' },
        kv('État de forme', L.forme ? `${Store.scoreForme(L.forme)} sur 25` : '—'),
        L.forme ? h('p', { class: 'petit doux' }, Store.FORME.map((it) => `${it.q} : ${it.l[L.forme[it.k] - 1].toLowerCase()}`).join(' · ')) : null,
        kv('Douleur', (L.forme && L.forme.douleur) || 'Aucune'), L.forme && (L.forme.zones || []).length ? Douleur.vue(L.forme.zones) : null, kv('RPE de la séance', L.rpe != null ? L.rpe : 'Pas terminée'), L.duree ? kv('Durée', `${L.duree} min`) : null,
        L.commentaire ? kv('Commentaire', L.commentaire) : null),
      s.blocs.map((b) => h('section', { class: 'carte' },
        h('div', { class: 'bloc-tete' }, h('span', { class: 'bloc-lettre' }, b.lettre), h('span', { class: 'bloc-nom' }, b.nom)),
        b.exos.map((p, i) => {
          const x = (L.exos || {})[`${b.lettre}${i + 1}`], faits = x ? x.sets.filter((t) => t.fait) : [], rers = faits.map((t) => t.rer).filter((v) => v != null);
          const moy = rers.length ? rers.reduce((t, v) => t + v, 0) / rers.length : null, d = moy != null && p.rer != null ? Math.round((moy - p.rer) * 10) / 10 : null;
          return h('div', { class: 'res' }, h('div', { class: 'res-nom' }, h('span', { class: 'exo-code' }, `${b.lettre}${i + 1}`), Store.exo(p.exo).nom),
            h('div', { class: 'res-l' }, h('span', { class: 'doux' }, 'Prescrit'), h('span', {}, [`${p.series} × ${p.reps}`, p.cible ? Store.cibleTxt(p).toLowerCase() : null, p.rer != null ? `RER ${p.rer}` : null, p.tempo ? `tempo ${p.tempo}` : null].filter(Boolean).join(' · '))),
            h('div', { class: 'res-l' }, h('span', { class: 'doux' }, 'Fait'), h('strong', {}, faits.length ? Client.resume(p, faits) : 'Pas fait')),
            d ? h('div', { class: 'res-l' }, h('span', { class: 'doux' }, 'Écart'), h('span', {}, `${d > 0 ? '+' : '−'}${U.num(Math.abs(d))} RER en moyenne : ${d > 0 ? 'plus facile' : 'plus dur'} que prévu`)) : null,
            x && x.note ? h('div', { class: 'res-l' }, h('span', { class: 'doux' }, 'Note'), h('span', {}, x.note)) : null);
        }))),
      h('p', { class: 'note' }, 'La séance est commencée : elle ne se modifie plus. Copie-la pour en refaire une.')];
  }

  /* ---------- Suivi d'un client : les mêmes courbes que lui ---------- */
  function ongletSuivi(c, v) {
    /* L'analyse a son propre onglet côté coach */
    const VOLETS = Client.VOLETS.filter(([k]) => k !== 'analyse'), volet = VOLETS.some(([k]) => k === v) ? v : 'carnet';
    return [
      h('nav', { class: 'volets', 'aria-label': 'Suivi' }, VOLETS.map(([k, nom]) => h('a', { href: `#/coach/c/${c.id}/suivi/${k}`, class: volet === k ? 'on' : null }, nom))),
      volet === 'anthropometrie' ? h('section', { class: 'carte mes-choix' }, h('div', { class: 'carte-titre' }, `Mesures proposées à ${c.prenom}`),
        h('div', { class: 'mes-cases' }, Store.MESURES.map((m) => h('label', { class: 'case' }, h('input', { type: 'checkbox', checked: Store.mesuresDe(c).includes(m), onchange: (ev) => {
          const ids = Store.mesuresDe(c).map((x) => x.id).filter((x) => x !== m.id); if (ev.target.checked) ids.push(m.id);
          c.mesures = Store.MESURES.map((x) => x.id).filter((x) => ids.includes(x)); Store.sauverClient(c); redessiner();
        } }), h('span', {}, m.nom))))) : null,
      h('div', { class: 'co-lecture' }, Client.lire(c, volet))];
  }

  /* ---------- Formule : durée, prolongation, versements ---------- */
  function ongletFormule(c, e) {
    const regle = c.paiements.filter((p) => p.paye).reduce((t, p) => t + p.montant, 0);
    const tri = c.paiements.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
    return h('div', { class: 'deux co-formule' },
      h('section', { class: 'carte' },
        h('div', { class: 'carte-titre' }, 'Suivi'),
        h('div', { class: 'suivi-gros' }, e.no ? `Semaine ${e.no} sur ${c.semaines}` : `Début le ${U.fmtDM(c.debut)}`),
        h('div', { class: 'barre' }, h('span', { style: { width: `${(e.no / c.semaines) * 100}%` } })),
        kv('Formule', c.formule), kv('Début', U.fmtDate(c.debut)), kv('Fin', U.fmtDate(e.fin)), kv('Temps restant', restant(c, e)),
        (c.prolongations || []).map((p) => h('div', { class: 'ligne-p' },
          h('div', {}, h('div', {}, `${p.motif}, +${p.semaines} sem.`), h('div', { class: 'petit doux' }, `du ${U.fmtDM(p.debut)} au ${U.fmtDM(U.addDays(p.debut, p.semaines * 7 - 1))}`)),
          petit('Retirer', async () => { if (await U.confirmer(`Retirer cette pause ? Les séances pas encore commencées avancent de ${pluriel(p.semaines, 'semaine')}.`, 'Retirer')) { Store.retirerProlongation(c, p); redessiner(); } }))),
        (() => { const n = Store.semaines(c).filter((d) => (Store.enPause(c, d) || {}).reprise); return n.length ? h('div', { class: 'ligne-p' }, h('div', {}, h('div', {}, `Tes indisponibilités, +${n.length} sem.`), h('div', { class: 'petit doux' }, n.map((d) => `semaine du ${U.fmtDM(d)}`).join(', '))), h('a', { class: 'lien-btn', href: '#/coach/calendrier' }, 'Calendrier')) : null; })(),
        h('div', { class: 'ligne-btn' }, bouton('Prolonger', () => prolonger(c)), bouton('Modifier', () => modifierFormule(c)))),
      h('section', { class: 'carte' },
        h('div', { class: 'carte-titre' }, 'Versements'),
        h('div', { class: 'suivi-gros' }, `${U.euros(regle)} sur ${U.euros(c.total)}`),
        h('div', { class: 'barre' }, h('span', { style: { width: `${c.total ? (regle / c.total) * 100 : 0}%` } })),
        tri.map((p) => h('div', { class: 'ligne-p' },
          h('button', { type: 'button', class: 'vers', onclick: () => versement(c, p) }, h('span', {}, `${p.libelle} · ${U.euros(p.montant)}`), h('span', { class: 'petit doux' + (!p.paye && p.date < e.auj ? ' retard' : '') }, p.paye ? `Payé le ${U.fmtDM(p.date)}` : `${p.date < e.auj ? 'En retard, prévu' : 'Prévu'} le ${U.fmtDM(p.date)}${Store.impayes(c).includes(p) ? '. Séances bloquées.' : p.sansBlocage ? ', sans blocage' : p.limite ? `, blocage après le ${U.fmtDM(p.limite)}` : ''}`)),
          p.paye ? h('span', { class: 'etat faite' }, 'Payé') : bouton('Marquer payé', () => { p.prevu = p.date; p.date = U.today(); p.paye = true; Store.sauverClient(c); redessiner(); U.toast('Versement noté comme payé.'); }))),
        h('div', { class: 'ligne-btn' }, bouton('Ajouter un versement', () => versement(c)))),
      h('section', { class: 'carte' },
        h('div', { class: 'carte-titre' }, 'Accès'),
        h('p', { class: 'texte doux' }, 'Son lien personnel ouvre directement son espace. Si le lien a circulé, crées-en un nouveau : l\'ancien ne marchera plus.'),
        h('div', { class: 'ligne-btn' }, bouton('Copier son lien', () => copier(lienClient(c), 'Lien copié.')),
          bouton('Nouveau lien', async () => { if (await U.confirmer('Créer un nouveau lien ? L\'ancien ne marchera plus.', 'Nouveau lien')) { c.token = U.token(); Store.sauverClient(c); redessiner(); U.toast('Nouveau lien créé.'); } })),
        petit('Supprimer ce client', async () => { if (await U.confirmer(`Supprimer ${nomClient(c)}, son questionnaire, son programme, ses résultats, sa fiche, ses photos et ses vidéos ? C'est définitif.`, 'Supprimer')) { Store.supprimerClient(c.id); aller(''); } })));
  }

  function prolonger(c) {
    const lundis = Store.semaines(c).filter((d) => d >= U.weekStart(U.today()) && !Store.enPause(c, d));
    if (!lundis.length) return U.toast('Le suivi est terminé : change la durée avec « Modifier ».');
    const motif = saisie('Blessure', { list: 'motifs' }), debut = liste(lundis.map((d) => [d, `Semaine du ${U.fmtDM(d)}`]), lundis[1] || lundis[0], () => dire());
    const n = liste([1, 2, 3, 4, 5, 6].map((x) => [String(x), pluriel(x, 'semaine')]), '1', () => dire());
    const effet = h('p', { class: 'texte' });
    const dire = () => {
      const k = Number(n.value), d = Store.aDecaler(c, debut.value).length, fin = Store.finSuivi({ ...c, prolongations: (c.prolongations || []).concat({ debut: debut.value, semaines: k }) });
      effet.textContent = `La fin du suivi passe du ${U.fmtDM(Store.finSuivi(c))} au ${U.fmtDM(fin)}. ${d ? `${pluriel(d, 'séance')} ${d > 1 ? 'reculent' : 'recule'} d'autant.` : 'Aucune séance à décaler.'}`;
    };
    dire();
    const s = U.sheet(`Prolonger le suivi de ${c.prenom}`, h('div', { class: 'formulaire' },
      h('p', { class: 'texte doux' }, 'Pour un arrêt propre à ce client. Tes absences à toi se notent dans « Calendrier ».'), h('datalist', { id: 'motifs' }, ['Blessure', 'Maladie', 'Examens'].map((x) => h('option', { value: x }))),
      champ('Motif', motif, 'Pour toi : le client ne le voit pas.'), champ('Première semaine de pause', debut), champ('Durée de la pause', n), effet,
      h('button', { class: 'btn large', onclick: () => {
        Store.prolonger(c, { debut: debut.value, semaines: Number(n.value), motif: motif.value.trim() || 'Pause' });
        s.fermer(); redessiner(); U.toast('Suivi prolongé.');
      } }, 'Prolonger')));
  }

  function modifierFormule(c) {
    const prenom = saisie(c.prenom), formule = saisie(c.formule), sem = saisie(c.semaines, { inputmode: 'numeric' });
    const s = U.sheet('Modifier', h('div', { class: 'formulaire' }, champ('Prénom', prenom), champ('Formule', formule),
      champ('Durée du suivi, en semaines', sem, 'Seulement les semaines qui comptent. Pour un renouvellement, augmente la durée puis ajoute les versements.'),
      h('button', { class: 'btn large', onclick: () => {
        const n = parseInt(sem.value, 10);
        if (!prenom.value.trim()) { prenom.focus(); return U.toast('Il manque le prénom.'); }
        if (!(n >= 1 && n <= 104)) { sem.focus(); return U.toast('Durée à vérifier.'); }
        c.prenom = prenom.value.trim(); c.formule = formule.value.trim() || c.formule; c.semaines = n; Store.sauverClient(c); s.fermer(); redessiner();
      } }, 'Enregistrer')));
  }

  function versement(c, p) {
    const lib = saisie(p ? p.libelle : 'Versement'), montant = saisie(p ? U.num(p.montant) : 150, { inputmode: 'decimal' }), date = saisie(p ? p.date : U.today(), { type: 'date' }), paye = h('input', { type: 'checkbox', checked: p && p.paye });
    const limite = saisie(p ? p.limite || '' : '', { type: 'date' }), bloquer = h('input', { type: 'checkbox', checked: !(p && p.sansBlocage) });
    const s = U.sheet(p ? 'Modifier le versement' : 'Ajouter un versement', h('div', { class: 'formulaire' },
      champ('Libellé', lib), champ('Montant, en euros', montant), champ('Date', date, 'Date prévue, ou date de paiement s\'il est payé.'), h('label', { class: 'case' }, paye, h('span', {}, 'Payé')),
      h('label', { class: 'case' }, bloquer, h('span', {}, 'Bloquer ses séances si ce versement n\'est pas réglé')),
      champ('Dernier jour avant le blocage', limite, 'Vide : la date prévue. Repousse-la pour lui laisser un délai.'),
      h('button', { class: 'btn large', onclick: () => {
        const m = U.readNum(montant.value);
        if (!(m > 0)) { montant.focus(); return U.toast('Montant à vérifier.'); }
        if (!date.value) { date.focus(); return U.toast('Il manque la date.'); }
        const x = { ...(p || {}), libelle: lib.value.trim() || 'Versement', montant: m, date: date.value, paye: paye.checked };
        if (limite.value && limite.value !== date.value) x.limite = limite.value; else delete x.limite;
        if (bloquer.checked) delete x.sansBlocage; else x.sansBlocage = true;
        if (p) Object.assign(p, x); else c.paiements.push(x);
        Store.sauverClient(c); s.fermer(); redessiner();
      } }, 'Enregistrer'),
      p ? petit('Supprimer ce versement', () => { c.paiements = c.paiements.filter((y) => y !== p); Store.sauverClient(c); s.fermer(); redessiner(); }) : null));
  }

  /* ---------- Bibliothèque ---------- */
  let filtre = { q: '', cat: '' };
  const sansAccent = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const categories = () => [...new Set(CATS.concat(Store.exos().map((e) => e.cat).filter(Boolean)))];
  /* Recherche + catégories + liste ; sert à la bibliothèque et au choix d'un exercice */
  function rechercheExos(rendu, f) {
    const zone = h('div', { class: 'bib' });
    const q = saisie(f.q, { type: 'search', placeholder: 'Chercher un exercice', 'aria-label': 'Chercher un exercice', oninput: () => { f.q = q.value; maj(); } });
    const cats = h('div', { class: 'bib-cats' });
    const maj = () => {
      U.clear(cats).append(...['', ...categories()].map((k) => h('button', { type: 'button', class: 'opt' + (f.cat === k ? ' on' : ''), 'aria-pressed': String(f.cat === k), onclick: () => { f.cat = k; maj(); } }, k || 'Tout')));
      const l = Store.exos().filter((e) => (!f.cat || e.cat === f.cat) && sansAccent(e.nom).includes(sansAccent(f.q.trim())));
      U.clear(zone).append(...(l.length ? l.map(rendu) : [h('p', { class: 'texte doux' }, 'Aucun exercice trouvé.')]));
    };
    maj();
    return [h('div', { class: 'bib-tete' }, q, cats), zone];
  }
  const detailExo = (e) => [e.cat, NOTE[e.mesure || ''] === 'Rien' ? 'rien à noter' : NOTE[e.mesure], U.youtubeId(e.video) ? null : 'sans vidéo'].filter(Boolean).join(' · ');
  function vueBibliotheque() {
    cadre('bibliotheque', 'Bibliothèque', rechercheExos((e) => h('button', { type: 'button', class: 'carte bib-e', onclick: () => ficheExo(e) }, h('strong', {}, e.nom), h('span', { class: 'petit doux' }, detailExo(e))), filtre),
      { sous: pluriel(Store.exos().length, 'exercice'), actions: bouton('Nouvel exercice', () => ficheExo(), '') });
  }
  function choisirExo(choisi) {
    const f = { q: '', cat: '' };
    const s = U.sheet('Choisir un exercice', h('div', {},
      rechercheExos((e) => h('button', { type: 'button', class: 'carte bib-e', onclick: () => { s.fermer(); choisi(e); } }, h('strong', {}, e.nom), h('span', { class: 'petit doux' }, detailExo(e))), f),
      h('button', { type: 'button', class: 'btn ghost large', onclick: () => ficheExo(null, f.q, (e) => { s.fermer(); choisi(e); }) }, 'Créer un exercice')), { large: true });
    s.boite.classList.add('sheet-bib');
  }

  function ficheExo(e, nomPropose, apres) {
    const x = e ? { ...e } : { id: 'e' + U.uid(), nom: nomPropose || '', video: '', mesure: 'kg', cat: filtre.cat || 'Force' };
    const nom = saisie(x.nom), cat = saisie(x.cat, { list: 'cats' }), video = saisie(x.video ? (U.youtubeId(x.video) === x.video ? `https://youtu.be/${x.video}` : x.video) : '', { placeholder: 'https://youtu.be/…', inputmode: 'url', oninput: () => apercu() });
    const vu = h('div', { class: 'fx-video' }), opts = h('div', { class: 'fx-opts' });
    let montre = null;
    const apercu = () => {
      const id = U.youtubeId(video.value);
      if (id && id === montre) return;
      montre = id; U.clear(vu);
      if (id) vu.append(U.videoFrame(id)); else if (video.value.trim()) vu.append(h('p', { class: 'q-err' }, 'Ce lien ne ressemble pas à une vidéo YouTube.'));
    };
    const cocher = (cle, texte, sur) => h('label', { class: 'case' }, h('input', { type: 'checkbox', checked: !!sur(), onchange: (ev) => { if (cle === 'aideCharge') { if (ev.target.checked) x.aideCharge = 'Lest'; else delete x.aideCharge; } else if (ev.target.checked) x[cle] = true; else delete x[cle]; } }), h('span', {}, texte));
    const majOpts = () => U.clear(opts).append(...[
      x.mesure === 'kg' ? cocher('aideCharge', 'Lest : on note les kilos ajoutés au poids du corps', () => x.aideCharge === 'Lest') : null,
      x.mesure !== 'kg' ? cocher('course', 'Course : on compare à distance ou durée égale', () => x.course) : null,
      x.mesure === 'temps' ? cocher('long', 'Saisie en minutes et secondes', () => x.long) : null].filter(Boolean));
    apercu(); majOpts();
    const usage = e ? Store.usageExo(e.id) : 0;
    const s = U.sheet(e ? 'Modifier l\'exercice' : 'Nouvel exercice', h('div', { class: 'formulaire' },
      champ('Nom', nom), h('datalist', { id: 'cats' }, categories().map((k) => h('option', { value: k }))), champ('Catégorie', cat),
      champ('Lien YouTube', video, 'La vidéo se lit dans l\'application.'), vu,
      champ('Le client note', liste([['kg', NOTE.kg], ['temps', NOTE.temps], ['m', NOTE.m], ['km', NOTE.km], ['', NOTE['']]], x.mesure || '', (v) => { x.mesure = v || null; if (v === 'kg') { delete x.course; delete x.long; } else delete x.aideCharge; if (v !== 'temps') delete x.long; majOpts(); }), 'Tu peux le changer dans chaque séance.'), opts,
      h('button', { class: 'btn large', onclick: () => {
        if (!nom.value.trim()) { nom.focus(); return U.toast('Il manque le nom.'); }
        const id = U.youtubeId(video.value);
        if (video.value.trim() && !id) { video.focus(); return U.toast('Lien YouTube à vérifier.'); }
        x.nom = nom.value.trim(); x.cat = cat.value.trim() || 'Autre'; x.video = id || '';
        Store.sauverExo(x); s.fermer();
        if (apres) apres(x); else { redessiner(); U.toast('Exercice enregistré.'); }
      } }, 'Enregistrer'),
      e ? (usage ? h('p', { class: 'note' }, `Utilisé dans ${pluriel(usage, 'séance')} : il ne peut pas être supprimé. Tes changements s'appliquent partout.`)
        : petit('Supprimer cet exercice', async () => { if (await U.confirmer(`Supprimer « ${e.nom} » ?`, 'Supprimer')) { Store.supprimerExo(e.id); s.fermer(); redessiner(); } })) : null));
  }

  /* ---------- Demandes ---------- */
  /* Promesse du questionnaire : réponses supprimées sous 3 mois si on ne travaille pas ensemble */
  const perimee = (d) => !d.client && U.diffDays(U.iso(new Date(d.date)), U.today()) >= 80;
  const etatDemande = (d) => (d.client ? ['faite', 'Client'] : perimee(d) ? ['fort', 'À supprimer'] : d.rdv ? ['encours', 'Rendez-vous pris'] : ['retard', 'Sans rendez-vous']);
  const recue = (d) => U.fmtDay(U.iso(new Date(d.date)));
  function vueDemandes(id) {
    const d = id && Store.demandes().find((x) => x.id === id);
    if (d) return vueDemande(d);
    const l = Store.demandes();
    cadre('demandes', 'Demandes', l.length ? h('div', { class: 'liste' }, l.map((x) => h('a', { class: 'carte dem', href: `#/coach/demandes/${x.id}` },
      h('div', {}, h('strong', {}, `${x.reponses.prenom} ${x.reponses.nom}`), h('div', { class: 'petit doux' }, [x.reponses.sport, x.reponses.poste, x.reponses.niveau].filter(Boolean).join(' · ')), h('div', { class: 'dem-obj' }, x.reponses.objectif)),
      h('div', { class: 'dem-d' }, h('span', { class: 'petit doux' }, recue(x)), h('span', { class: 'etat ' + etatDemande(x)[0] }, etatDemande(x)[1])))))
      : h('p', { class: 'texte' }, 'Aucune demande pour le moment.'), { sous: 'Les réponses au questionnaire en ligne. Sans suite, elles sont à supprimer sous 3 mois.' });
  }
  const lignesReponses = (r) => Demande.lire(r).map((b) => h('section', { class: 'carte' }, h('div', { class: 'recap-rub' }, b.nom),
    b.lignes.map((l) => h('div', { class: 'recap-ligne' }, h('span', { class: 'recap-q' }, l.q), h('span', { class: 'recap-r' + (l.vide ? ' vide' : '') }, l.v)))));
  function vueDemande(d) {
    const r = d.reponses, tel = String(r.tel || '').replace(/\D/g, '').replace(/^0/, '33'), c = d.client && Store.client(d.client);
    cadre('demandes', `${r.prenom} ${r.nom}`, lignesReponses(r),
    { retour: ['/demandes', 'Demandes'], sous: `Reçue ${recue(d)} · ${d.rdv ? 'rendez-vous pris' : 'sans rendez-vous'}`,
      actions: [h('a', { class: 'btn ghost', href: `https://wa.me/${tel}`, target: '_blank', rel: 'noopener' }, 'WhatsApp'),
        bouton('Supprimer', async () => { if (await U.confirmer('Supprimer cette demande et toutes ses réponses ? C\'est définitif.', 'Supprimer')) { Store.supprimerDemande(d.id); aller('demandes'); } }),
        c ? h('a', { class: 'btn', href: `#/coach/c/${c.id}` }, 'Voir le client') : [Store.clients().length ? bouton('Rattacher à un client', () => choisirClient(d)) : null, bouton('Créer son espace', () => nouveauClient(d), '')]] });
  }

  /* ---------- Finances ---------- */
  function vueFinances() {
    const auj = U.today(), mois = auj.slice(0, 7), tous = Store.clients().flatMap((c) => c.paiements.map((p) => ({ c, p })));
    const somme = (l) => U.euros(l.reduce((t, x) => t + x.p.montant, 0)), du = tous.filter((x) => !x.p.paye);
    const chiffre = (nom, v, fort) => h('div', { class: 'carte chiffre' + (fort ? ' fort' : '') }, h('span', { class: 'petit doux' }, nom), h('strong', {}, v));
    const retard = du.filter((x) => x.p.date < auj);
    const parMois = {};
    tous.slice().sort((a, b) => (a.p.date < b.p.date ? -1 : 1)).forEach((x) => { (parMois[x.p.date.slice(0, 7)] = parMois[x.p.date.slice(0, 7)] || []).push(x); });
    cadre('finances', 'Finances', [
      h('div', { class: 'chiffres' }, chiffre(`Encaissé en ${U.MOIS[U.parse(auj).getMonth()]}`, somme(tous.filter((x) => x.p.paye && x.p.date.startsWith(mois)))),
        chiffre('Prévu dans les 30 jours', somme(du.filter((x) => x.p.date >= auj && x.p.date <= U.addDays(auj, 30)))), chiffre('En retard', somme(retard), retard.length), chiffre('Reste à encaisser', somme(du))),
      h('section', { class: 'carte' }, h('div', { class: 'carte-titre' }, 'Suivis'),
        h('div', { class: 'fin-t' }, h('div', { class: 'fin-l tete' }, ['Client', 'Temps restant', 'Fin du suivi', 'Réglé'].map((t) => h('span', {}, t))),
          Store.clients().map((c) => { const e = etat(c); return h('a', { class: 'fin-l', href: `#/coach/c/${c.id}/formule` }, h('strong', {}, nomClient(c)), h('span', {}, restant(c, e)), h('span', {}, U.fmtDM(e.fin)),
            h('span', {}, `${U.euros(c.paiements.filter((p) => p.paye).reduce((t, p) => t + p.montant, 0))} sur ${U.euros(c.total)}`)); }))),
      h('section', { class: 'carte' }, h('div', { class: 'carte-titre' }, 'Versements, mois par mois'),
        Object.entries(parMois).map(([m, l]) => h('div', { class: 'fin-mois' }, h('div', { class: 'fin-mt' }, h('span', {}, `${U.MOIS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`), h('span', {}, somme(l))),
          l.map(({ c, p }) => h('a', { class: 'ligne-p', href: `#/coach/c/${c.id}/formule` }, h('div', {}, h('div', {}, nomClient(c)), h('div', { class: 'petit doux' }, `${p.libelle}, le ${U.fmtDM(p.date)}`)),
            h('div', { class: 'ligne-p-d' }, h('strong', {}, U.euros(p.montant)), h('span', { class: 'etat ' + (p.paye ? 'faite' : p.date < auj ? 'retard' : 'afaire') }, p.paye ? 'Payé' : p.date < auj ? 'En retard' : 'À venir')))))))],
    { sous: 'Le sur-mesure seulement. Ton livre des recettes reste la référence.' });
  }

  /* ---------- Calendrier : les semaines où l'entraîneur n'est pas là ---------- */
  let moisVus = 6;
  function vueCalendrier() {
    const cette = U.weekStart(U.today()), abs = Store.indispos(), mois = [];
    const debut = `${cette.slice(0, 7)}-01`;
    for (let d = U.weekStart(debut) < debut ? U.addDays(U.weekStart(debut), 7) : debut; mois.length <= moisVus; d = U.addDays(d, 7)) {
      const m = d.slice(0, 7); if (!mois.length || mois[mois.length - 1].m !== m) mois.push({ m, l: [] }); mois[mois.length - 1].l.push(d);
    }
    mois.length = moisVus;
    const basculer = async (l) => {
      const oui = !abs.includes(l), pris = oui ? [] : Store.repriseCommencee(l);
      if (pris.length) return U.toast(`${pris.map((c) => c.prenom).join(', ')} : la semaine reprise est déjà commencée.`);
      if (oui && l === cette && Store.suivisLe(l).length && !await U.confirmer('C\'est la semaine en cours. Les séances pas encore commencées reculent d\'une semaine, et tes clients voient à la place celles de la semaine dernière.', 'Je suis indisponible')) return;
      Store.setIndispo(l, oui); redessiner();
      const n = Store.suivisLe(l).length;
      U.toast(oui ? `Indisponible la semaine du ${U.fmtDM(l)}.${n ? ` Semaine d'avant reprise chez ${pluriel(n, 'client')}.` : ''}` : `Disponible la semaine du ${U.fmtDM(l)}.`);
    };
    const effets = Store.clients().map((c) => ({ c, l: Store.semaines(c).filter((d) => d >= cette && (Store.enPause(c, d) || {}).reprise) })).filter((x) => x.l.length);
    cadre('calendrier', 'Calendrier', [
      h('p', { class: 'texte' }, 'Touche une semaine où tu es indisponible. Tes clients refont leur semaine d\'avant à l\'identique, et cette semaine ne compte pas dans leur suivi.'),
      h('div', { class: 'cd' }, mois.map(({ m, l }) => h('section', { class: 'carte' }, h('h2', { class: 'fi-t' }, `${U.MOIS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`),
        h('div', { class: 'cd-j', 'aria-hidden': 'true' }, [1, 2, 3, 4, 5, 6, 0].map((j) => h('span', {}, U.JOURS[j].slice(0, 1).toUpperCase()))),
        l.map((d) => { const on = abs.includes(d), passe = d < cette;
          return h('button', { type: 'button', class: 'cd-s' + (on ? ' on' : '') + (d === cette ? ' ici' : ''), disabled: passe, 'aria-pressed': String(on), 'aria-label': `Semaine du ${U.fmtLong(d)}, ${on ? 'indisponible' : 'disponible'}`, onclick: () => basculer(d) },
            Array.from({ length: 7 }, (_, i) => { const j = U.addDays(d, i); return h('span', { class: j.slice(0, 7) !== m ? 'hors' : null }, U.parse(j).getDate()); })); })))),
      petit('Voir plus de mois', () => { moisVus += 6; redessiner(); }),
      effets.length ? h('section', { class: 'carte cd-e' }, h('div', { class: 'carte-titre' }, 'Chez tes clients'), effets.map(({ c, l }) => h('a', { class: 'ligne-p', href: `#/coach/c/${c.id}` },
        h('div', {}, h('div', {}, nomClient(c)), h('div', { class: 'petit doux' }, l.map((d) => { const n = Store.seancesSemaine(c.id, d).filter((s) => s.repris && !s.brouillon).length; return `Semaine du ${U.fmtDM(d)} : ${n ? `${pluriel(n, 'séance')} ${n > 1 ? 'reprises' : 'reprise'}` : d === c.debut ? 'son suivi commencera la semaine d\'après' : 'rien à reprendre, la semaine d\'avant n\'est pas publiée'}`; }).join('. '))),
        h('span', { class: 'petit' }, `Fin le ${U.fmtDM(Store.finSuivi(c))}`)))) : null],
    { sous: 'Pour toi seulement : tes clients ne voient pas tes absences.' });
  }

  window.Coach = {
    lireRepos,
    outils: { champ, saisie, liste, petit, bouton, redessiner },
    mount(el, r, surPlace) {
      racine = el;
      const y = window.scrollY;
      if (r[0] !== 'c' || r[1] !== vueClient.vu) vueClient.vu = null;
      if (r[0] === 'demandes') vueDemandes(r[1]);
      else if (r[0] === 'bibliotheque') vueBibliotheque();
      else if (r[0] === 'finances') vueFinances();
      else if (r[0] === 'calendrier') vueCalendrier();
      else if (r[0] === 'c' && Store.client(r[1])) {
        const c = Store.client(r[1]), s = r[2] === 's' && Store.seance(c.id, r[3]);
        if (r[2] === 'mesure') { const m = Analyse.mesure(c, r[3]); cadre('', m.titre, m.contenu, { retour: [`/c/${c.id}/analyse`, `Analyse de ${c.prenom}`], actions: m.actions }); } else if (s) vueSeance(c, s); else { if (!surPlace && !vueClient.vu) window.scrollTo(0, 0); vueClient(c, ['analyse', 'suivi', 'formule'].includes(r[2]) ? r[2] : '', r[3]); if (!surPlace && r[2]) window.scrollTo(0, 0); if (surPlace) window.scrollTo(0, y); return; }
      } else vueClients();
      window.scrollTo(0, surPlace ? y : 0);
    },
  };
})();
