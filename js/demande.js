/* Demande en ligne : le long questionnaire, une étape par écran, puis le rendez-vous Calendly.
   Le même questionnaire se remplit aussi dans l'espace d'un client créé sans demande (pour), sans les coordonnées ni le rendez-vous.
   Les réponses sont gardées sur l'appareil pendant la saisie : on peut fermer et reprendre plus tard. */
(function () {
  const { h } = U;
  const { ETAPES, RUBRIQUES } = window.QUESTIONNAIRE;
  const BROUILLON = 'cmj-demande-brouillon';

  let r = {}, pos = 0, erreurs = {}, racine = null, pour = null;
  const cleB = () => (pour ? 'cmj-questionnaire-brouillon' : BROUILLON);

  const charger = () => { try { const b = JSON.parse(localStorage.getItem(cleB())); if (b) { r = b.r || {}; pos = b.pos || 0; } } catch (e) { /* rien */ } };
  const sauver = () => localStorage.setItem(cleB(), JSON.stringify({ r, pos }));

  const visibles = () => ETAPES.filter((e) => (!e.si || e.si(r)) && !(pour && e.id === 'coordonnees'));
  const champsDe = (e) => e.champs.filter((c) => (!c.si || c.si(r)) && !(pour && c.id === 'connu'));
  const vide = (c) => {
    const v = r[c.id];
    if (c.type === 'multi') return !Array.isArray(v) || !v.length;
    if (c.type === 'consent') return v !== true;
    if (c.type === 'charge') return !(v && (v.kg != null || v.reps != null));
    return v == null || String(v).trim() === '';
  };
  const compte = () => {
    let total = 0, faits = 0;
    visibles().forEach((e) => champsDe(e).forEach((c) => { if (c.type === 'consent') return; total++; if (!vide(c)) faits++; }));
    return { total, faits };
  };

  function erreur(c) {
    if (c.req === false || c.type === 'charge') return null;
    if (vide(c)) return c.type === 'consent' ? 'Coche la case pour envoyer ta demande.' : 'À remplir';
    const v = String(r[c.id]).trim();
    if (c.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Adresse e-mail incomplète';
    if (c.type === 'tel' && v.replace(/\D/g, '').length < 9) return 'Numéro incomplet';
    if (c.type === 'number' && U.readNum(v) == null) return 'Un nombre, sans lettres';
    return null;
  }

  /* ---------- Champs ---------- */
  function champ(c) {
    const err = erreurs[c.id];
    const id = 'q-' + c.id;
    const tete = c.type === 'consent' ? null : h('label', { class: 'q-label', for: id }, c.label, c.req === false ? h('span', { class: 'facult' }, ' (facultatif)') : null);
    const aide = c.aide ? h('div', { class: 'q-aide' }, c.aide) : null;
    let corps;
    const maj = (v) => { r[c.id] = v; if (erreurs[c.id]) { delete erreurs[c.id]; bloc.classList.remove('err'); errEl.textContent = ''; } sauver(); majCompteur(); };

    if (['text', 'email', 'tel', 'number'].includes(c.type)) {
      const inp = h('input', {
        id, class: 'input', type: c.type === 'number' ? 'text' : c.type, value: r[c.id] || '',
        inputmode: c.type === 'number' ? (c.decimal ? 'decimal' : 'numeric') : c.type === 'tel' ? 'tel' : c.type === 'email' ? 'email' : null,
        autocomplete: c.auto || 'off', placeholder: c.placeholder || (c.type === 'text' ? 'Ta réponse' : ''),
        oninput: (e) => maj(e.target.value),
      });
      corps = c.unit ? h('div', { class: 'avec-unite' }, inp, h('span', { class: 'unite' }, c.unit)) : inp;
    } else if (c.type === 'textarea') {
      corps = h('textarea', { id, class: 'input', rows: 3, placeholder: 'Ta réponse', oninput: (e) => maj(e.target.value) }, r[c.id] || '');
    } else if (c.type === 'choix' || c.type === 'multi') {
      const multi = c.type === 'multi';
      corps = h('div', { class: 'choix' + (c.colonnes ? ' colonnes' : '') + (c.court ? ' court' : ''), role: multi ? 'group' : 'radiogroup', 'aria-label': c.label, id },
        c.options.map((o) => {
          const actif = multi ? (r[c.id] || []).includes(o) : r[c.id] === o;
          return h('button', { type: 'button', class: 'opt' + (actif ? ' on' : ''), role: multi ? 'checkbox' : 'radio', 'aria-checked': actif ? 'true' : 'false',
            onclick: () => {
              if (multi) { const s = new Set(r[c.id] || []); if (s.has(o)) s.delete(o); else s.add(o); maj(c.options.filter((x) => s.has(x))); }
              else maj(o);
              afficherEtape(false);
            } }, o);
        }));
    } else if (c.type === 'charge') {
      const v = r[c.id] || {};
      const set = (k, val) => { const n = Object.assign({}, r[c.id] || {}); n[k] = U.readNum(val); if (n.kg == null && n.reps == null) maj(null); else maj(n); };
      corps = h('div', { class: 'charge-ligne' },
        h('div', { class: 'avec-unite' }, h('input', { id, class: 'input', inputmode: 'decimal', value: v.kg != null ? U.num(v.kg) : '', placeholder: '—', 'aria-label': c.label + ', charge', oninput: (e) => set('kg', e.target.value) }), h('span', { class: 'unite' }, 'kg')),
        h('span', { class: 'fois' }, '×'),
        h('div', { class: 'avec-unite' }, h('input', { class: 'input', inputmode: 'numeric', value: v.reps != null ? v.reps : '', placeholder: '—', 'aria-label': c.label + ', répétitions', oninput: (e) => set('reps', e.target.value) }), h('span', { class: 'unite' }, 'rép.')));
    } else if (c.type === 'consent') {
      corps = h('label', { class: 'case consent' },
        h('input', { id, type: 'checkbox', checked: r[c.id] === true, onchange: (e) => maj(e.target.checked) }),
        h('span', {}, (pour && c.client) || c.label));
      if (c.politique) corps = h('div', {}, corps, h('a', { class: 'lien q-pol', href: '#/confidentialite', target: '_blank', rel: 'noopener' }, 'Politique de confidentialité'));
    }
    const errEl = h('div', { class: 'q-err', 'aria-live': 'polite' }, err || '');
    const bloc = h('div', { class: 'q' + (c.demi ? ' demi' : '') + (c.tiers ? ' tiers' : '') + (c.type === 'charge' ? ' q-charge' : '') + (err ? ' err' : ''), 'data-id': c.id }, tete, aide, corps, errEl);
    return bloc;
  }

  /* ---------- Écran ---------- */
  let compteurEl, barreEl;
  function majCompteur() {
    if (!compteurEl) return;
    const { total, faits } = compte();
    compteurEl.textContent = `${faits} / ${total}`;
    barreEl.style.width = `${Math.round((faits / Math.max(1, total)) * 100)}%`;
  }

  function aside(etape) {
    return h('aside', { class: 'dm-aside' },
      h('a', { href: 'https://www.matthieujanura.com', class: 'dm-logo', 'aria-label': 'matthieujanura.com' }, h('img', { src: 'img/logo-horizontal.svg', alt: 'Matthieu Janura Coaching' })),
      h('h1', { class: 'dm-titre' }, pour ? 'Ton questionnaire' : 'Le sur-mesure'),
      h('p', { class: 'dm-intro' }, pour ? 'Ces questions me donnent ce dont j\'ai besoin pour construire ton programme. Compte 10 minutes.' : 'Ces questions me donnent ce dont j\'ai besoin pour préparer notre appel. Compte 10 minutes. À la fin, tu choisis ton créneau.'),
      h('nav', { class: 'dm-nav', 'aria-label': 'Rubriques du questionnaire' },
        RUBRIQUES.map((nom, i) => {
          const idx = visibles().findIndex((e) => e.rub === i);
          if (idx < 0) return null;
          const fait = visibles().filter((e) => e.rub === i).every((e) => champsDe(e).every((c) => c.req === false || c.type === 'charge' || !vide(c)));
          return h('button', { type: 'button', class: 'dm-rub' + (etape.rub === i ? ' on' : '') + (fait ? ' fait' : ''), onclick: () => aller(idx) }, nom);
        })),
      h('p', { class: 'dm-secret' }, pour ? 'Tes réponses sont réservées à Matthieu pour ton suivi.' : 'Tes réponses sont réservées à Matthieu pour étudier ta demande.'));
  }

  function aller(i) {
    const v = visibles();
    if (i < 0 || i >= v.length) return;
    // On ne saute pas en avant d'une étape incomplète
    for (let k = 0; k < i; k++) if (champsDe(v[k]).some((c) => erreur(c))) { pos = k; erreurs = {}; champsDe(v[k]).forEach((c) => { const e = erreur(c); if (e) erreurs[c.id] = e; }); afficherEtape(true); return; }
    pos = i; erreurs = {}; sauver(); afficherEtape(true);
  }

  function continuer() {
    const v = visibles(), e = v[pos];
    erreurs = {};
    champsDe(e).forEach((c) => { const m = erreur(c); if (m) erreurs[c.id] = m; });
    if (Object.keys(erreurs).length) {
      afficherEtape(false);
      const premier = racine.querySelector('.q.err');
      if (premier) { premier.scrollIntoView({ behavior: 'smooth', block: 'center' }); const f = premier.querySelector('input,textarea,button'); if (f) f.focus({ preventScroll: true }); }
      return;
    }
    if (pos < v.length - 1) { pos++; sauver(); afficherEtape(true); return; }
    envoyer();
  }

  function afficherEtape(haut) {
    const v = visibles();
    if (pos >= v.length) pos = v.length - 1;
    const e = v[pos];
    compteurEl = h('span', { class: 'dm-compte' });
    barreEl = h('span', { class: 'dm-barre-in' });
    const derniere = pos === v.length - 1;
    const carte = h('section', { class: 'dm-carte' },
      h('div', { class: 'dm-haut' },
        h('div', { class: 'dm-barre', 'aria-hidden': 'true' }, barreEl),
        compteurEl,
        h('button', { type: 'button', class: 'lien-btn', onclick: recap }, 'Mes réponses')),
      RUBRIQUES[e.rub] + '.' !== e.titre ? h('div', { class: 'dm-rubrique' }, RUBRIQUES[e.rub]) : null,
      h('h2', { class: 'dm-etape' }, e.titre),
      e.texte ? h('p', { class: 'dm-texte' }, e.texte) : null,
      h('form', { class: 'dm-champs', onsubmit: (ev) => { ev.preventDefault(); continuer(); }, novalidate: true },
        champsDe(e).map(champ),
        // Piège à robots : invisible pour une personne
        h('input', { class: 'pot', name: 'site', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true', oninput: (ev) => { r._site = ev.target.value; } }),
        h('button', { type: 'submit', hidden: true })),
      h('div', { class: 'dm-pied' },
        h('button', { type: 'button', class: 'btn ghost', disabled: pos === 0, onclick: () => aller(pos - 1) }, 'Retour'),
        h('button', { type: 'button', class: 'btn', onclick: continuer }, derniere ? (pour ? 'Envoyer' : 'Envoyer et choisir mon créneau') : 'Continuer')));
    U.clear(racine).append(h('div', { class: 'dm' + (pos === 0 ? ' debut' : '') }, aside(e), carte));
    majCompteur();
    if (haut) window.scrollTo({ top: 0 });
  }

  function valeurTexte(c) {
    const v = r[c.id];
    if (vide(c)) return '—';
    if (c.type === 'multi') return v.join(', ');
    if (c.type === 'consent') return 'Oui';
    if (c.type === 'charge') return `${v.kg != null ? U.num(v.kg) + ' kg' : '—'} × ${v.reps != null ? v.reps : '—'}`;
    return (c.unit ? `${v} ${c.unit}` : String(v));
  }

  function recap() {
    const v = visibles();
    const s = U.sheet('Mes réponses', h('div', { class: 'recap' },
      RUBRIQUES.map((nom, i) => {
        const etapes = v.filter((e) => e.rub === i);
        if (!etapes.length) return null;
        return h('div', { class: 'recap-bloc' },
          h('div', { class: 'recap-rub' }, nom),
          etapes.map((e) => champsDe(e).filter((c) => c.type !== 'consent').map((c) => h('button', { type: 'button', class: 'recap-ligne', onclick: () => { s.fermer(); aller(v.indexOf(e)); } },
            h('span', { class: 'recap-q' }, c.label), h('span', { class: 'recap-r' + (vide(c) ? ' vide' : '') }, valeurTexte(c))))));
      })), { large: true });
  }

  /* ---------- Envoi, puis Calendly ---------- */
  let part = false;
  async function envoyer() {
    if (r._site || part) return; // robot, ou double toucher
    const reponses = Object.assign({}, r); delete reponses._site;
    if (pour) { Store.setQuestionnaire(pour.id, reponses); localStorage.removeItem(cleB()); const t = pour.token; r = {}; pos = 0; location.hash = `#/c/${t}/suivi/analyse`; U.toast('Merci, c\'est enregistré.'); return; }
    const b = [...racine.querySelectorAll('.dm-pied .btn')].pop();
    part = true; b.disabled = true; b.textContent = 'Envoi…';
    try { const d = await Store.ajouterDemande(reponses); localStorage.removeItem(BROUILLON); r = {}; pos = 0; fin(reponses, d.id); }
    catch (e) { b.disabled = false; b.textContent = 'Réessayer'; U.sheet('Pas encore envoyé', h('p', { class: 'texte' }, `${e.message} Tes réponses sont gardées sur cet appareil : réessaie dans un instant.`)); }
    finally { part = false; }
  }

  function fin(rep, idDemande) {
    const zone = h('div', { class: 'cal-zone' });
    const url = (window.CMJ_CONFIG || {}).calendly;
    const secours = h('p', { class: 'note' }, 'Le calendrier ne s\'affiche pas ? ', h('a', { class: 'lien', href: url, target: '_blank', rel: 'noopener' }, 'Ouvre-le ici'), '.');
    const confirme = h('div', { class: 'cal-ok', hidden: true },
      h('h2', { class: 'dm-etape' }, 'C\'est réservé.'),
      h('p', { class: 'dm-texte' }, 'Tu reçois la confirmation par e-mail. On se parle au créneau choisi.'));
    U.clear(racine).append(h('div', { class: 'dm fin' },
      h('aside', { class: 'dm-aside' },
        h('a', { href: 'https://www.matthieujanura.com', class: 'dm-logo' }, h('img', { src: 'img/logo-horizontal.svg', alt: 'Matthieu Janura Coaching' })),
        h('h1', { class: 'dm-titre' }, 'Le sur-mesure'),
        h('p', { class: 'dm-intro' }, 'Ta demande est bien envoyée.')),
      h('section', { class: 'dm-carte' },
        h('div', { class: 'dm-rubrique' }, 'Dernière étape'),
        h('h2', { class: 'dm-etape' }, `Merci ${rep.prenom || ''}. Choisis ton créneau.`),
        h('p', { class: 'dm-texte' }, 'Un appel de 30 minutes, gratuit. J\'aurai lu tes réponses avant.'),
        zone, secours, confirme)));
    window.scrollTo({ top: 0 });
    calendly(zone, rep, () => { Store.marquerRdv(idDemande, true); zone.hidden = true; secours.hidden = true; confirme.hidden = false; window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }

  function calendly(zone, rep, onReserve) {
    const url = (window.CMJ_CONFIG || {}).calendly;
    // Seuls le nom, l'e-mail et le motif partent chez Calendly : le reste des réponses reste dans l'appli.
    // a1 = la question « Pour quelle raison souhaitez-vous un appel », 2 = « Je suis joueur(se)… sur-mesure ».
    // Espaces en %20 : le widget Calendly ne comprend pas le « + ».
    const params = {
      name: [rep.prenom, rep.nom].filter(Boolean).join(' '),
      email: rep.email || '',
      a1: '2',
    };
    const q = Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
    const lancer = () => {
      try {
        window.Calendly.initInlineWidget({ url: `${url}?${q}`, parentElement: zone });
      } catch (e) { /* le lien de secours reste affiché */ }
    };
    if (window.Calendly) lancer();
    else {
      const s = document.createElement('script');
      s.src = 'https://assets.calendly.com/assets/external/widget.js';
      s.onload = lancer; s.onerror = () => {};
      document.head.appendChild(s);
    }
    window.addEventListener('message', function ecoute(e) {
      if (e.origin !== 'https://calendly.com' || !e.data || e.data.event !== 'calendly.event_scheduled') return;
      window.removeEventListener('message', ecoute);
      onReserve();
    });
  }

  window.Demande = {
    /* Réponses d'une demande, rubrique par rubrique, pour le coach */
    lire(rep) {
      const garde = r, garde2 = pour; r = rep; pour = null;
      const out = RUBRIQUES.map((nom, i) => ({ nom, lignes: visibles().filter((e) => e.rub === i).flatMap((e) => champsDe(e).filter((c) => c.type !== 'consent').map((c) => ({ q: c.label, v: valeurTexte(c), vide: vide(c) }))) })).filter((x) => x.lignes.length);
      r = garde; pour = garde2; return out;
    },
    mount(el, client) { racine = el; pour = client || null; r = {}; pos = 0; charger(); erreurs = {}; document.title = pour ? 'Ton questionnaire' : 'Le sur-mesure · ta demande'; afficherEtape(true); },
  };
})();
