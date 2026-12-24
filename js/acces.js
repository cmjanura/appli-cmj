/* Connexion de l'entraîneur (en ligne seulement), écrans d'attente et politique de confidentialité. */
(function () {
  const { h } = U;
  const seul = (el, ...k) => U.clear(el).append(h('div', { class: 'seul' }, h('img', { src: 'img/logo-horizontal.svg', alt: 'Matthieu Janura Coaching', class: 'seul-logo' }), h('section', { class: 'carte' }, k)));
  const secret = (id, label, auto) => { const i = h('input', { id, class: 'input', type: 'password', autocomplete: auto, autocapitalize: 'off', spellcheck: 'false' }); return { i, el: h('div', { class: 'cf' }, h('label', { class: 'cf-l', for: id }, label), i) }; };

  window.Acces = {
    attente(el, texte) { seul(el, h('p', { class: 'texte', role: 'status' }, texte || 'Chargement…')); },
    panne(el, message, reessayer) { seul(el, h('h1', { class: 'dm-etape' }, 'Ça ne répond pas.'), h('p', { class: 'texte' }, message), h('button', { class: 'btn large', onclick: reessayer }, 'Réessayer')); },

    connexion(el, apres, message) {
      document.title = 'Connexion · coach';
      const c = secret('ac-code', 'Ton code', 'current-password'), err = h('p', { class: 'q-err', role: 'alert' }, message || ''), b = h('button', { class: 'btn large', type: 'submit' }, 'Me connecter');
      seul(el, h('h1', { class: 'dm-etape' }, 'Côté entraîneur'), h('form', { class: 'formulaire', onsubmit: async (e) => {
        e.preventDefault(); if (!c.i.value) { c.i.focus(); return; }
        b.disabled = true; b.textContent = 'Connexion…'; err.textContent = '';
        try { const code = c.i.value, r = await Store.connecter(code); if (r.provisoire) Acces.code(el, apres, code); else apres(); }
        catch (x) { err.textContent = x.message; b.disabled = false; b.textContent = 'Me connecter'; c.i.select(); }
      } }, h('input', { type: 'text', autocomplete: 'username', value: 'matthieu', hidden: true }), c.el, err, b));
      c.i.focus();
    },
    /* ancien fourni : première connexion avec le code provisoire */
    code(el, apres, ancien, force) {
      const a = ancien ? null : secret('ac-a', force ? 'Ton code provisoire' : 'Code actuel', 'current-password'), n = secret('ac-n', 'Nouveau code', 'new-password'), n2 = secret('ac-n2', 'Encore une fois', 'new-password'), err = h('p', { class: 'q-err', role: 'alert' });
      seul(el, h('h1', { class: 'dm-etape' }, ancien || force ? 'Choisis ton code' : 'Changer mon code'), h('p', { class: 'texte doux' }, '10 caractères au moins, et un code que tu n\'utilises nulle part ailleurs : il ouvre les données de santé de tes clients. Enregistre-le dans ton gestionnaire de mots de passe.'),
        h('form', { class: 'formulaire', onsubmit: async (e) => {
          e.preventDefault(); err.textContent = '';
          if (n.i.value.length < 10) { err.textContent = '10 caractères au moins.'; n.i.focus(); return; }
          if (n.i.value !== n2.i.value) { err.textContent = 'Les deux codes sont différents.'; n2.i.focus(); return; }
          try { await Store.changerCode(ancien || a.i.value, n.i.value); U.toast('Code changé. Tes autres appareils devront se reconnecter.'); apres(); } catch (x) { err.textContent = x.message; }
        } }, h('input', { type: 'text', autocomplete: 'username', value: 'matthieu', hidden: true }), a && a.el, n.el, n2.el, err, h('button', { class: 'btn large', type: 'submit' }, 'Enregistrer'),
        ancien || force ? null : h('button', { class: 'lien-btn', type: 'button', onclick: apres }, 'Annuler')));
      (a || n).i.focus();
    },

    confidentialite(el) {
      document.title = 'Politique de confidentialité';
      const P = [
        ['Qui est responsable de tes données', ['Matthieu Janura Coaching, entreprise individuelle de Matthieu Janura, 2 Villa Volney, 35700 Rennes, SIREN 106 039 142. Pour toute question ou demande : cm.janura@gmail.com.']],
        ['Ce que l\'application enregistre', ['Le questionnaire : identité, coordonnées, âge, taille, poids, sport, niveau, objectif, entraînement, matériel, disponibilités, quotidien, et tes réponses sur ta santé (douleurs, blessures, contre-indications, suivi médical).',
          'Ton espace, si on travaille ensemble : séances et résultats, état de forme, douleurs, commentaires, mesures du corps, photos et vidéos de tests, fiche d\'analyse, dates et montants de tes versements.']],
        ['Pourquoi', ['Le questionnaire sert à préparer notre appel. Ton espace sert à construire, suivre et adapter ton programme.', 'Tes données de santé et tes vidéos ne sont utilisées qu\'avec ton accord, que tu donnes en cochant la case prévue. Si tu as moins de 18 ans, l\'accord d\'un parent est demandé. Je ne suis pas un professionnel de santé : ces informations ne servent ni à un diagnostic ni à un traitement.']],
        ['Qui y a accès', ['Moi seul. Ton lien personnel ouvre ton espace sans mot de passe : ne le partage pas. S\'il a circulé, dis-le-moi, je t\'en crée un nouveau.', 'Elles ne sont ni vendues, ni louées, ni transmises à un outil d\'intelligence artificielle avec ton nom.']],
        ['Où elles sont gardées', ['Chez Google (Google Sheets et Google Drive), sur mon compte professionnel protégé par une double vérification. Google est une entreprise américaine : les transferts sont encadrés par le cadre de protection des données entre l\'Union européenne et les États-Unis.',
          'Les pages de l\'application sont hébergées par GitHub (États-Unis), qui ne reçoit aucune de tes réponses. Le rendez-vous passe par Calendly (États-Unis), qui reçoit ton nom et ton adresse e-mail. Les démonstrations sont lues par YouTube en mode de confidentialité renforcée.',
          'Une copie de ton espace reste sur ton téléphone, pour t\'entraîner sans réseau.']],
        ['Combien de temps', ['Demande sans suite : effacée au bout de 90 jours.', 'Données de santé, photos et vidéos : pendant ton accompagnement, puis supprimées, sauf litige en cours.', 'Contrat et facturation : 5 ans après la fin du suivi, 10 ans pour les factures.']],
        ['Tes droits', ['Tu peux demander à voir tes données, les corriger, les récupérer ou les faire effacer, et retirer ton accord à tout moment, par e-mail à cm.janura@gmail.com. Je réponds sous un mois. Si tu retires ton accord, je ne pourrai plus adapter ton programme à ces informations.',
          'Si tu estimes que tes droits ne sont pas respectés, tu peux saisir la CNIL : www.cnil.fr.']],
      ];
      U.clear(el).append(h('div', { class: 'seul large pol' }, h('img', { src: 'img/logo-horizontal.svg', alt: 'Matthieu Janura Coaching', class: 'seul-logo' }), h('h1', { class: 'dm-titre' }, 'Politique de confidentialité'),
        h('p', { class: 'texte doux' }, 'Application de suivi · 24 décembre 2026. Elle complète la politique du site matthieujanura.com.'), P.map(([t, l]) => h('section', {}, h('h2', {}, t), l.map((x) => h('p', { class: 'texte' }, x))))));
      window.scrollTo(0, 0);
    },
  };
})();
