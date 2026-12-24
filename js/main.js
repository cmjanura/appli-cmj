/* Aiguillage des pages :
   #/demande          la demande en ligne (questionnaire puis Calendly), le lien mis sur le site
   #/coach            le côté coach (protégé par un code en ligne)
   #/confidentialite  la politique de confidentialité
   #/c/<lien>         l'espace d'un client (son lien personnel, gardé sur son téléphone)
   #/                 maquette : sommaire de la démo ; en ligne : renvoie vers le lien gardé */
(function () {
  const { h } = U;
  const app = document.getElementById('app');
  const MON_LIEN = 'cmj-mon-lien';
  const demo = !(window.CMJ_CONFIG || {}).api;

  Store.load();

  /* En ligne : on ouvre d'abord les données, puis la page demandée. Un changement de page pendant l'attente annule la première. */
  let tour = 0, dernier = 0;
  const parties = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  async function routeEnLigne(parts, surPlace) {
    const moi = ++tour, encore = () => moi === tour;
    if (parts[0] === 'coach') {
      if (!Store.sessionCoach()) return Acces.connexion(app, () => route());
      if (!Store.estPret('coach')) {
        Acces.attente(app, 'Chargement de tes clients…');
        try { const r = await Store.ouvrirCoach(); dernier = Date.now(); if (r.provisoire && encore()) return Acces.code(app, () => route(), null, true); }
        catch (e) { if (!encore()) return; if (/Session expirée/.test(e.message)) { Store.oublierSession(); return Acces.connexion(app, () => route(), 'Ta session est terminée. Reconnecte-toi.'); } return Acces.panne(app, e.message, () => route()); }
        if (!encore()) return;
      }
      if (parts[1] === 'code') return Acces.code(app, () => { location.hash = '#/coach'; });
      return Coach.mount(app, parts.slice(1), surPlace);
    }
    const token = parts[1];
    if (!Store.estPret('client', token)) {
      Acces.attente(app);
      let copie;
      try { copie = await Store.ouvrirClient(token); dernier = copie ? 0 : Date.now(); }
      catch (e) { if (!encore()) return; if (/Lien inconnu/.test(e.message)) { Store.oublierClient(token); localStorage.removeItem(MON_LIEN); return collerLien(true); } return Acces.panne(app, e.message, () => route()); }
      if (!encore()) return;
      if (!Store.sessionCoach()) localStorage.setItem(MON_LIEN, token);
      Medias.envoyer();
      if (copie) setTimeout(actualiser, 50);
    }
    return Client.mount(app, Store.clientParToken(token), parts.slice(2));
  }
  /* Nouveautés du serveur : à l'ouverture, au retour dans l'appli, puis toutes les 90 secondes. Jamais pendant une saisie. */
  const libre = () => { const p = parties(), a = document.activeElement; return !document.querySelector('.fond') && !(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) && !['s', 'mesure', 'questionnaire', 'code'].some((x) => p.slice(1).includes(x)); };
  async function actualiser() {
    if (!Store.enLigne || !Store.role() || document.visibilityState !== 'visible' || !libre()) return;
    dernier = Date.now();
    try { if (await Store.tirer(libre)) { const y = window.scrollY; await route(true); window.scrollTo(0, y); } } catch (e) { if (/Session expirée|Lien inconnu/.test(e.message)) perdu(); }
  }
  function perdu() {
    if (Store.role() === 'coach') { Store.oublierSession(); route(); return; }
    const t = parties()[1]; if (t) Store.oublierClient(t); localStorage.removeItem(MON_LIEN); collerLien(true);
  }

  function route(surPlace) {
    if (window.Client) Client.quitter();
    document.querySelectorAll('.fond').forEach((f) => f.remove());
    const parts = parties();

    if (parts[0] === 'demande') { tour++; return Demande.mount(app); }
    if (parts[0] === 'confidentialite') { tour++; return Acces.confidentialite(app); }
    if (!demo && (parts[0] === 'coach' || (parts[0] === 'c' && parts[1]))) return routeEnLigne(parts, surPlace === true);
    if (parts[0] === 'coach') return Coach.mount(app, parts.slice(1));
    if (parts[0] === 'c' && parts[1]) {
      const c = Store.clientParToken(parts[1]);
      if (!c) return collerLien(true);
      localStorage.setItem(MON_LIEN, parts[1]);
      return Client.mount(app, c, parts.slice(2));
    }
    if (demo) return sommaire();
    const mien = localStorage.getItem(MON_LIEN);
    if (mien) { location.replace('#/c/' + mien); return; }
    return collerLien(false);
  }

  /* Ouvert depuis l'écran d'accueil sans lien gardé : on demande de coller le lien reçu */
  function collerLien(inconnu) {
    document.title = 'Matthieu Janura Coaching';
    const champ = h('input', { class: 'input', placeholder: 'Colle ton lien ici', autocomplete: 'off', 'aria-label': 'Ton lien personnel' });
    const ouvrir = () => {
      const m = champ.value.match(/#\/c\/([A-Za-z0-9]+)/) || champ.value.trim().match(/^([A-Za-z0-9]{10,})$/);
      if (!m) { U.toast('Ce lien ne semble pas complet.'); return; }
      location.hash = '#/c/' + m[1];
    };
    U.clear(app).append(h('div', { class: 'seul' },
      h('img', { src: 'img/logo-horizontal.svg', alt: 'Matthieu Janura Coaching', class: 'seul-logo' }),
      h('section', { class: 'carte' },
        h('h1', { class: 'dm-etape' }, inconnu ? 'Ce lien ne fonctionne plus.' : 'Ton espace'),
        h('p', { class: 'texte' }, 'Colle le lien personnel que je t\'ai envoyé sur WhatsApp.'),
        champ,
        h('button', { class: 'btn large', onclick: ouvrir }, 'Ouvrir mon espace'))));
  }

  /* Maquette seulement */
  function sommaire() {
    document.title = 'Maquette · application CMJ';
    const c = Store.data().clients[0];
    U.clear(app).append(h('div', { class: 'seul large' },
      h('img', { src: 'img/logo-horizontal.svg', alt: 'Matthieu Janura Coaching', class: 'seul-logo' }),
      h('h1', { class: 'dm-titre' }, 'Maquette de l\'application'),
      h('p', { class: 'texte doux' }, 'Données fictives, gardées dans ce navigateur. Rien n\'est envoyé.'),
      h('div', { class: 'sommaire' },
        h('a', { class: 'carte som', href: '#/demande' },
          h('div', { class: 'carte-titre' }, 'Côté joueur : la demande en ligne'),
          h('p', { class: 'texte doux' }, 'Ce que voit un joueur qui clique sur le sur-mesure : le questionnaire, puis Calendly.')),
        h('a', { class: 'carte som', href: '#/c/' + c.token },
          h('div', { class: 'carte-titre' }, 'Côté joueur : son espace'),
          h('p', { class: 'texte doux' }, `${c.code}, fictif : 3 semaines faites, une semaine reprise à venir. Séances, carnet, métronome, vidéos, mesures, analyse et fiche à télécharger.`)),
        h('a', { class: 'carte som', href: '#/coach' },
          h('div', { class: 'carte-titre' }, 'Côté entraîneur'),
          h('p', { class: 'texte doux' }, 'Ce que tu vois, toi : clients, analyse et mesure des angles, programmes, bibliothèque, demandes et finances.'))),
      h('button', { class: 'lien-btn', onclick: async () => { if (await U.confirmer('Effacer tout ce que tu as saisi dans la maquette, côté client et côté coach ?', 'Remettre à zéro')) { Store.reset(); U.toast('Démo remise à zéro.'); } } }, 'Remettre la démo à zéro')));
  }

  window.addEventListener('hashchange', () => { route(); if (!demo && Date.now() - dernier > 20000) setTimeout(actualiser, 400); });
  if (!demo) {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') Store.pousser(); else if (Date.now() - dernier > 20000) actualiser(); });
    window.addEventListener('pagehide', () => Store.pousser());
    window.addEventListener('cmj-acces', perdu);
    window.addEventListener('online', () => { actualiser(); Medias.envoyer(); });
    setInterval(() => { if (Date.now() - dernier > 80000) actualiser(); }, 90000);
  }
  /* Deux onglets ouverts (le coach et l'espace d'un client) : chacun relit ce que l'autre vient d'enregistrer */
  window.addEventListener('storage', (e) => {
    if (e.key !== Store.CLE || !e.newValue) return;
    /* Deux versions de l'appli ouvertes en même temps : la plus ancienne se recharge, la plus récente ne touche à rien */
    const v = JSON.parse(e.newValue).version;
    if (v > Store.VERSION) { location.reload(); return; }
    if (v < Store.VERSION) return;
    Store.load();
    if (/^#\/(c|coach)(\/|$)/.test(location.hash)) route();
  });
  route();

  /* Nouvelle version : sur l'écran d'accueil, l'iPhone garde l'ancienne page ouverte des jours entiers. On vérifie au retour dans l'appli
     et toutes les 10 minutes, puis la page se recharge seule, jamais pendant une saisie, une séance ou un envoi. */
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    const deja = !!navigator.serviceWorker.controller; let neuve = false, vue = Date.now(), reg = null;
    const recharger = () => { if (neuve && libre() && !Medias.occupe() && !/^#\/demande/.test(location.hash)) { neuve = false; location.reload(); } };
    const verifier = () => { if (reg && !neuve) { vue = Date.now(); reg.update().catch(() => {}); } recharger(); };
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (deja) { neuve = true; recharger(); } });
    navigator.serviceWorker.register('sw.js').then((r) => { reg = r; }).catch(() => {});
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') verifier(); });
    window.addEventListener('hashchange', () => setTimeout(recharger, 50));
    setInterval(() => { if (neuve || Date.now() - vue > 600000) verifier(); }, 30000);
  }
})();
