/* Questionnaire de la demande en ligne (sur-mesure).
   Les questions reprennent le formulaire d'entrée (02 Joueurs/Sur-mesure/Formulaire d'entrée - Questions Google Forms.md),
   la fiche d'entretien (blocs 2 à 5) et les questions de réservation Calendly.
   Une étape = un écran. « si » : l'étape ou la question ne s'affiche que si la condition est vraie.
   req : obligatoire (vrai par défaut). */
(function () {
  const oui = (v) => v === 'Oui';
  const plus2ans = (r) => ['2 à 4 ans', 'Plus de 4 ans'].includes(r.muscu_anciennete);

  const ZONES = ['Tête (commotion)', 'Cou', 'Épaule', 'Coude, poignet ou main', 'Haut du dos', 'Bas du dos', 'Hanche ou aine',
    'Cuisse avant', 'Ischios', 'Genou', 'Mollet ou tendon d\'Achille', 'Cheville ou pied', 'Autre'];
  const TYPES = ['Entorse', 'Élongation ou déchirure musculaire', 'Tendinite ou tendinopathie', 'Luxation', 'Fracture',
    'Ligament rompu', 'Commotion', 'Je ne sais pas', 'Autre'];

  function blessure(n) {
    const p = `b${n}_`;
    const si = n === 1 ? (r) => oui(r.blessure_passee) : (r) => oui(r.blessure_passee) && oui(r[`b${n - 1}_autre`]);
    const champs = [
      { id: p + 'zone', label: 'Zone', type: 'choix', options: ZONES, colonnes: true },
      { id: p + 'cote', label: 'Côté', type: 'choix', options: ['Gauche', 'Droite', 'Les deux', 'Sans objet'] },
      { id: p + 'type', label: 'Type', type: 'choix', options: TYPES, colonnes: true },
      { id: p + 'quand', label: 'Quand ?', aide: 'Mois et année.', type: 'text', placeholder: 'Ex. : mars 2025', demi: true },
      { id: p + 'operee', label: 'Opérée ?', type: 'choix', options: ['Non', 'Oui'], demi: true },
      { id: p + 'aujourdhui', label: 'Aujourd\'hui', type: 'choix', options: ['Guérie', 'Gêne de temps en temps', 'Douleur encore présente'] },
    ];
    if (n < 3) champs.push({ id: p + 'autre', label: 'Une autre blessure à signaler ?', type: 'choix', options: ['Non', 'Oui'] });
    else champs.push({ id: 'blessures_autres', label: 'D\'autres blessures à signaler ?', type: 'textarea', req: false });
    return { id: 'blessure' + n, rub: 6, titre: `Blessure ${n}`, texte: n === 1 ? 'De la plus récente à la plus ancienne.' : null, si, champs };
  }

  const ETAPES = [
    { id: 'coordonnees', rub: 0, titre: 'Faisons connaissance.', champs: [
      { id: 'prenom', label: 'Prénom', type: 'text', demi: true, auto: 'given-name' },
      { id: 'nom', label: 'Nom', type: 'text', demi: true, auto: 'family-name' },
      { id: 'email', label: 'Adresse e-mail', type: 'email', auto: 'email', placeholder: 'toi@exemple.fr' },
      { id: 'tel', label: 'Ton numéro de téléphone, pour WhatsApp', type: 'tel', auto: 'tel', placeholder: '06 12 34 56 78' },
    ] },
    { id: 'reperes', rub: 1, titre: 'Quelques repères sur toi.', champs: [
      { id: 'age', label: 'Âge', type: 'number', unit: 'ans', tiers: true },
      { id: 'taille', label: 'Taille', type: 'number', unit: 'cm', tiers: true },
      { id: 'poids', label: 'Poids de corps', type: 'number', unit: 'kg', tiers: true, decimal: true },
    ] },
    { id: 'sport', rub: 1, titre: 'Ton sport.', champs: [
      { id: 'sport', label: 'Ton sport principal', type: 'text', aide: 'Par exemple : rugby, trail, football…' },
      { id: 'poste', label: 'Ton poste ou ta discipline', type: 'text', req: false, aide: 'Par exemple : pilier droit, trail de 50 km, gardien…' },
      { id: 'niveau', label: 'Ton niveau', type: 'text', aide: 'Division, catégorie ou niveau de compétition, ou loisir.' },
      { id: 'sport_annees', label: 'Depuis combien d\'années tu pratiques ce sport ?', type: 'number', unit: 'ans', demi: true },
    ] },
    { id: 'objectif', rub: 2, titre: 'Ton objectif.', champs: [
      { id: 'objectif', label: 'Ton objectif pour les 3 prochains mois, en une phrase', type: 'textarea' },
      { id: 'axes', label: 'Ce que tu veux travailler', aide: 'Plusieurs réponses possibles.', type: 'multi', options: [
        'Prendre de la masse', 'Gagner en force sur les impacts', 'Gagner en vitesse', 'Tenir physiquement toute la durée du match',
        'Ne plus me blesser, régler une zone qui coince', 'Gagner en mobilité', 'Autre'] },
    ] },
    { id: 'maintenant', rub: 2, titre: 'Pourquoi maintenant ?', champs: [
      { id: 'pourquoi', label: 'Pourquoi tu veux te faire accompagner maintenant ?', type: 'textarea' },
      { id: 'echeance', label: 'As-tu une échéance précise ?', aide: 'Course, reprise, sélection, match important.', type: 'text', req: false },
    ] },
    { id: 'muscu', rub: 3, titre: 'Ton expérience en musculation.', champs: [
      { id: 'muscu_anciennete', label: 'Depuis combien de temps tu fais de la musculation régulièrement ?', type: 'choix',
        options: ['Jamais', 'Moins d\'1 an', '1 à 2 ans', '2 à 4 ans', 'Plus de 4 ans'] },
      { id: 'muscu_base', label: 'Tu sais exécuter le squat, le soulevé de terre et le développé couché ?', type: 'choix',
        options: ['Oui, les trois', 'En partie', 'Non'] },
    ] },
    { id: 'charges', rub: 3, titre: 'Tes charges actuelles.', si: plus2ans,
      texte: 'Je ne te demande pas de faire un test de force maximale : c\'est inutile et c\'est le meilleur moyen de se blesser une semaine avant de commencer. Donne-moi une série récente où il te restait une ou deux répétitions en réserve. Pas ton record : ta série de travail habituelle. Si tu ne pratiques pas un mouvement, laisse vide.',
      champs: [
        { id: 'squat', label: 'Squat arrière', type: 'charge' },
        { id: 'sdt', label: 'Soulevé de terre', type: 'charge' },
        { id: 'dc', label: 'Développé couché', type: 'charge' },
        { id: 'traction', label: 'Traction lestée', aide: 'Lest en kg, 0 si poids du corps.', type: 'charge' },
      ] },
    { id: 'semaine_sport', rub: 3, titre: 'Ta semaine dans ton sport.', champs: [
      { id: 'entr_nb', label: 'Entraînements par semaine dans ton sport', type: 'number', unit: 'par sem.', demi: true },
      { id: 'entr_duree', label: 'Durée moyenne d\'une séance', type: 'number', unit: 'min', demi: true },
      { id: 'matchs', label: 'Tes matchs ou compétitions', type: 'choix', options: ['Chaque week-end', '1 sur 2', 'Irrégulier', 'Hors saison'] },
      { id: 'muscu_club', label: 'De la musculation encadrée à ton club ?', type: 'choix', options: ['Non', 'Oui'] },
    ] },
    { id: 'temps', rub: 4, titre: 'Ton temps pour la prépa.', champs: [
      { id: 'jours', label: 'Les jours où tu es réellement disponible', type: 'multi', options: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'], court: true },
      { id: 'nb_seances', label: 'Séances tenables par semaine', type: 'choix', options: ['1', '2', '3', '4 ou plus'], court: true },
      { id: 'duree_max', label: 'Durée maximum d\'une séance', type: 'choix', options: ['30 min', '45 min', '60 min', '75 min', '90 min'], court: true },
      { id: 'moment', label: 'À quel moment ?', aide: 'Plusieurs réponses possibles.', type: 'multi', options: ['Matin', 'Midi', 'Après-midi', 'Soir'], court: true },
    ] },
    { id: 'lieu', rub: 4, titre: 'Là où tu t\'entraînes.', champs: [
      { id: 'lieu', label: 'Lieu', aide: 'Plusieurs réponses possibles.', type: 'multi', options: ['Salle de sport', 'Salle du club', 'Domicile', 'Extérieur ou stade'] },
      { id: 'materiel', label: 'Matériel disponible', aide: 'Plusieurs réponses possibles.', type: 'multi', colonnes: true, options: [
        'Barre et disques', 'Rack', 'Haltères', 'Kettlebell', 'Poulies', 'Machines guidées', 'Élastiques', 'Banc', 'Barre de traction',
        'Smith machine', 'Espace de course', 'Rien (poids du corps)'] },
      { id: 'indispos', label: 'Des périodes où tu ne pourras pas t\'entraîner ?', aide: 'Vacances, déplacements.', type: 'text', req: false },
    ] },
    { id: 'quotidien', rub: 5, titre: 'Ton quotidien.', champs: [
      { id: 'travail', label: 'Ton travail ou tes études', type: 'choix', options: ['Léger', 'Modéré', 'Lourd'], court: true },
      { id: 'sommeil', label: 'Ton sommeil, par nuit', type: 'choix', options: ['Moins de 6 h', '6 à 7 h', '7 à 8 h', 'Plus de 8 h'], court: true },
      { id: 'sommeil_regul', label: 'Des horaires de sommeil', type: 'choix', options: ['Réguliers', 'Irréguliers'], court: true },
      { id: 'stress', label: 'Ton stress', type: 'choix', options: ['Faible', 'Modéré', 'Élevé'], court: true },
      { id: 'energie', label: 'Ton énergie au quotidien', type: 'choix', options: ['Bonne', 'Variable', 'Basse'], court: true },
    ] },
    { id: 'sante', rub: 6, titre: 'Ta santé.', champs: [
      { id: 'douleur', label: 'As-tu une douleur en ce moment ?', type: 'choix', options: ['Non', 'Oui'], court: true },
      { id: 'douleur_detail', label: 'Où, depuis quand, et qu\'est-ce qui la réveille ?', type: 'textarea', si: (r) => oui(r.douleur) },
      { id: 'contre_indic', label: 'As-tu une contre-indication médicale connue au sport ?', type: 'choix', options: ['Non', 'Oui'], court: true },
      { id: 'contre_indic_detail', label: 'Laquelle ?', type: 'text', si: (r) => oui(r.contre_indic) },
      { id: 'suivi_medical', label: 'As-tu un suivi kiné ou médical en cours ?', type: 'choix', options: ['Non', 'Oui'], court: true },
    ] },
    { id: 'blessures', rub: 6, titre: 'Tes blessures.', champs: [
      { id: 'blessure_passee', label: 'As-tu déjà eu une blessure qui t\'a arrêté au moins 2 semaines, ou une commotion ?', type: 'choix', options: ['Non', 'Oui'], court: true },
    ] },
    blessure(1), blessure(2), blessure(3),
    { id: 'fin', rub: 7, titre: 'Pour finir.', champs: [
      { id: 'connu', label: 'Comment tu m\'as connu ?', type: 'choix', options: ['Bouche à oreille', 'Mon club', 'Instagram', 'Recherche Google', 'Autre'] },
      { id: 'precision', label: 'Une précision que je devrais connaître ?', type: 'textarea', req: false },
      { id: 'consentement', type: 'consent', label: 'J\'accepte que Matthieu Janura utilise mes réponses, y compris celles sur ma santé, pour étudier ma demande. Si on ne travaille pas ensemble, elles sont supprimées dans les 3 mois.', politique: true,
        client: 'J\'accepte que Matthieu Janura utilise mes réponses, y compris celles sur ma santé, pour construire et adapter mon programme.' },
      { id: 'parent', type: 'consent', label: 'J\'ai moins de 18 ans, et un de mes parents est d\'accord pour que j\'envoie ces réponses.', si: (r) => { const a = U.readNum(r.age); return a != null && a < 18; } },
    ] },
  ];

  const RUBRIQUES = ['Tes coordonnées', 'Toi', 'Ton objectif', 'Ton entraînement', 'Ton organisation', 'Ton quotidien', 'Ta santé', 'Pour finir'];

  window.QUESTIONNAIRE = { ETAPES, RUBRIQUES };
})();
