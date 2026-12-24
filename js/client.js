/* Espace client : ses séances de musculation et de course (état de forme avant, kg ou temps par série, RER, RPE après),
   son suivi (carnet, anthropométrie, forme et RPE) et sa formule (durée, paiements).
   On y entre par un lien personnel, comme les joueuses du F-18. */
(function () {
  const { h } = U;
  let racine, C, vue = 'seances', lundiVu = null, jourVu = null, jourSem = null, sens = 0, volet = 'carnet', lundiMes = null, lecture = false;

  const lien = (suite) => `#/c/${C.token}${suite ? '/' + suite : ''}`;

  /* ---------- Affichage des charges et des séries ---------- */
  const fmtCharge = (e, kg) => {
    if (kg == null) return '—';
    if (e.aideCharge === 'Lest') return kg ? `+${U.num(kg)} kg` : 'poids du corps';
    return `${U.num(kg)} kg`;
  };
  const nomCarnet = (p) => { const e = Store.exo(p.exo); return e.course ? `${e.nom} · ${p.reps}` : e.nom; };
  /* Meilleur temps : le plus court en course, le plus long sinon (gainage tenu) */
  const topTemps = (e, sets) => sets.reduce((m, x) => (x.temps != null && (m == null || (e.course ? x.temps < m : x.temps > m)) ? x.temps : m), null);
  /* Distances, en mètres ou en kilomètres */
  const DIST = { m: 'm', km: 'km' };
  const topDist = (m, sets) => sets.reduce((t, x) => (x[m] != null && (t == null || x[m] > t) ? x[m] : t), null);
  /* La valeur qui résume une séance pour un exercice : charge la plus lourde, meilleur temps ou plus longue distance */
  const meilleure = (m, e, sets) => (m === 'temps' ? topTemps(e, sets) : DIST[m] ? topDist(m, sets) : sets.reduce((t, x) => (x.charge != null && (t == null || x.charge > t) ? x.charge : t), null));
  const dire = (m, e, v) => (m === 'temps' ? U.temps(v) : DIST[m] ? `${U.num(v)} ${m}` : fmtCharge(e, v));
  /* En course, un temps plus court est un progrès ; partout ailleurs, plus haut c'est mieux */
  const progres = (m, e, d) => (m === 'temps' && e.course ? d < 0 : d > 0);
  const top = (sets) => sets.reduce((m, x) => (!m || (x.charge || 0) > (m.charge || 0) || ((x.charge || 0) === (m.charge || 0) && (x.reps || 0) > (m.reps || 0)) ? x : m), null);
  function resume(e, sets, p) {
    const avecCharge = sets.some((x) => x.charge != null);
    if (p && Store.mesureExo(p) === 'temps' && sets.some((x) => x.temps != null)) {
      const courts = sets.every((x) => x.temps == null || x.temps < 60);
      return `${sets.length} × ${p.reps} · ${sets.map((x) => (courts && x.temps != null ? U.num(x.temps) : U.temps(x.temps))).join(' / ')}${courts ? ' s' : ''}`;
    }
    const md = p && Store.mesureExo(p);
    if (DIST[md] && sets.some((x) => x[md] != null)) return `${sets.length} × ${p.reps} · ${sets.map((x) => (x[md] != null ? U.num(x[md]) : '—')).join(' / ')} ${md}`;
    if (p && repsNumeriques(p.reps) == null) return `${sets.length} × ${p.reps}${avecCharge ? ' · ' + sets.map((x) => fmtCharge(e, x.charge)).join(' / ') : ''}`;
    const memes = sets.every((x) => x.charge === sets[0].charge && x.reps === sets[0].reps);
    let txt;
    if (memes) txt = `${sets.length} × ${sets[0].reps != null ? sets[0].reps : '—'}${avecCharge ? ' à ' + fmtCharge(e, sets[0].charge) : ''}`;
    else txt = sets.map((x) => `${avecCharge ? fmtCharge(e, x.charge) + ' × ' : ''}${x.reps != null ? x.reps : '—'}`).join(', ');
    const rers = sets.map((x) => x.rer).filter((x) => x != null);
    if (rers.length) txt += ` · RER ${rers.join(' / ')}`;
    return txt;
  }

  /* ---------- Cadre commun ---------- */
  function onglets() {
    const t = [['seances', 'Séances', ''], ['suivi', 'Suivi', 'suivi'], ['formule', 'Ma formule', 'formule']];
    return h('nav', { class: 'tabs', 'aria-label': 'Menu' },
      t.map(([k, nom, s]) => h('a', { href: lien(s), class: vue === k ? 'on' : null, 'aria-current': vue === k ? 'page' : null }, nom, k === 'suivi' ? pastille() : null)));
  }

  /* ---------- Rappel : ses vidéos de tests d'abord ----------
     Tant que sa fiche n'est pas partagée et qu'il manque des tests : un point sur « Suivi » et sur « Analyse », et une carte en haut des séances. */
  let tests = null;   /* { id, faits, enRoute, total } : le dernier compte connu */
  const manque = () => (tests && tests.id === C.id && !(Store.fiche(C.id) || {}).partagee && tests.faits < tests.total ? tests : null);
  const pastille = () => h('span', { class: 'pastille', 'data-rappel': 'point', hidden: !manque() }, h('span', { class: 'cache' }, ', vidéos de tests à envoyer'));
  function rappel(ici) {
    const titre = h('div', { class: 'carte-titre' }), txt = h('p', { class: 'texte' }), part = h('span', {}), nb = h('p', { class: 'petit prio-nb' });
    const el = h('section', { class: 'carte prio', 'data-rappel': 'carte', hidden: true }, titre, txt, h('div', { class: 'barre', 'aria-hidden': 'true' }, part), nb,
      ici ? null : h('a', { class: 'btn', href: lien('suivi/analyse') }, 'Importer mes vidéos'));
    el.maj = () => {
      const t = manque(); el.hidden = !t; if (!t) return;
      const partent = t.faits + t.enRoute >= t.total;
      titre.textContent = partent ? 'Tes vidéos sont en route.' : 'À faire en priorité : tes vidéos de tests';
      txt.textContent = partent ? 'Tu as tout filmé. Garde l\'application ouverte jusqu\'à la fin de l\'envoi.' : `J'en ai besoin pour ${Store.programme(C.id).length ? 'adapter' : 'construire'} ton programme.${ici ? ' Fais-le en plusieurs fois si tu veux.' : ''}`;
      nb.textContent = `${t.faits} ${t.faits > 1 ? 'tests envoyés' : 'test envoyé'} sur ${t.total}${t.enRoute && !partent ? `, ${t.enRoute} en cours d'envoi` : ''}`;
      part.style.width = `${(t.faits / t.total) * 100}%`;
    };
    el.maj();
    return el;
  }
  async function compterTests() {
    const c = C, t = await Medias.bilan(c).catch(() => null);
    if (!t || C !== c) return;
    tests = { id: c.id, ...t };
    racine.querySelectorAll('[data-rappel]').forEach((x) => { if (x.maj) x.maj(); else x.hidden = !manque(); });
  }

  /* Balayage du doigt : vers la gauche, on avance ; vers la droite, on recule. Les bords de l'écran restent au geste « retour » de l'iPhone. */
  function balayer(el, faire) {
    let d = null;
    el.addEventListener('touchstart', (e) => { const t = e.touches[0]; d = e.touches.length === 1 && t.clientX > 24 && t.clientX < window.innerWidth - 24 ? { x: t.clientX, y: t.clientY, t: Date.now() } : null; }, { passive: true });
    el.addEventListener('touchcancel', () => { d = null; });
    el.addEventListener('touchend', (e) => {
      if (!d || e.touches.length) return;
      const t = e.changedTouches[0], x = t.clientX - d.x, y = t.clientY - d.y, ok = Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.5 && Date.now() - d.t < 800;
      d = null; if (ok) faire(x < 0 ? 1 : -1);
    });
  }
  const bout = (n, debut, fin) => U.toast(n < 0 ? `Ton suivi commence le ${U.fmtLong(debut)}.` : `Ton suivi se termine le ${U.fmtLong(fin)}.`);
  function cadre(titre, contenu) {
    U.clear(racine).append(h('div', { class: 'cl' },
      h('header', { class: 'cl-tete' },
        h('img', { class: 'cl-logo', src: 'img/symbole-blanc.svg', alt: 'Matthieu Janura Coaching' }),
        h('div', { class: 'cl-noms' }, h('div', { class: 'cl-bonjour' }, `Bonjour ${C.prenom}`), h('h1', { class: 'cl-titre' }, titre)),
        onglets()),
      h('main', { class: 'cl-corps' }, contenu)));
    const corps = racine.querySelector('.cl-corps');
    if (sens && corps.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) corps.animate([{ transform: `translateX(${sens * 28}px)`, opacity: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 170, easing: 'ease-out' });
    sens = 0;
    Medias.suivre(corps, compterTests); compterTests();
    return corps;
  }

  /* ---------- Séances de la semaine ---------- */
  function vueSeances() {
    const auj = U.today();
    const prog = Store.programme(C.id);
    if (!prog.length) return cadre('Tes séances', [installer(), bloque(), rappel(), h('p', { class: 'texte doux' }, 'Ton programme arrive bientôt.')]);
    if (!lundiVu) lundiVu = U.weekStart(auj);
    const premier = U.weekStart(prog[0].date), fin = [Store.finSuivi(C), U.addDays(U.weekStart(prog[prog.length - 1].date), 6)].sort()[1], dernier = U.weekStart(fin);
    if (lundiVu < premier) lundiVu = premier;
    if (lundiVu > dernier) lundiVu = dernier;
    const finSem = U.addDays(lundiVu, 7);
    const semaine = prog.filter((s) => s.date >= lundiVu && s.date < finSem);
    const changer = (n) => { const l = U.addDays(lundiVu, 7 * n); if (l < premier || l > dernier) return bout(n, premier, fin); lundiVu = l; jourSem = null; sens = n; vueSeances(); };
    if (jourSem && (jourSem < lundiVu || jourSem >= finSem)) jourSem = null;
    /* La petite flèche sous les jours ouvre le mois entier, et le referme sur la semaine du jour choisi */
    const fleche = (ouvert, faire) => h('button', { type: 'button', class: 'mois-btn' + (ouvert ? ' ouvert' : ''), id: 'mois-btn', 'aria-expanded': String(ouvert), 'aria-label': ouvert ? 'Revenir à la semaine' : 'Voir le mois entier', onclick: () => { faire(); vueSeances(); document.getElementById('mois-btn').focus({ preventScroll: true }); } }, h('span', { 'aria-hidden': 'true' }));
    if (jourVu) return vueMois(prog, premier, fin, auj, fleche);

    const nav = h('div', { class: 'sem-nav' },
      h('button', { class: 'btn-ico', 'aria-label': 'Semaine précédente', disabled: lundiVu <= premier, onclick: () => changer(-1) }, '‹'),
      h('div', { class: 'sem-titre' },
        h('div', { class: 'sem-num' }, semaine.length ? `Semaine ${semaine[0].semaine}` : 'Pas de séance'),
        h('div', { class: 'sem-dates' }, `du ${U.fmtDM(lundiVu)} au ${U.fmtDM(U.addDays(lundiVu, 6))}`)),
      h('button', { class: 'btn-ico', 'aria-label': 'Semaine suivante', disabled: lundiVu >= dernier, onclick: () => changer(1) }, '›'));

    const jours = h('div', { class: 'jours' }, Array.from({ length: 7 }, (_, i) => {
      const d = U.addDays(lundiVu, i), du = semaine.filter((s) => s.date === d);
      const faite = du.length && du.every((s) => (Store.log(C.id, s.id) || {}).fini);
      return h('button', { type: 'button', class: 'jour js' + (d === auj ? ' auj' : '') + (du.length ? ' a-seance' : '') + (faite ? ' faite' : '') + (d === jourSem ? ' vu' : ''), 'aria-pressed': String(d === jourSem), 'data-j': d,
        'aria-label': `${U.fmtLong(d)}${du.length ? `, ${du.map((s) => s.nom).join(' et ')}${faite ? ', faite' : ''}` : ', pas de séance'}`, onclick: () => { jourSem = jourSem === d ? null : d; vueSeances(); const b = document.querySelector(`[data-j="${d}"]`); if (b) b.focus({ preventScroll: true }); } },
        h('span', { class: 'jour-l' }, U.JOURS[U.parse(d).getDay()].slice(0, 1).toUpperCase()),
        h('span', { class: 'jour-n' }, U.parse(d).getDate()),
        h('span', { class: 'jour-pt', 'aria-hidden': 'true' }));
    }));

    /* Un jour touché : seulement sa séance. Le toucher encore, ou le lien, rend toute la semaine. */
    const duJour = semaine.filter((s) => s.date === jourSem);
    const liste = jourSem ? [duJour.length ? duJour.map(carteSeance) : h('p', { class: 'texte doux' }, `Pas de séance le ${U.fmtLong(jourSem)}.`), h('button', { type: 'button', class: 'lien-btn', onclick: () => { jourSem = null; vueSeances(); } }, 'Voir toute la semaine')] : semaine.length ? semaine.map(carteSeance) : h('p', { class: 'texte doux' }, 'Pas de séance prévue cette semaine.');

    const ouvrir = () => { const x = jourSem || (auj >= lundiVu && auj < finSem ? auj : (semaine[0] || { date: lundiVu }).date); jourVu = x; };
    balayer(cadre('Tes séances', [installer(), bloque(), rappel(), nav, jours, fleche(false, ouvrir), h('div', { class: 'liste', 'aria-live': 'polite' }, liste)]), changer);
  }

  /* Le mois entier : les jours avec une séance sont marqués ; toucher un jour affiche sa séance en dessous */
  function vueMois(prog, debut, fin, auj, fleche) {
    const mois = jourVu.slice(0, 7), d1 = `${mois}-01`, moisDe = (n) => { const d = U.parse(d1); return U.iso(new Date(d.getFullYear(), d.getMonth() + n, 1)); };
    const suivant = moisDe(1), dern = U.addDays(suivant, -1), duJour = (d) => prog.filter((s) => s.date === d);
    const choisir = (d) => { jourVu = d; vueSeances(); };
    /* En changeant de mois : aujourd'hui s'il y est, sinon la première séance du mois, sinon son premier jour */
    const aller = (n) => { const a = moisDe(n); if (n < 0 ? d1 <= debut : a > fin) return bout(n, debut, fin); sens = n; const s = prog.find((x) => x.date >= a && x.date.slice(0, 7) === a.slice(0, 7)); choisir(auj.slice(0, 7) === a.slice(0, 7) ? auj : s ? s.date : a); };
    const nom = U.MOIS[U.parse(d1).getMonth()];
    const nav = h('div', { class: 'sem-nav' },
      h('button', { class: 'btn-ico', 'aria-label': 'Mois précédent', disabled: d1 <= debut, onclick: () => aller(-1) }, '‹'),
      h('div', { class: 'sem-titre' }, h('div', { class: 'sem-num' }, `${nom[0].toUpperCase()}${nom.slice(1)} ${mois.slice(0, 4)}`)),
      h('button', { class: 'btn-ico', 'aria-label': 'Mois suivant', disabled: suivant > fin, onclick: () => aller(1) }, '›'));
    const cases = [];
    for (let d = U.weekStart(d1); d <= dern; d = U.addDays(d, 1)) {
      if (d < d1) { cases.push(h('span', {})); continue; }
      const du = duJour(d), faite = du.length && du.every((s) => (Store.log(C.id, s.id) || {}).fini);
      cases.push(h('button', { type: 'button', class: 'jour mj' + (d === auj ? ' auj' : '') + (du.length ? ' a-seance' : '') + (faite ? ' faite' : '') + (d === jourVu ? ' vu' : ''), 'aria-pressed': String(d === jourVu), 'data-j': d,
        'aria-label': `${U.fmtLong(d)}${du.length ? `, ${du.map((s) => s.nom).join(' et ')}${faite ? ', faite' : ''}` : ', pas de séance'}`, onclick: () => { choisir(d); const b = document.querySelector(`[data-j="${d}"]`); if (b) b.focus({ preventScroll: true }); } },
        h('span', { class: 'jour-n' }, U.parse(d).getDate()), h('span', { class: 'jour-pt', 'aria-hidden': 'true' })));
    }
    const lettres = h('div', { class: 'mois-l', 'aria-hidden': 'true' }, ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((l) => h('span', {}, l)));
    const du = duJour(jourVu);
    balayer(cadre('Tes séances', [installer(), bloque(), rappel(), nav, lettres, h('div', { class: 'jours mois' }, cases),
      fleche(true, () => { lundiVu = U.weekStart(jourVu); jourVu = null; jourSem = null; }),
      h('div', { class: 'liste', 'aria-live': 'polite' }, du.length ? du.map(carteSeance) : h('p', { class: 'texte doux' }, `Pas de séance le ${U.fmtLong(jourVu)}.`))]), aller);
  }

  const enPanne = (s) => Store.impayes(C).length && !(Store.log(C.id, s.id) || {}).fini;
  /* Versement en retard : le programme reste visible, mais les séances à faire sont fermées. Les séances faites et le suivi restent ouverts. */
  function bloque() {
    const l = Store.impayes(C);
    if (!l.length) return null;
    return h('section', { class: 'carte bloq', role: 'status' }, h('div', { class: 'carte-titre' }, 'Ton programme est en pause.'),
      h('p', { class: 'texte' }, l.length > 1 ? 'Ces versements ne sont pas encore réglés :' : 'Ce versement n\'est pas encore réglé :'),
      l.map((p) => h('div', { class: 'ligne-p' }, h('div', {}, h('div', {}, p.libelle), h('div', { class: 'petit doux' }, `Prévu le ${U.fmtDM(p.date)}`)), h('strong', {}, U.euros(p.montant)))),
      h('p', { class: 'texte doux' }, 'Tes séances se rouvrent dès que je l\'ai reçu. Déjà payé ? Écris-moi.'));
  }
  /* Guide pour poser l'appli sur l'écran d'accueil, une seule fois */
  let invite = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invite = e; });
  function installer() {
    if (!Store.enLigne || Store.sessionCoach() || window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone || localStorage.getItem('cmj-installe')) return null;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent), fermer = () => { localStorage.setItem('cmj-installe', '1'); vueSeances(); };
    return h('section', { class: 'carte inst' }, h('div', { class: 'carte-titre' }, 'Ajoute l\'application à ton écran d\'accueil'),
      h('p', { class: 'texte' }, ios ? 'Dans Safari : touche le bouton Partager (un carré avec une flèche), puis « Sur l\'écran d\'accueil ». Si le lien s\'est ouvert dans WhatsApp, ouvre-le d\'abord dans Safari.' : 'Dans Chrome : menu ⋮, puis « Installer l\'application » ou « Ajouter à l\'écran d\'accueil ».'),
      h('div', { class: 'ligne-btn' }, invite ? h('button', { class: 'btn', onclick: async () => { invite.prompt(); await invite.userChoice; invite = null; fermer(); } }, 'Installer') : null, h('button', { class: 'lien-btn', onclick: fermer }, 'C\'est fait')));
  }

  /* Première ouverture : son accord pour les données de santé et les vidéos */
  function accord() {
    let age = null; const err = h('p', { class: 'q-err', role: 'alert' }), ok = h('input', { type: 'checkbox' });
    const opt = (v, t) => h('label', { class: 'case' }, h('input', { type: 'radio', name: 'age', onchange: () => { age = v; } }), h('span', {}, t));
    U.clear(racine).append(h('div', { class: 'seul' }, h('img', { src: 'img/logo-blanc.svg', alt: 'Matthieu Janura Coaching', class: 'seul-logo' }), h('section', { class: 'carte acc' },
      h('h1', { class: 'dm-etape' }, `Bienvenue ${C.prenom}`), h('p', { class: 'texte' }, 'Avant de commencer, j\'ai besoin de ton accord. Ici, tu notes tes séances, ta forme, tes douleurs et tes mesures, et tu envoies tes photos et tes vidéos de tests.'),
      h('label', { class: 'case' }, ok, h('span', {}, 'J\'accepte que Matthieu Janura utilise ces informations, y compris celles sur ma santé, mes photos et mes vidéos, pour construire et adapter mon programme.')),
      opt('majeur', 'J\'ai 18 ans ou plus.'), opt('parent', 'J\'ai moins de 18 ans, et un de mes parents est d\'accord.'),
      h('p', { class: 'petit doux' }, 'Tu peux changer d\'avis à tout moment : écris-moi. ', h('a', { class: 'lien', href: '#/confidentialite', target: '_blank', rel: 'noopener' }, 'Politique de confidentialité')),
      err, h('button', { class: 'btn large', onclick: () => {
        if (!ok.checked) { err.textContent = 'Coche la première case pour continuer. Si tu préfères ne pas donner ton accord, écris-moi : on en parle.'; return; }
        if (!age) { err.textContent = 'Dis-moi si tu as 18 ans ou plus.'; return; }
        Store.releve(C.id).accord = { date: U.today(), majeur: age === 'majeur' }; Store.save(); window.dispatchEvent(new HashChangeEvent('hashchange'));
      } }, 'Ouvrir mon espace'))));
    window.scrollTo(0, 0);
  }

  function carteSeance(s) {
    const L = Store.log(C.id, s.id);
    const nb = s.blocs.reduce((t, b) => t + b.exos.length, 0);
    const etat = L && L.fini ? ['faite', 'Faite'] : L ? ['encours', 'En cours'] : s.date < U.today() ? ['retard', 'À rattraper'] : ['afaire', 'À faire'];
    const d = U.parse(s.date);
    if (enPanne(s)) return h('div', { class: 'carte sc ferme' }, h('div', { class: 'sc-date' }, h('span', {}, U.JOURS[d.getDay()].slice(0, 3) + '.'), h('strong', {}, d.getDate())), h('div', { class: 'sc-corps' }, h('div', { class: 'sc-nom' }, s.nom), h('div', { class: 'sc-info' }, 'Versement en attente')), h('span', { class: 'etat afaire' }, 'Bloquée'));
    return h('a', { class: 'carte sc', href: lien('s/' + s.id) },
      h('div', { class: `sc-date${L && L.fini ? ' faite' : ''}` }, h('span', {}, U.JOURS[d.getDay()].slice(0, 3) + '.'), h('strong', {}, d.getDate())),
      h('div', { class: 'sc-corps' },
        h('div', { class: 'sc-nom' }, s.nom),
        h('div', { class: 'sc-info' }, `${L && L.fini && L.rpe != null ? `RPE ${L.rpe} · ` : ''}${nb} ${nb > 1 ? 'exercices' : 'exercice'} · ${s.blocs.map((b) => b.nom).join(', ')}`)),
      h('span', { class: 'etat ' + etat[0] }, etat[1]));
  }

  /* ---------- Suivi : carnet, anthropométrie, forme et RPE ---------- */
  const VOLETS = [['carnet', 'Carnet'], ['anthropometrie', 'Anthropométrie'], ['forme', 'Forme et RPE'], ['analyse', 'Analyse']];
  function vueSuivi() {
    const f = Store.fiche(C.id), partagee = f && f.partagee;
    cadre('Ton suivi', [
      partagee ? h('div', { class: 'fi-dl' }, Fiche.bouton(C, 'Télécharger ma fiche (PDF)')) : null,
      h('nav', { class: 'volets', 'aria-label': 'Suivi' }, VOLETS.map(([k, nom]) =>
        h('a', { href: lien('suivi/' + k), class: volet === k ? 'on' : null, 'aria-current': volet === k ? 'page' : null }, nom, k === 'analyse' ? pastille() : null))),
      volet === 'anthropometrie' ? voletAnthropo() : volet === 'forme' ? voletForme() : volet === 'analyse' ? voletAnalyse(partagee) : voletCarnet()]);
  }
  /* Sa fiche, une fois partagée par l'entraîneur, et l'import de ses photos et vidéos de tests */
  function voletAnalyse(partagee) {
    const consignes = h('p', { class: 'texte doux' }, 'Pose ton téléphone, ne le tiens pas à la main. Un test filmé du mauvais angle est un test que je ne peux pas mesurer. Note aussi ce que tu ressens en fin de mouvement : un étirement (ça tire dans le muscle) ou un pincement (ça bloque ou ça pince dans l\'articulation). Rien de spécial : laisse vide.', h('br', {}), h('br', {}), 'Une vidéo courte part plus vite : 10 à 20 secondes par côté suffisent, en 1080p plutôt qu\'en 4K.');
    const relances = h('p', { class: 'texte doux' }, 'Fais-le en plusieurs fois si tu veux : ce qui est importé reste. À froid, en dehors d\'un entraînement, et sans forcer sur une douleur.');
    if (partagee) return [Fiche.vue(C), h('details', { class: 'fi-det plein' }, h('summary', {}, 'Mon profil, mes photos, vidéos et longueurs'), profil(), relances, consignes, Medias.tests(C), Medias.corps(C))];
    /* Les tests d'abord : c'est ce qui bloque la suite */
    return [rappel(true), consignes, h('p', { class: 'texte doux' }, 'À froid, en dehors d\'un entraînement, et sans forcer sur une douleur.'), Medias.tests(C).slice(1),
      h('p', { class: 'texte an-suite' }, 'Vérifie aussi ton profil et entre tes longueurs. Ta fiche arrive après notre appel d\'analyse.'), profil(), Medias.corps(C)];
  }
  /* Son profil : rempli par le questionnaire de demande quand il y en a eu un, corrigé ici, recopié tout seul dans la fiche */
  function profil() {
    const R = Store.releve(C.id), P = Store.profil(C.id), sans = !C.questionnaire && !R.questionnaire;
    return h('section', { class: 'carte pf' }, h('h2', { class: 'fi-t' }, 'Ton profil'),
      sans ? h('div', { class: 'pf-q' }, h('p', { class: 'texte' }, 'Tu n\'as pas encore rempli le questionnaire. Il complète ton profil tout seul.'), h('a', { class: 'btn', href: lien('questionnaire') }, 'Remplir le questionnaire')) : null,
      h('div', { class: 'pf-g' }, Store.PROFIL.map((q) => {
        const i = h('input', { id: 'pf-' + q.k, class: 'input', autocomplete: 'off', inputmode: q.min ? 'decimal' : null, placeholder: q.ex || '', value: P[q.k] || '', onchange: () => {
          const t = i.value.trim(), v = U.readNum(t);
          if (t && q.min && (v == null || v < q.min || v > q.max)) { i.value = Store.profil(C.id)[q.k] || ''; U.toast(`${q.nom} : vérifie la valeur.`); return; }
          Store.setProfil(C.id, q.k, t); U.toast('Enregistré.');
        } });
        return h('div', { class: 'cf' + (q.min ? ' tiers' : '') }, h('label', { class: 'cf-l', for: 'pf-' + q.k }, q.nom), q.unite ? h('div', { class: 'avec-unite' }, i, h('span', { class: 'unite' }, q.unite)) : i);
      })));
  }
  const ecart = (delta, unite) => `${delta > 0 ? '+' : '−'}${U.num(Math.abs(delta))} ${unite}`;

  /* Les mesures de la semaine : tout est facultatif, on peut revenir compléter une semaine passée */
  function voletAnthropo() {
    const cette = U.weekStart(U.today()), debut = U.weekStart(C.debut), premier = debut < cette ? debut : cette;
    if (!lundiMes || lundiMes > cette || lundiMes < premier) lundiMes = cette;
    const lundi = lundiMes, liste = Store.mesuresDe(C), deja = Store.mesure(C.id, lundi);
    const changer = (n) => { lundiMes = U.addDays(lundi, 7 * n); vueSuivi(); };
    const champs = liste.map((m) => {
      const avant = Store.serieMesure(C.id, m.id).filter((x) => x.date < lundi).pop();
      const input = h('input', { id: 'mes-' + m.id, class: 'input', inputmode: 'decimal', autocomplete: 'off', value: deja[m.id] != null ? U.num(deja[m.id]) : '' });
      return { m, input, el: h('div', { class: 'mes' },
        h('div', {}, h('label', { class: 'mes-nom', for: 'mes-' + m.id }, m.nom), m.aide ? h('span', { class: 'mes-aide' }, m.aide) : null,
          Schemas.existe(m.id) ? h('button', { type: 'button', class: 'mes-ou', 'aria-label': `Où prendre la mesure ? ${m.nom}`, onclick: () => ouMesurer(m) }, 'Où prendre la mesure\u00a0?') : null,
          avant ? h('span', { class: 'mes-aide' }, `${U.num(avant.v)} ${m.unite} le ${U.fmtDM(avant.date)}`) : null),
        h('div', { class: 'avec-unite' }, input, h('span', { class: 'unite' }, m.unite))) };
    });
    const enregistrer = () => {
      const val = {};
      for (const { m, input } of champs) {
        if (!input.value.trim()) continue;
        const v = U.readNum(input.value);
        if (v == null || v < m.min || v > m.max) { input.focus(); U.toast(`${m.nom} : vérifie la valeur.`); return; }
        val[m.id] = v;
      }
      if (!Object.keys(val).length && !Object.keys(deja).length) { champs[0].input.focus(); U.toast('Entre au moins une mesure.'); return; }
      Store.setMesure(C.id, lundi, val);
      vueSuivi();
      U.toast('Mesures enregistrées.');
    };
    const cartes = liste.map((m) => {
      const serie = Store.serieMesure(C.id, m.id);
      if (!serie.length) return null;
      const d = serie[serie.length - 1], delta = d.v - serie[0].v;
      return h('button', { class: 'carte pg', onclick: () => detailMesure(m) },
        h('div', { class: 'pg-nom' }, m.nom),
        h('div', { class: 'pg-val' }, `${U.num(d.v)} ${m.unite}`),
        h('div', { class: 'pg-delta' }, serie.length < 2 ? 'Première mesure' : `${U.num(delta) !== '0' ? ecart(delta, m.unite) : 'Stable'} depuis le ${U.fmtDM(serie[0].date)}`),
        serie.length >= 2 ? courbe(serie, { mini: true, unite: m.unite, nom: m.nom, amplitude: 4 }) : null);
    }).filter(Boolean);
    if (lecture) return cartes.length ? h('div', { class: 'grille-pg' }, cartes) : h('p', { class: 'texte' }, 'Pas encore de mesure.');
    return [
      h('section', { class: 'carte' },
        h('div', { class: 'sem-nav' },
          h('button', { class: 'btn-ico', 'aria-label': 'Semaine précédente', disabled: lundi <= premier, onclick: () => changer(-1) }, '‹'),
          h('div', { class: 'sem-titre' },
            h('div', { class: 'sem-num' }, lundi === cette ? 'Cette semaine' : `Semaine du ${U.fmtDM(lundi)}`),
            h('div', { class: 'sem-dates' }, `du ${U.fmtDM(lundi)} au ${U.fmtDM(U.addDays(lundi, 6))}`)),
          h('button', { class: 'btn-ico', 'aria-label': 'Semaine suivante', disabled: lundi >= cette, onclick: () => changer(1) }, '›')),
        h('div', { class: 'mes-g' }, champs.map((c) => c.el)),
        h('p', { class: 'note' }, 'Rien n\'est obligatoire. Garde le même moment, le même côté et les mêmes repères chaque semaine.'),
        h('button', { class: 'btn large', onclick: enregistrer }, 'Enregistrer')),
      cartes.length ? h('div', { class: 'grille-pg' }, cartes) : null];
  }
  function ouMesurer(m) {
    U.sheet(m.nom, h('div', {}, Schemas.svg(m.id, m.nom),
      h('p', { class: 'texte' }, Schemas.texte(m.id)),
      h('p', { class: 'texte doux' }, 'Mètre à plat, sans serrer.')));
  }
  function detailMesure(m) {
    const serie = Store.serieMesure(C.id, m.id);
    U.sheet(m.nom, h('div', { class: 'histo' },
      courbe(serie.map((x) => ({ ...x, quand: `semaine du ${U.fmtDM(x.date)}` })), { unite: m.unite, nom: m.nom, amplitude: 4 }),
      serie.map((x, i) => h('div', { class: 'histo-ligne en-ligne' },
        h('span', { class: 'histo-date' }, `Semaine du ${U.fmtDM(x.date)}`),
        h('span', { class: 'histo-sets' }, `${U.num(x.v)} ${m.unite}`),
        h('span', { class: 'doux' }, i ? (U.num(x.v - serie[i - 1].v) !== '0' ? ecart(x.v - serie[i - 1].v, m.unite) : '=') : ''))).reverse()), { large: true });
  }

  /* État de forme (avant) et RPE (après) : deux courbes séparées, puis le détail de chaque séance */
  function voletForme() {
    const tout = Store.ressentis(C.id);
    if (!tout.length) return h('p', { class: 'texte' }, lecture ? 'Pas encore de séance faite.' : 'Ton état de forme et tes RPE apparaîtront ici après ta première séance.');
    const quand = (x) => `${U.fmtDay(x.date)} · ${x.seance.nom}`;
    const formes = tout.filter((x) => x.score != null).slice(-16).map((x) => ({ date: x.date, v: x.score, txt: `${x.score} sur 25`, quand: quand(x) }));
    const rpes = tout.filter((x) => x.rpe != null).slice(-16).map((x) => ({ date: x.date, v: x.rpe, txt: `RPE ${x.rpe}`, quand: quand(x) }));
    return [
      h('div', { class: 'deux' },
        formes.length ? h('section', { class: 'carte' }, h('div', { class: 'carte-titre' }, 'État de forme, avant la séance'),
          courbe(formes, { min: 5, max: 25, reperes: [5, 15, 25], nom: 'État de forme' })) : null,
        rpes.length ? h('section', { class: 'carte' }, h('div', { class: 'carte-titre' }, 'RPE, après la séance'),
          courbe(rpes, { min: 0, max: 10, reperes: [0, 5, 10], nom: 'RPE' })) : null),
      h('section', { class: 'carte' }, h('div', { class: 'carte-titre' }, 'Séance par séance'),
        h('div', { class: 'ress' },
          h('div', { class: 'ress-l tete', 'aria-hidden': 'true' }, h('span', {}, ''), h('span', {}, 'Forme'), h('span', {}, 'RPE')),
          tout.slice().reverse().map((x) => h('button', { class: 'ress-l', onclick: () => detailRessenti(x) },
            h('span', {}, h('span', { class: 'ress-nom' }, x.seance.nom), h('span', { class: 'petit doux' }, U.fmtDay(x.date))),
            h('strong', {}, x.score != null ? `${x.score}/25` : '—'), h('strong', {}, x.rpe != null ? x.rpe : '—')))))];
  }
  function detailRessenti(x) {
    U.sheet(`${x.seance.nom}, ${U.fmtDay(x.date)}`, h('div', {},
      x.forme ? h('div', { class: 'items' },
        h('div', { class: 'carte-titre' }, `État de forme : ${x.score} sur 25`),
        Store.FORME.map((it) => h('div', { class: 'item' },
          h('span', {}, it.q), h('span', { class: 'item-b', 'aria-hidden': 'true' }, h('span', { style: { width: `${x.forme[it.k] * 20}%` } })), h('span', { class: 'doux' }, it.l[x.forme[it.k] - 1])))) : null,
      x.forme ? ligne('Douleur', x.forme.douleur || 'Aucune') : null,
      x.forme && (x.forme.zones || []).length ? Douleur.vue(x.forme.zones) : null,
      ligne('RPE de la séance', x.rpe != null ? `${x.rpe}${RPE[x.rpe] ? ', ' + RPE[x.rpe].toLowerCase() : ''}` : 'Séance pas encore terminée'),
      x.commentaire ? ligne('Commentaire', x.commentaire) : null));
  }

  /* Carnet : la série la plus lourde ou le meilleur temps de chaque séance, exercice par exercice */
  function perfs(p, hist) {
    const e = Store.exo(p.exo), m = Store.mesureExo(p);
    return hist.map((x) => ({ x, v: meilleure(m, e, x.sets) }))
      .filter((o) => o.v != null).reverse()
      .map((o) => ({ date: o.x.date, v: o.v, sets: o.x.sets, txt: dire(m, e, o.v) }));
  }
  function voletCarnet() {
    const vus = new Map();
    Store.programme(C.id).forEach((s) => s.blocs.forEach((b) => b.exos.forEach((p) => { const k = Store.cleCarnet(p); if (Store.mesureExo(p) && !vus.has(k)) vus.set(k, p); })));
    const cartes = { course: [], kg: [], temps: [], m: [], km: [] };
    vus.forEach((p) => {
      const e = Store.exo(p.exo), m = Store.mesureExo(p), serie = perfs(p, Store.historique(C.id, p));
      if (!serie.length) return;
      const d = serie[serie.length - 1], delta = Math.round((d.v - serie[0].v) * 100) / 100, mieux = progres(m, e, delta);
      const reps = m === 'kg' ? top(d.sets).reps : null;
      cartes[e.course ? 'course' : m].push(h('button', { class: 'carte pg', onclick: () => historique(p) },
        h('div', { class: 'pg-nom' }, nomCarnet(p)),
        h('div', { class: 'pg-val' }, d.txt + (reps != null ? ` × ${reps}` : '')),
        h('div', { class: 'pg-delta' + (mieux ? ' plus' : '') },
          serie.length < 2 ? 'Première fois' : `${delta ? ecart(delta, m === 'temps' ? 's' : m) : 'Stable'} depuis le ${U.fmtDM(serie[0].date)}`),
        serie.length >= 2 ? courbe(serie, { mini: true, nom: nomCarnet(p) }) : null));
    });
    const partie = (titre, l) => (l.length ? h('section', { class: 'carnet' }, h('h2', { class: 'carnet-t' }, titre), h('div', { class: 'grille-pg' }, l)) : null);
    if (!Object.values(cartes).some((l) => l.length)) return h('p', { class: 'texte' }, lecture ? 'Pas encore de résultat.' : 'Tes charges et tes temps apparaîtront ici après ta première séance.');
    return [
      lecture ? null : h('p', { class: 'texte doux' }, 'Ta série la plus lourde, ton meilleur temps ou ta plus longue distance à chaque séance. Touche un exercice pour voir tout le détail.'),
      partie('Course', cartes.course), partie('Charges', cartes.kg), partie('Temps tenus', cartes.temps), partie('Distances', cartes.m.concat(cartes.km))];
  }

  /* Courbe en SVG, une seule série. Les points sont placés selon leur date (une semaine sautée se voit).
     mini : vignette sans légende. Sinon : repères à gauche, dates en bas, et la valeur du point touché au-dessus.
     o.min, o.max et o.reperes fixent l'échelle (forme sur 25, RPE sur 10) ; sans eux, elle suit les valeurs.
     o.amplitude : écart minimal affiché, pour qu'une variation de 0,5 cm ne ressemble pas à une chute. */
  function courbe(points, o = {}) {
    const mini = !!o.mini, dit = (p) => p.txt || `${U.num(p.v)}${o.unite ? ' ' + o.unite : ''}`;
    const W = 320, H = mini ? 56 : 150, px = mini ? 4 : 36, py = mini ? 6 : 16;
    const vs = points.map((p) => p.v);
    let min = o.min != null ? o.min : Math.min(...vs), max = o.max != null ? o.max : Math.max(...vs);
    if (o.amplitude && max - min < o.amplitude) { const m = (min + max) / 2; min = Math.floor(m - o.amplitude / 2); max = Math.ceil(m + o.amplitude / 2); }
    const x0 = px + (mini ? 0 : 8), d0 = points[0].date, dernier = points.length - 1;
    const duree = U.diffDays(d0, points[dernier].date);
    const X = (i) => (duree ? x0 + (U.diffDays(d0, points[i].date) * (W - x0 - (mini ? 4 : 12))) / duree : (x0 + W) / 2);
    const Y = (v) => (max === min ? H / 2 : H - py - (mini ? 0 : 6) - ((v - min) / (max - min)) * (H - py * 2 - (mini ? 0 : 14)));
    const ns = 'http://www.w3.org/2000/svg';
    const el = (t, a) => { const n = document.createElementNS(ns, t); for (const k in a) n.setAttribute(k, a[k]); return n; };
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'courbe' + (mini ? ' mini' : ''), role: 'img', 'aria-label': `${o.nom ? o.nom + ' : ' : ''}de ${dit(points[0])} à ${dit(points[dernier])}` });
    if (!mini) {
      [...new Set(o.reperes || [min, max])].forEach((v) => {
        svg.appendChild(el('line', { x1: px, x2: W - 4, y1: Y(v), y2: Y(v), class: 'grille-l' }));
        const t = el('text', { x: px - 6, y: Y(v) + 4, 'text-anchor': 'end', class: 'axe' }); t.textContent = v >= 60 && o.temps ? U.temps(v) : U.num(v); svg.appendChild(t);
      });
      (duree ? [[0, 'start'], [dernier, 'end']] : [[0, 'middle']]).forEach(([i, a]) => {
        const t = el('text', { x: X(i), y: H - 2, 'text-anchor': a, class: 'axe' }); t.textContent = U.fmtDM(points[i].date); svg.appendChild(t);
      });
    }
    svg.appendChild(el('polyline', { points: points.map((p, i) => `${X(i)},${Y(p.v)}`).join(' '), class: 'trait' }));
    const pts = points.map((p, i) => svg.appendChild(el('circle', { cx: X(i), cy: Y(p.v), r: mini ? 2.5 : 4, class: 'pt' })));
    if (mini) return svg;

    const val = h('strong', {}), quand = h('span', { class: 'doux' });
    const choisir = (i) => {
      pts.forEach((c, k) => c.classList.toggle('on', k === i));
      val.textContent = dit(points[i]); quand.textContent = points[i].quand || U.fmtDay(points[i].date);
    };
    const viser = (ev) => {
      const r = svg.getBoundingClientRect(), x = ((ev.clientX - r.left) / r.width) * W;
      choisir(points.reduce((m, _, i) => (Math.abs(X(i) - x) < Math.abs(X(m) - x) ? i : m), 0));
    };
    svg.addEventListener('pointerdown', viser);
    svg.addEventListener('pointermove', viser);
    choisir(dernier);
    return h('div', { class: 'courbe-boite' }, h('div', { class: 'courbe-lu' }, val, quand), svg);
  }

  function historique(p) {
    const e = Store.exo(p.exo), m = Store.mesureExo(p), temps = m === 'temps';
    const hist = Store.historique(C.id, p), serie = perfs(p, hist);
    U.sheet(nomCarnet(p), h('div', { class: 'histo' },
      serie.length >= 2 ? h('div', { class: 'histo-courbe' },
        h('div', { class: 'petit doux' }, DIST[m] ? 'Plus longue distance' : !temps ? 'Série la plus lourde' : e.course ? 'Meilleur temps : plus la courbe descend, plus tu vas vite' : 'Meilleur temps tenu'),
        courbe(serie, { nom: nomCarnet(p), temps })) : null,
      hist.length ? hist.map((x) => h('div', { class: 'histo-ligne' },
        h('div', { class: 'histo-date' }, U.fmtDay(x.date), h('span', { class: 'doux' }, ` · ${x.seance.nom}, semaine ${x.seance.semaine}`)),
        h('div', { class: 'histo-sets' }, resume(e, x.sets, x.prescription)),
        x.note ? h('div', { class: 'histo-note' }, x.note) : null))
        : h('p', { class: 'texte doux' }, 'Pas encore fait.'),
      e.video ? h('button', { class: 'btn ghost', onclick: () => demo(e) }, 'Voir la démonstration') : null), { large: true });
  }

  function demo(e, p) {
    const id = U.youtubeId(e.video);
    if (!id) return;
    U.sheet(e.nom, h('div', {}, U.videoFrame(id), p && p.consigne ? h('p', { class: 'texte' }, p.consigne) : null), { large: true });
  }

  /* ---------- Ma formule : durée et paiements ---------- */
  function vueFormule() {
    const auj = U.today();
    const enCours = Store.semaineEnCours(C, auj);
    const fin = Store.finSuivi(C);
    const restantes = Math.max(0, C.semaines - enCours);
    const regle = C.paiements.filter((p) => p.paye).reduce((t, p) => t + p.montant, 0);
    cadre('Ma formule', [
      h('section', { class: 'carte' },
        h('div', { class: 'carte-titre' }, 'Ton accompagnement'),
        h('div', { class: 'suivi-gros' }, enCours ? `Semaine ${enCours} sur ${C.semaines}` : `Début le ${U.fmtLong(C.debut)}`),
        h('div', { class: 'barre', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': C.semaines, 'aria-valuenow': enCours },
          h('span', { style: { width: `${(enCours / C.semaines) * 100}%` } })),
        h('div', { class: 'suivi-lignes' },
          ligne('Formule', C.formule),
          ligne('Début', U.fmtDate(C.debut)),
          ligne('Fin', U.fmtDate(fin)),
          ligne('Après cette semaine', restantes ? `${restantes} semaine${restantes > 1 ? 's' : ''}` : 'Dernière semaine'))),
      h('section', { class: 'carte' },
        h('div', { class: 'carte-titre' }, 'Paiements'),
        h('div', { class: 'suivi-lignes' },
          C.paiements.map((p) => h('div', { class: 'ligne-p' },
            h('div', {}, h('div', {}, p.libelle), h('div', { class: 'petit doux' }, p.paye ? `Payé le ${U.fmtDM(p.date)}` : `Prévu le ${U.fmtDM(p.date)}`)),
            h('div', { class: 'ligne-p-d' }, h('strong', {}, U.euros(p.montant)), h('span', { class: 'etat ' + (p.paye ? 'faite' : p.date < auj ? 'retard' : 'afaire') }, p.paye ? 'Payé' : p.date < auj ? 'En retard' : 'À venir')))),
          ligne('Réglé', `${U.euros(regle)} sur ${U.euros(C.total)}`))),
    ]);
  }
  const ligne = (k, v) => h('div', { class: 'ligne-kv' }, h('span', { class: 'doux' }, k), h('span', {}, v));

  /* ---------- Une séance ---------- */
  let S = null, LOG = null;
  const sauver = () => Store.setLog(C.id, S.id, LOG);

  /* Sans état de forme, on arrive d'abord sur les cinq questions ; apercu = regarder la séance sans la commencer */
  function seance(id, apercu) {
    S = Store.seance(C.id, id);
    if (!S || enPanne(S)) { location.replace(lien()); return; }
    LOG = JSON.parse(JSON.stringify(Store.log(C.id, id) || { date: null, fini: false, exos: {}, commentaire: '' }));
    document.title = `${S.nom} · semaine ${S.semaine}`;
    if (!LOG.forme && !LOG.fini && !apercu) return ecranForme();
    U.clear(racine).append(h('div', { class: 'cl seance' },
      h('header', { class: 'se-tete' },
        h('a', { class: 'retour', href: lien() }, '‹ Séances'),
        h('h1', { class: 'se-titre' }, S.nom),
        h('div', { class: 'se-sous' }, `Semaine ${S.semaine} · ${U.fmtLong(S.date)}`),
        LOG.forme ? h('div', { class: 'se-forme' }, h('span', {}, 'État de forme : ', h('strong', {}, `${Store.scoreForme(LOG.forme)} sur 25`)), h('button', { class: 'lien-btn', onclick: ecranForme }, 'Modifier'))
          : LOG.fini ? null : h('button', { class: 'btn large se-debut', onclick: ecranForme }, 'Commencer par mon état de forme')),
      S.blocs.map(bloc),
      h('section', { class: 'carte fin-seance' },
        champRpe(),
        h('label', { class: 'q-label', for: 'com' }, 'Un mot pour Matthieu ?'),
        h('textarea', { id: 'com', class: 'input', rows: 3, placeholder: 'Sensations, douleur, charge trop facile…', oninput: (e) => { LOG.commentaire = e.target.value; sauver(); } }, LOG.commentaire || ''),
        h('button', { class: 'btn large', onclick: terminer }, LOG.fini ? 'Séance terminée' : 'Terminer la séance'))));
    window.scrollTo(0, 0);
  }

  /* État de forme avant la séance : cinq questions de 1 à 5 et la douleur, sur un seul écran */
  function ecranForme() {
    const f = LOG.forme ? { ...LOG.forme } : { douleur: null };
    let mal = LOG.forme ? f.douleur != null : null;
    const modif = !!LOG.forme;
    const questions = Store.FORME.map((it) => {
      const mot = h('span', { class: 'fo-mot' });
      const btns = [1, 2, 3, 4, 5].map((n) => h('button', { type: 'button', class: 'rpe-b', role: 'radio', 'aria-label': `${n}, ${it.l[n - 1]}`, onclick: () => { f[it.k] = n; maj(); } }, n));
      const el = h('div', { class: 'fo-q' },
        h('div', { class: 'fo-tete' }, h('span', { class: 'fo-nom' }, it.q), mot),
        h('div', { class: 'fo-g', role: 'radiogroup', 'aria-label': it.q }, btns),
        h('div', { class: 'fo-bornes', 'aria-hidden': 'true' }, h('span', {}, it.l[0]), h('span', {}, it.l[4])));
      const maj = () => {
        btns.forEach((b, i) => { b.classList.toggle('on', f[it.k] === i + 1); b.setAttribute('aria-checked', f[it.k] === i + 1 ? 'true' : 'false'); });
        mot.textContent = f[it.k] ? it.l[f[it.k] - 1] : '';
      };
      maj();
      return { it, el };
    });
    const zones = (f.zones || []).slice(), ou = Douleur.champ(zones);
    const oui = h('button', { type: 'button', class: 'opt', onclick: () => { mal = true; majMal(); ou.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }, 'Oui');
    const non = h('button', { type: 'button', class: 'opt', onclick: () => { mal = false; majMal(); } }, 'Non');
    const blocMal = h('div', { class: 'fo-q' }, h('div', { class: 'fo-tete' }, h('span', { class: 'fo-nom' }, 'As-tu une douleur ?')), h('div', { class: 'fo-on' }, non, oui), ou);
    const majMal = () => {
      oui.classList.toggle('on', mal === true); non.classList.toggle('on', mal === false);
      oui.setAttribute('aria-pressed', String(mal === true)); non.setAttribute('aria-pressed', String(mal === false));
      ou.hidden = mal !== true;
    };
    majMal();
    const valider = () => {
      const manque = questions.find((q) => !f[q.it.k]);
      if (manque) { manque.el.scrollIntoView({ block: 'center' }); U.toast(`Il manque : ${manque.it.q.toLowerCase()}.`); return; }
      if (mal == null) { blocMal.scrollIntoView({ block: 'center' }); U.toast('As-tu une douleur ?'); return; }
      if (mal && !zones.length) { ou.scrollIntoView({ block: 'center' }); U.toast('Touche l\'endroit où tu as mal.'); return; }
      const sansNote = mal && zones.find((z) => !z.n);
      if (sansNote) { ou.scrollIntoView({ block: 'end' }); U.toast(`Note ta douleur : ${Douleur.texte([sansNote]).toLowerCase()}.`); return; }
      LOG.forme = { ...f, date: f.date || U.today(), douleur: mal ? Douleur.texte(zones) : null, zones: mal ? zones : [] };
      if (!modif) LOG.debut = Date.now();
      sauver();
      seance(S.id);
    };
    Repos.stop();
    U.clear(racine).append(h('div', { class: 'cl seance' },
      h('header', { class: 'se-tete' },
        modif ? h('button', { class: 'retour lien-nu', onclick: () => seance(S.id) }, `‹ ${S.nom}`) : h('a', { class: 'retour', href: lien() }, '‹ Séances'),
        h('h1', { class: 'se-titre' }, 'Ton état de forme'),
        h('div', { class: 'se-sous' }, `Avant de commencer : ${S.nom}, ${U.fmtLong(S.date)}`)),
      h('section', { class: 'carte fo' }, questions.map((q) => q.el), blocMal,
        h('button', { class: 'btn large', onclick: valider }, modif ? 'Enregistrer' : 'Commencer la séance')),
      modif ? null : h('button', { class: 'lien-btn fo-voir', onclick: () => seance(S.id, true) }, 'Voir la séance sans la commencer')));
    window.scrollTo(0, 0);
  }

  function bloc(b) {
    return h('section', { class: 'bloc' },
      h('div', { class: 'bloc-tete' }, h('span', { class: 'bloc-lettre' }, b.lettre), h('span', { class: 'bloc-nom' }, b.nom)),
      b.exos.map((p, i) => carteExo(b, p, i)));
  }

  const repsNumeriques = (txt) => (/^\d+/.test(txt) && !/\d\s*(s|m|min)\b/i.test(txt) ? parseInt(txt, 10) : null);

  function carteExo(b, p, i) {
    const cle = `${b.lettre}${i + 1}`;
    const e = Store.exo(p.exo);
    const der = Store.historique(C.id, p, S.id)[0] || null;
    const repsNum = repsNumeriques(p.reps);
    const m = Store.mesureExo(p);
    const cols = { kg: m === 'kg', temps: m === 'temps', dist: !!DIST[m], reps: repsNum != null, rer: p.rer != null };
    const aucune = !cols.kg && !cols.temps && !cols.dist && !cols.reps && !cols.rer;
    const L = LOG.exos[cle] || (LOG.exos[cle] = { sets: [] });
    while (L.sets.length < p.series) L.sets.push({ charge: null, temps: null, km: null, m: null, reps: null, rer: null, fait: false });

    const chips = [`${p.series} × ${p.reps}`, Store.cibleTxt(p), p.rer != null ? `RER ${p.rer}` : null, p.tempo ? `Tempo ${p.tempo}` : null, p.repos ? `Repos ${U.reposTxt(p.repos)}` : null].filter(Boolean);
    const gabarit = ['2.2rem', cols.kg ? 'minmax(0,1.3fr)' : null, cols.temps ? 'minmax(0,1.6fr)' : null, cols.dist ? 'minmax(0,1.6fr)' : null, cols.reps ? 'minmax(0,1fr)' : null, cols.rer ? 'minmax(0,1fr)' : null, aucune ? '1fr' : null, '2.9rem'].filter(Boolean).join(' ');

    const champsKg = [];
    const lignes = L.sets.slice(0, p.series).map((st, k) => ligneSet(e, p, st, k, der, cols, repsNum, champsKg, L));

    return h('article', { class: 'carte exo' },
      h('div', { class: 'exo-tete' },
        h('span', { class: 'exo-code' }, cle),
        h('h3', { class: 'exo-nom' }, e.nom),
        e.video ? h('button', { class: 'btn-demo', onclick: () => demo(e, p) }, 'Démo') : null),
      p.consigne ? h('p', { class: 'consigne' }, p.consigne) : null,
      h('div', { class: 'chips' }, chips.map((c) => h('span', { class: 'chip' }, c))),
      der ? h('button', { class: 'derniere', onclick: () => historique(p) },
        h('span', { class: 'der-l' }, 'Dernière fois'), h('span', {}, resume(e, der.sets, der.prescription)), h('span', { class: 'doux' }, U.fmtDay(der.date)),
        der.note ? h('span', { class: 'der-note' }, der.note) : null) : null,
      h('div', { class: 'sets', style: { '--cols': gabarit } },
        h('div', { class: 'set set-tete', 'aria-hidden': 'true' },
          h('span', {}, 'Série'),
          cols.kg ? h('span', {}, e.aideCharge === 'Lest' ? 'Lest kg' : 'kg') : null,
          cols.temps ? h('span', {}, e.long ? 'Temps (min : s)' : 'Temps (s)') : null,
          cols.dist ? h('span', {}, `Distance (${m})`) : null,
          cols.reps ? h('span', {}, 'Rép.') : null,
          cols.rer ? h('span', {}, 'RER') : null,
          aucune ? h('span', {}, '') : null,
          h('span', {}, '')),
        lignes),
      champNote(L, e.nom),
      h('div', { class: 'exo-actions' },
        e.course ? null : h('button', { class: 'lien-btn', onclick: () => Metronome.ouvrir({ tempo: p.tempo, reps: p.reps, nom: e.nom }) }, 'Métronome'),
        der ? h('button', { class: 'lien-btn', onclick: () => historique(p) }, 'Historique') : null));
  }

  /* Petit commentaire de l'exercice : une ligne, qui grandit avec le texte */
  function champNote(L, nom) {
    const ajuster = () => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px`; };
    const t = h('textarea', { class: 'input note-exo', rows: 1, placeholder: 'Un commentaire ?', 'aria-label': `Commentaire, ${nom}`,
      oninput: () => { L.note = t.value; ajuster(); sauver(); } }, L.note || '');
    if (L.note) requestAnimationFrame(ajuster);
    return t;
  }

  /* RPE de la séance : même échelle de 0 à 10 et mêmes mots que l'appli F-18 */
  const RPE = ['Repos', 'Très, très facile', 'Facile', 'Modéré', 'Un peu difficile', 'Difficile', '', 'Très difficile', '', '', 'Maximal'];
  function champRpe() {
    const mot = h('div', { class: 'rpe-mot' });
    const btns = RPE.map((nom, n) => h('button', { type: 'button', class: 'rpe-b', role: 'radio', 'aria-label': nom ? `${n}, ${nom}` : String(n),
      onclick: () => { LOG.rpe = n; sauver(); maj(); } }, n));
    const maj = () => {
      btns.forEach((b, n) => { b.classList.toggle('on', LOG.rpe === n); b.setAttribute('aria-checked', LOG.rpe === n ? 'true' : 'false'); });
      mot.textContent = LOG.rpe == null ? '0 : repos, 10 : maximal' : RPE[LOG.rpe] ? `${LOG.rpe} : ${RPE[LOG.rpe].toLowerCase()}` : `${LOG.rpe}`;
    };
    maj();
    return h('div', { class: 'rpe', id: 'rpe' }, h('div', { class: 'q-label' }, 'RPE de la séance'),
      h('div', { class: 'rpe-g', role: 'radiogroup', 'aria-label': 'RPE de la séance, de 0 à 10' }, btns), mot);
  }

  /* Saisie d'un temps : secondes (sprint, 3,05) ou minutes et secondes (1 : 28). Gardé en secondes. */
  function champTemps(st, k, long, avant) {
    const inp = (val, ph, label, mode) => h('input', { class: 'input petit', inputmode: mode, value: val, placeholder: ph, 'aria-label': `${label}, série ${k + 1}` });
    if (!long) {
      const s = inp(st.temps != null ? U.num(st.temps) : '', avant != null ? U.num(avant) : '—', 'Temps en secondes', 'decimal');
      const lire = () => { const v = U.readNum(s.value); st.temps = v > 0 ? v : null; sauver(); };
      s.oninput = lire;
      return h('span', { class: 'temps' }, s);
    }
    const min = (t) => (t != null ? String(Math.floor(Math.round(t) / 60)) : ''), sec = (t) => (t != null ? String(Math.round(t) % 60).padStart(2, '0') : '');
    const a = inp(min(st.temps), min(avant) || '—', 'Minutes', 'numeric'), b = inp(sec(st.temps), sec(avant) || '—', 'Secondes', 'numeric');
    const lire = () => { const m = U.readNum(a.value), s = U.readNum(b.value); const v = (m || 0) * 60 + (s || 0); st.temps = v > 0 ? v : null; sauver(); };
    a.oninput = lire; b.oninput = lire;
    return h('span', { class: 'temps' }, a, h('span', { 'aria-hidden': 'true' }, ':'), b);
  }

  function ligneSet(e, p, st, k, der, cols, repsNum, champsKg, L) {
    const avant = der ? der.sets[k] || der.sets[der.sets.length - 1] : null;
    /* Charge proposée : celle de la série d'avant aujourd'hui, sinon celle de la dernière fois */
    const proposee = () => {
      for (let j = k - 1; j >= 0; j--) if (L.sets[j].charge != null) return L.sets[j].charge;
      return avant && avant.charge != null ? avant.charge : null;
    };
    const champ = (cle, ph, mode, label) => h('input', {
      class: 'input petit', inputmode: mode, value: st[cle] != null ? U.num(st[cle]) : '', placeholder: ph, 'aria-label': `${label}, série ${k + 1}`,
      oninput: (ev) => {
        st[cle] = U.readNum(ev.target.value); sauver();
        if (cle === 'charge') champsKg.forEach((c, j) => { if (j > k) c.placeholder = st.charge != null ? U.num(st.charge) : c.placeholder; });
      },
    });
    const phKg = proposee();
    const kg = cols.kg ? champ('charge', phKg != null ? U.num(phKg) : '—', 'decimal', 'Charge') : null;
    if (kg) champsKg[k] = kg;
    const tp = cols.temps ? champTemps(st, k, e.long, avant ? avant.temps : null) : null;
    const md = Store.mesureExo(p), dk = cols.dist ? champ(md, avant && avant[md] != null ? U.num(avant[md]) : '—', md === 'm' ? 'numeric' : 'decimal', `Distance en ${md === 'm' ? 'mètres' : 'km'}`) : null;
    const rp = cols.reps ? champ('reps', String(repsNum), 'numeric', 'Répétitions') : null;
    const rr = cols.rer ? champ('rer', String(p.rer), 'numeric', 'RER') : null;
    const ok = h('button', { class: 'ok', 'aria-label': `Valider la série ${k + 1}`, onclick: valider }, '✓');
    const ligneEl = h('div', { class: 'set' },
      h('span', { class: 'set-n' }, k + 1), kg, tp, dk, rp, rr,
      !cols.kg && !cols.temps && !cols.dist && !cols.reps && !cols.rer ? h('span', { class: 'set-txt' }, p.reps) : null, ok);
    const etat = () => { ligneEl.classList.toggle('faite', st.fait); ok.setAttribute('aria-pressed', st.fait ? 'true' : 'false'); };
    etat();

    function valider() {
      Metronome.deverrouiller();
      if (st.fait) { st.fait = false; etat(); sauver(); return; }
      if (!LOG.forme && !LOG.fini) { ecranForme(); U.toast('D\'abord ton état de forme.'); return; }
      if (cols.kg && st.charge == null) {
        const v = proposee();
        if (v == null) { kg.focus(); U.toast('Entre la charge utilisée.'); return; }
        st.charge = v; kg.value = U.num(v);
      }
      /* Un temps ou une distance ne se devine pas : jamais recopié de la dernière fois */
      if (cols.temps && st.temps == null) { tp.querySelector('input').focus(); U.toast('Entre ton temps.'); return; }
      if (cols.dist && st[md] == null) { dk.focus(); U.toast('Entre ta distance.'); return; }
      if (cols.reps && st.reps == null) { st.reps = repsNum; rp.value = repsNum; }
      /* Le RER fait n'est jamais recopié depuis la prescription : c'est lui qui dit si la charge était la bonne */
      if (cols.rer && st.rer == null) { sauver(); rr.focus(); U.toast('Combien de répétitions en réserve ?'); return; }
      st.fait = true;
      if (!LOG.date) LOG.date = U.today();
      etat(); sauver();
      if (p.repos) Repos.lancer(p.repos);
    }
    return ligneEl;
  }

  function terminer() {
    const faites = Object.values(LOG.exos).reduce((t, x) => t + x.sets.filter((s) => s.fait).length, 0);
    if (!faites) { U.toast('Valide au moins une série.'); return; }
    if (LOG.rpe == null) { document.getElementById('rpe').scrollIntoView({ block: 'center' }); U.toast('Choisis ton RPE de séance.'); return; }
    /* Durée comptée depuis « Commencer la séance ». Hors de 5 min à 4 h, elle est laissée vide : la séance a été remplie après coup. */
    if (!LOG.fini && LOG.duree == null && LOG.debut) { const min = Math.round((Date.now() - LOG.debut) / 60000); if (min >= 5 && min <= 240) LOG.duree = min; }
    LOG.fini = true; if (!LOG.date) LOG.date = U.today();
    sauver(); Repos.stop();
    const records = [];
    S.blocs.forEach((b) => b.exos.forEach((p, i) => {
      const e = Store.exo(p.exo), m = Store.mesureExo(p), x = LOG.exos[`${b.lettre}${i + 1}`];
      if (!m || !x) return;
      const auj = meilleure(m, e, x.sets.filter((st) => st.fait)), avant = meilleure(m, e, Store.historique(C.id, p, S.id).flatMap((hh) => hh.sets));
      if (auj == null || avant == null || auj === avant) return;
      if (progres(m, e, auj - avant)) records.push(`${nomCarnet(p)} : ${dire(m, e, auj)}`);
    }));
    const duree = h('input', { class: 'input', id: 'duree', inputmode: 'numeric', value: LOG.duree || '', oninput: () => { const n = U.readNum(duree.value); LOG.duree = n >= 1 && n <= 400 ? Math.round(n) : null; sauver(); } });
    const s = U.sheet('Séance terminée', h('div', {},
      h('p', { class: 'texte' }, `${faites} série${faites > 1 ? 's' : ''} validée${faites > 1 ? 's' : ''}. RPE ${LOG.rpe}. Matthieu voit ton état de forme, tes résultats et tes commentaires.`),
      records.length ? h('div', { class: 'records' },
        h('div', { class: 'carte-titre' }, 'Tes meilleures performances depuis le début'),
        records.map((r) => h('div', { class: 'record' }, r))) : null,
      h('label', { class: 'fin-duree', for: 'duree' }, h('span', {}, 'Durée de la séance, en minutes'), duree),
      h('button', { class: 'btn large', onclick: () => { s.fermer(); location.hash = lien(); } }, 'Retour aux séances')));
  }

  /* ---------- Minuteur de repos ---------- */
  const Repos = (() => {
    let barre = null, tempsEl, fin = 0, t = null, finiT = null;
    function rendre() {
      const reste = Math.ceil((fin - Date.now()) / 1000);
      if (reste <= 0) {
        clearInterval(t); t = null;
        tempsEl.textContent = 'Série suivante';
        barre.classList.add('fini');
        Metronome.signal();
        finiT = setTimeout(stop, 4000);
        return;
      }
      tempsEl.textContent = U.duree(reste);
    }
    function lancer(sec) {
      clearTimeout(finiT); clearInterval(t);
      if (!barre) {
        tempsEl = h('span', { class: 'repos-temps' });
        barre = h('div', { class: 'repos', role: 'timer' },
          h('span', { class: 'repos-l' }, 'Repos'), tempsEl,
          h('div', { class: 'repos-btns' },
            h('button', { onclick: () => { fin -= 15000; rendre(); }, 'aria-label': 'Moins 15 secondes' }, '−15'),
            h('button', { onclick: () => { fin += 15000; if (!t) { barre.classList.remove('fini'); t = setInterval(rendre, 250); } rendre(); }, 'aria-label': 'Plus 15 secondes' }, '+15'),
            h('button', { onclick: stop }, 'Passer')));
        document.body.appendChild(barre);
      }
      barre.classList.remove('fini');
      fin = Date.now() + sec * 1000;
      rendre();
      t = setInterval(rendre, 250);
      requestAnimationFrame(() => barre && barre.classList.add('on'));
    }
    function stop() {
      clearInterval(t); clearTimeout(finiT); t = null;
      if (barre) { const b = barre; barre = null; b.classList.remove('on'); setTimeout(() => b.remove(), 250); }
    }
    return { lancer, stop };
  })();

  window.Client = {
    mount(el, client, reste) {
      racine = el; lecture = false;
      if (!C || C.id !== client.id) { lundiVu = null; jourVu = null; jourSem = null; lundiMes = null; }
      C = client;
      document.title = 'Matthieu Janura Coaching';
      if (!Store.releve(C.id).accord && !Store.sessionCoach()) return accord();
      if (reste[0] === 's' && reste[1]) return seance(reste[1]);
      if (reste[0] === 'questionnaire') return Demande.mount(el, C);
      vue = ['suivi', 'formule'].includes(reste[0]) ? reste[0] : 'seances';
      if (vue === 'suivi') volet = VOLETS.some(([k]) => k === reste[1]) ? reste[1] : 'carnet';
      if (vue === 'suivi') vueSuivi(); else if (vue === 'formule') vueFormule(); else vueSeances();
      window.scrollTo(0, 0);
    },
    quitter() { Repos.stop(); },
    /* Pour le coach : les mêmes volets, sans la saisie */
    VOLETS,
    lire(client, v) { C = client; lecture = true; return v === 'anthropometrie' ? voletAnthropo() : v === 'forme' ? voletForme() : voletCarnet(); },
    resume: (p, sets) => resume(Store.exo(p.exo), sets, p),
  };
})();
