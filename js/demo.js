/* Données fictives de la maquette.
   Bibliothèque : les 18 démos de Forj Force (vidéos YouTube non répertoriées de Matthieu).
   Client démo : programme fictif de 12 semaines, 3 séances par semaine (deux de musculation, une de course), commencé 3 semaines avant aujourd'hui,
   avec une semaine où l'entraîneur est indisponible (semaine d'avant reprise, suivi rallongé). Ce n'est pas une prescription réelle. */
(function () {
  const EXOS = [
    { id: 'squat', nom: 'Squat complet', video: 'DYXjZAKnnuw', mesure: 'kg', cat: 'Force' },
    { id: 'dc', nom: 'Développé couché', video: 'r_CI0YWqe1k', mesure: 'kg', cat: 'Force' },
    { id: 'militaire', nom: 'Développé militaire', video: 'dRnuQx3cBXY', mesure: 'kg', cat: 'Force' },
    { id: 'tractions', nom: 'Tractions', video: 'drkCfP6gWM4', mesure: 'kg', cat: 'Force', aideCharge: 'Lest' },
    { id: 'tirage', nom: 'Tirage vertical à la poulie', video: 'Tj8sBBVUqLs', mesure: 'kg', cat: 'Force' },
    { id: 'rowing', nom: 'Rowing bûcheron', video: '8QbwTiDo1Vc', mesure: 'kg', cat: 'Force' },
    { id: 'sdt_jt', nom: 'Soulevé de terre jambes tendues', video: 'pPxcENh6kYY', mesure: 'kg', cat: 'Prévention' },
    { id: 'legcurl', nom: 'Leg curl assis ou allongé', video: 'SRe4cXj8ibE', mesure: 'kg', cat: 'Prévention' },
    { id: 'pont', nom: 'Pont ischios, talons sur un banc', video: 'F3ZjQnTRkyI', mesure: null, cat: 'Prévention' },
    { id: 'tyi', nom: 'Élévations en T, Y et I, buste sur un banc incliné', video: 'qsSJzgbv-n8', mesure: 'kg', cat: 'Prévention' },
    { id: 'pallof', nom: 'Pallof press à la poulie', video: 'aB6L-tg6HuU', mesure: 'kg', cat: 'Gainage' },
    { id: 'copenhagen', nom: 'Planche copenhagen', video: 'gRAOTlS0LPU', mesure: null, cat: 'Gainage' },
    { id: 'planche_lat', nom: 'Planche latérale, jambe du dessus levée', video: '_TS9igMQwJg', mesure: 'temps', cat: 'Gainage' },
    { id: 'cou', nom: 'Gainage du cou, avant et arrière', video: '8e8DDOqLo0w', mesure: null, cat: 'Gainage' },
    { id: 'car_epaule', nom: 'Rotations articulaires contrôlées d\'épaule', video: 'espilmGsrsY', mesure: null, cat: 'Mobilité' },
    { id: 'car_hanche', nom: 'Rotations articulaires contrôlées de hanche', video: 'UWJcgeoA0H4', mesure: null, cat: 'Mobilité' },
    { id: 'canard', nom: 'Marche en canard', video: 'CHA_kYLlEnQ', mesure: null, cat: 'Mobilité' },
    /* course : le meilleur temps est le plus court, et on compare à distance égale. long : saisie en minutes et secondes. */
    { id: 'sprint', nom: 'Sprint, départ arrêté', mesure: 'temps', course: true, cat: 'Vitesse' },
    { id: 'fractionne', nom: 'Course fractionnée', mesure: 'temps', course: true, long: true, cat: 'Endurance' },
    { id: 'footing', nom: 'Course continue', mesure: 'km', course: true, cat: 'Endurance' },
    { id: 'inter3030', nom: 'Intermittent 30/30', mesure: 'm', course: true, cat: 'Endurance' },
  ];

  /* Gabarits des séances. Semaines 1 à 4 : 4 × 5 ; semaines 5 à 8 : 4 × 4 ; semaines 9 à 12 : 5 × 3. */
  function seanceA(w) {
    const reps = w <= 4 ? '5' : w <= 8 ? '4' : '3', series = w <= 8 ? 4 : 5;
    return [
      { lettre: 'A', nom: 'Mobilité', exos: [
        { exo: 'car_hanche', series: 2, reps: '5 par côté', repos: 30, consigne: 'Le plus grand cercle possible, sans bouger le bassin.' },
        { exo: 'canard', series: 2, reps: '10 m', repos: 30 },
      ] },
      { lettre: 'B', nom: 'Force', exos: [
        { exo: 'squat', series, reps, rer: 2, tempo: '3-1-X', repos: 180, consigne: 'Descends en 3 secondes, pousse le plus vite possible.' },
        { exo: 'dc', series, reps, rer: 2, tempo: '3-1-X', repos: 180 },
      ] },
      { lettre: 'C', nom: 'Prévention', exos: [
        { exo: 'sdt_jt', series: 3, reps: '8', rer: 3, tempo: '3-0-1', repos: 120 },
        { exo: 'tyi', series: 2, reps: '8 de chaque', rer: 3, repos: 60 },
      ] },
      { lettre: 'D', nom: 'Gainage', exos: [
        { exo: 'copenhagen', series: 2, reps: '20 s par côté', repos: 45 },
        { exo: 'pallof', series: 2, reps: '10 par côté', rer: 3, repos: 45 },
        { exo: 'cou', series: 2, reps: '15 s', repos: 30 },
      ] },
    ];
  }
  function seanceB(w) {
    const reps = w <= 4 ? '6' : w <= 8 ? '5' : '4';
    return [
      { lettre: 'A', nom: 'Mobilité', exos: [
        { exo: 'car_epaule', series: 2, reps: '5 par côté', repos: 30 },
      ] },
      { lettre: 'B', nom: 'Force', exos: [
        { exo: 'militaire', series: 4, reps, rer: 2, tempo: '2-0-X', repos: 150 },
        { exo: 'tractions', series: 4, reps, rer: 2, tempo: '2-0-X', repos: 150 },
        { exo: 'rowing', series: 3, reps: '8 par côté', rer: 2, tempo: '2-0-X', repos: 90 },
      ] },
      { lettre: 'C', nom: 'Prévention', exos: [
        { exo: 'pont', series: 3, reps: '8', repos: 60, consigne: '1 seconde en haut.' },
        { exo: 'legcurl', series: 3, reps: '10', rer: 2, tempo: '3-0-1', repos: 60 },
      ] },
      { lettre: 'D', nom: 'Gainage', exos: [
        { exo: 'planche_lat', series: 2, reps: 'max par côté', repos: 60 },
      ] },
    ];
  }

  function seanceC(w) {
    return [
      { lettre: 'A', nom: 'Mobilité', exos: [
        { exo: 'car_hanche', series: 2, reps: '5 par côté', repos: 30 },
      ] },
      { lettre: 'B', nom: 'Vitesse', exos: [
        { exo: 'sprint', series: w <= 4 ? 4 : 5, reps: '20 m', repos: 180, consigne: 'À fond sur chaque sprint, récupération complète.' },
      ] },
      { lettre: 'C', nom: 'Endurance', exos: [
        { exo: 'fractionne', series: w <= 4 ? 4 : 5, reps: '400 m', cible: '1:30', repos: 120 },
      ] },
    ];
  }

  /* Deuxième cliente fictive : une séance de force et un footing par semaine */
  function seanceF(w) {
    return [
      { lettre: 'A', nom: 'Mobilité', exos: [{ exo: 'car_hanche', series: 1, reps: '5 par côté', repos: 30 }] },
      { lettre: 'B', nom: 'Endurance', exos: [{ exo: 'footing', series: 1, reps: `${20 + 5 * w} min`, consigne: 'Tu dois pouvoir parler en courant.' }] },
    ];
  }

  function seanceI(w) {
    return [
      { lettre: 'A', nom: 'Mobilité', exos: [{ exo: 'car_hanche', series: 1, reps: '5 par côté', repos: 30 }] },
      { lettre: 'B', nom: 'Endurance', exos: [{ exo: 'inter3030', series: 2, reps: '6 min', repos: 180, consigne: 'Note la distance totale de chaque bloc.' }] },
    ];
  }

  /* Fiche récapitulative fictive, d'après « Fiche récapitulative - exemple fictif.pdf » */
  const FICHE = {
    partagee: true, age: '22', taille: '183', poids: '105', sport: 'Rugby', poste: 'Pilier droit', niveau: 'Fédérale 2',
    objectif: 'Ne plus subir en mêlée en fin de match et passer devant à l\'impact.', echeance: 'les matchs retour, en janvier',
    contraintes: [['Séances', '3 par semaine, 1 h 15 maximum'], ['Jours', 'Lundi, jeudi et samedi'], ['Quotidien', 'Travail physique, 6 à 7 h de sommeil : un programme passe, sans surcharge']],
    ressources: [['Lieu', 'Salle de sport'], ['Matériel', 'Barre, rack, haltères, banc, poulies, barre de traction'], ['Sport', '2 entraînements de 1 h 30, match chaque week-end'], ['Musculation', '2 à 4 ans']],
    blessures: [
      { zone: 'Épaule', cote: 'Droite', type: 'Luxation', quand: 'septembre 2022', operee: true, etat: 'Gêne de temps en temps' },
      { zone: 'Cheville ou pied', cote: 'Droite', type: 'Entorse', quand: 'mars 2024', operee: false, etat: 'Guérie' },
      { zone: 'Ischios', cote: 'Gauche', type: 'Élongation ou déchirure musculaire', quand: 'octobre 2025', operee: false, etat: 'Guérie' }],
    autres: '',
    tests: {
      genou_mur: { g: 42, d: 35, v: 'À travailler' }, hanche_ri: { gp: 30, ga: 22, dp: 24, da: 18, v: 'À travailler' }, hanche_re: { gp: 46, ga: 38, dp: 44, da: 36, v: 'OK' },
      hanche_fl: { gp: 122, ga: 108, dp: 120, da: 106, v: 'OK' }, hanche_ex: { g: 14, d: 8, v: 'À travailler' }, genou_fl: { gp: 134, ga: 120, dp: 132, da: 118, v: 'OK' },
      epaule_fl: { gp: 178, ga: 165, dp: 176, da: 160, v: 'OK' }, epaule_ri: { gp: 66, ga: 62, dp: 54, da: 48, v: 'À travailler' }, epaule_re: { gp: 100, ga: 92, dp: 102, da: 95, v: 'OK' },
      epaule_ext: { g: 52, d: 46, v: 'OK' }, epaule_abd: { g: 172, d: 158, dld: 'Angle de fermeture', note: 'Hausse l\'épaule droite en fin de mouvement', v: 'À travailler' }, epaule_add: { g: 36, d: 34, v: 'OK' },
      hanche_jt: { gp: 72, ga: 64, dp: 84, da: 76, note: 'Bon à droite, manque à gauche', v: 'À travailler' }, hanche_abd: { g: 40, d: 38, v: 'OK' }, hanche_add: { g: 21, d: 19, v: 'OK' },
      genou_ext: { g: 0, d: 0, v: 'OK' }, poignet_fl: { gp: 78, ga: 70, dp: 76, da: 68, v: 'OK' }, poignet_ex: { gp: 70, ga: 62, dp: 68, da: 60, v: 'OK' }, orteil: { gp: 68, ga: 56, dp: 66, da: 54, v: 'OK' },
      dos: { lev: 'Oui', ou: 'Charnière thoraco-lombaire', txt: 'Bas du dos et cou mobiles, haut du dos raide', v: 'À travailler' }, dos_lomb: { lev: 'Non', v: 'OK' }, dos_thor: { txt: 'Le bas du dos bouge en même temps', v: 'À travailler' } },
    cars: {
      rc_cou: { m: { 'Flexion': 'B', 'Extension': 'B', 'Flexion latérale': 'B', 'Rotation': 'B' }, comp: [], ctrl: true, v: 'OK' },
      rc_dos: { m: { 'Flexion': 'B', 'Extension': 'M', 'Flexion latérale': 'B', 'Rotation': 'GD' }, comp: ['Rotation du bassin'], v: 'À travailler' },
      rc_omo: { m: { 'Protraction': 'B', 'Rétraction': 'B', 'Élévation': 'B', 'Dépression': 'D' }, comp: [], v: 'À travailler' },
      rc_epa: { m: { 'Flexion': 'B', 'Extension': 'B', 'Adduction': 'B', 'Abduction': 'D', 'Rotation interne': 'D', 'Rotation externe': 'B' }, comp: ['Flexion latérale thoracique'], v: 'À travailler' },
      rc_cde: { m: { 'Flexion': 'B', 'Extension': 'B', 'Pronation': 'B', 'Supination': 'B' }, comp: [], ctrl: true, v: 'OK' },
      rc_poi: { m: { 'Flexion': 'B', 'Extension': 'B', 'Déviation radiale': 'B', 'Déviation ulnaire': 'B' }, comp: [], ctrl: true, v: 'OK' },
      rc_han: { m: { 'Flexion': 'B', 'Extension': 'GD', 'Adduction': 'B', 'Abduction': 'B', 'Rotation interne': 'GD', 'Rotation externe': 'B' }, comp: ['Extension lombaire'], v: 'À travailler' },
      rc_gen: { m: { 'Flexion': 'B', 'Extension': 'B', 'Rotation interne du tibia': 'B', 'Rotation externe du tibia': 'B' }, comp: [], ctrl: true, v: 'OK' },
      rc_che: { m: { 'Flexion dorsale': 'D', 'Flexion plantaire': 'B', 'Inversion du talon': 'B', 'Éversion du talon': 'D' }, comp: [], v: 'À travailler' } },
    morpho: { vus: { clavicules: 'Moyennes', cage: 'Épaisse et étendue', abdomen: 'Moyen' },
      textes: { envergure: 'La barre fait plus de chemin au développé couché et aux tractions : tes charges ne se comparent pas à celles des autres. Au soulevé de terre, tu pars plus haut, c\'est un avantage.', femur: 'Au squat, ton buste s\'incline davantage, c\'est normal. Talons surélevés, pieds un peu plus larges ou squat avant : on garde la variante où tu es bien.', cage: 'La barre fait moins de chemin au développé couché.' },
      forts: 'Dos et trapèzes', faibles: 'Fessiers et ischios' },
    force: { squat: { kg: 125, reps: 5, max: 150, v: 'À travailler' }, sdt: { kg: 160, reps: 5, max: 192, v: 'OK' }, dc: { kg: 90, reps: 5, max: 108, v: 'À travailler' }, traction: { kg: 0, reps: 5, max: 126, v: 'OK' } },
    axes: [
      { titre: 'La force d\'abord', texte: 'Ton squat et ton développé couché sont en dessous de ce que demande ton poste : c\'est la priorité de tes 12 semaines.', refs: ['squat', 'dc'] },
      { titre: 'Ta cheville droite', texte: '35° contre 42° à gauche. On la libère pour descendre plus bas sans compenser avec le buste.', refs: ['genou_mur'] },
      { titre: 'Tes hanches en rotation', texte: 'Tu tournes moins vers l\'intérieur, surtout à droite, et tu contrôles mal la fin du mouvement : on travaille la force dans les derniers degrés.', refs: ['hanche_ri'] },
      { titre: 'Ton épaule droite', texte: '14° de rotation interne en moins qu\'à gauche. On la récupère avant de charger lourd au-dessus de la tête.', refs: ['epaule_ri'] },
      { titre: 'Hanches', texte: '', refs: ['hanche_ex', 'hanche_jt', 'rc_han'], auto: true },
      { titre: 'Dos', texte: '', refs: ['dos', 'dos_thor', 'rc_dos'], auto: true },
      { titre: 'Épaules', texte: '', refs: ['epaule_abd', 'rc_epa'], auto: true },
      { titre: 'Rotations contrôlées, omoplates', texte: '', refs: ['rc_omo'], auto: true },
      { titre: 'Rotations contrôlées, chevilles', texte: '', refs: ['rc_che'], auto: true }],
    angles: {},
  };

  /* Demande en ligne fictive */
  const DEMANDE = {
    prenom: 'Noa', nom: 'Exemple', email: 'noa@exemple.fr', tel: '06 00 00 00 00', age: '24', taille: '182', poids: '104',
    sport: 'Rugby', poste: 'Pilier droit', niveau: 'Régionale 1', sport_annees: '12',
    objectif: 'Être plus solide en mêlée pour la phase retour.', axes: ['Gagner en force sur les impacts', 'Tenir physiquement toute la durée du match'],
    pourquoi: 'Je m\'entraîne seul depuis deux ans et je stagne.', echeance: 'Reprise des matchs fin janvier',
    muscu_anciennete: '2 à 4 ans', muscu_base: 'Oui, les trois', squat: { kg: 140, reps: 5 }, sdt: { kg: 160, reps: 5 }, dc: { kg: 100, reps: 6 },
    entr_nb: '2', entr_duree: '90', matchs: '1 sur 2', muscu_club: 'Non', jours: ['Lun', 'Mer', 'Sam'], nb_seances: '3', duree_max: '60 min', moment: ['Soir'],
    lieu: ['Salle de sport'], materiel: ['Barre et disques', 'Rack', 'Haltères', 'Poulies', 'Banc'], travail: 'Modéré', sommeil: '6 à 7 h', sommeil_regul: 'Réguliers', stress: 'Modéré', energie: 'Variable',
    douleur: 'Non', contre_indic: 'Non', suivi_medical: 'Non', blessure_passee: 'Oui',
    b1_zone: 'Épaule', b1_cote: 'Droite', b1_type: 'Luxation', b1_quand: 'Novembre 2024', b1_operee: 'Non', b1_aujourdhui: 'Gêne de temps en temps', b1_autre: 'Non',
    connu: 'Bouche à oreille', consentement: true,
  };

  /* Temps fictifs des semaines passées, en secondes */
  const TEMPS = {
    sprint: [[3.39, 3.36, 3.37, 3.4], [3.35, 3.32, 3.34, 3.36], [3.33, 3.29, 3.3, 3.34]],
    fractionne: [[98, 99, 101, 104], [97, 97, 99, 101], [95, 96, 96, 98]],
    planche_lat: [[32, 30], [35, 32], [38, 35]],
  };

  /* Charges fictives des semaines passées : charge de départ, progression par semaine, RER faits */
  const PASSE = {
    squat: { base: 130, pas: 2.5, rer: [[3, 3, 2, 2], [2, 2, 2, 2], [3, 2, 2, 2]] },
    dc: { base: 95, pas: 2.5, rer: [[3, 3, 3, 2], [3, 2, 2, 2], [2, 2, 2, 1]] },
    sdt_jt: { base: 90, pas: 5, rer: [[4, 4, 3], [3, 3, 3], [3, 3, 3]] },
    tyi: { base: 3, pas: 0, rer: [[3, 3], [4, 3], [4, 4]] },
    pallof: { base: 10, pas: 0, rer: [[3, 3], [3, 3], [4, 4]] },
    militaire: { base: 55, pas: 2.5, rer: [[3, 2, 2, 2], [2, 2, 2, 2], [2, 2, 2, 1]] },
    tractions: { base: 0, pas: 0, rer: [[2, 2, 2, 1], [2, 2, 1, 1], [2, 2, 2, 1]] },
    rowing: { base: 36, pas: 2, rer: [[3, 3, 2], [2, 2, 2], [2, 2, 2]] },
    legcurl: { base: 45, pas: 2.5, rer: [[3, 2, 2], [2, 2, 2], [3, 3, 2]] },
  };

  /* États de forme (fatigue, sommeil, courbatures, stress, humeur) et RPE fictifs des 9 séances passées */
  const FORMES = [[4, 4, 5, 4, 4], [3, 4, 3, 4, 4], [3, 4, 3, 4, 4], [4, 3, 4, 3, 4], [3, 3, 3, 3, 4], [4, 4, 3, 4, 4], [4, 4, 4, 4, 5], [2, 3, 3, 3, 3], [3, 4, 3, 4, 4]];
  const RPES = [6, 6, 7, 7, 6, 8, 7, 8, 7];
  const DUREES = [68, 62, 55, 71, 64, 58, 66, 70, 57];
  /* Mesures fictives des 3 semaines passées */
  const MESURES = [
    { poids: 105.4, taille: 99, poitrine: 115, epaules: 130, bras: 41, cuisse: 68 },
    { poids: 105.1, taille: 98.5, poitrine: 115.5, epaules: 130.5, bras: 41, cuisse: 68.5 },
    { poids: 104.8, taille: 98, poitrine: 116, epaules: 131, bras: 41.5, cuisse: 69 },
  ];

  function build(today) {
    const debut = U.addDays(U.weekStart(today), -21);
    const absent = U.addDays(U.weekStart(today), 7);
    const decal = (iso) => (iso >= absent ? U.addDays(iso, 7) : iso);
    const seances = [];
    for (let w = 1; w <= 12; w++) {
      const lundi = decal(U.addDays(debut, (w - 1) * 7));
      seances.push({ id: `s${w}a`, semaine: w, nom: 'Séance A', date: lundi, blocs: seanceA(w) });
      seances.push({ id: `s${w}b`, semaine: w, nom: 'Séance B', date: U.addDays(lundi, 3), blocs: seanceB(w) });
      seances.push({ id: `s${w}c`, semaine: w, nom: 'Séance C', date: U.addDays(lundi, 5), blocs: seanceC(w) });
    }
    const logs = {};
    seances.filter((s) => s.semaine <= 3).forEach((s) => {
      const w = s.semaine - 1;
      const L = { date: s.date, fini: true, exos: {} };
      s.blocs.forEach((b) => b.exos.forEach((p, i) => {
        const cle = `${b.lettre}${i + 1}`;
        const repsNum = parseInt(p.reps, 10) || null;
        const ex = PASSE[p.exo];
        L.exos[cle] = { sets: Array.from({ length: p.series }, (_, k) => ({
          charge: ex ? ex.base + ex.pas * w : null,
          reps: repsNum,
          temps: TEMPS[p.exo] ? TEMPS[p.exo][w][k] : null,
          rer: ex ? ex.rer[w][k] : null,
          fait: true,
        })) };
      }));
      L.rpe = RPES[seances.indexOf(s)];
      const f = FORMES[seances.indexOf(s)];
      L.forme = { date: s.date, fatigue: f[0], sommeil: f[1], courbatures: f[2], stress: f[3], humeur: f[4], douleur: s.id === 's3b' ? 'Épaule côté droit 2/10' : null, zones: s.id === 's3b' ? [{ v: 'face', zone: 'Épaule', cote: 'droit', n: 2 }] : [] };
      L.duree = DUREES[seances.indexOf(s)];
      if (s.id === 's3a') { L.exos.B2.sets[3].reps = 4; L.exos.D3.sets.forEach((t) => { t.fait = false; }); L.commentaire = 'Pas eu le temps pour le cou, la salle fermait.'; }
      if (s.id === 's3a') L.exos.B1.note = 'Bonne vitesse à la montée, dernière série plus dure.';
      if (s.id === 's3b') L.commentaire = 'Bonnes sensations, un peu de fatigue au militaire.';
      logs[s.id] = L;
    });
    const client = {
      id: 'c01', code: 'Client 01', prenom: 'Léo', token: 'demo7k2m9x4qleo', questionnaire: true,
      debut, semaines: 12, prolongations: [],
      formule: 'Sur-mesure · 3 mois', total: 600,
      paiements: [
        { libelle: '1er versement', montant: 300, date: debut, paye: true },
        { libelle: '2e versement', montant: 300, date: U.addDays(debut, 28), paye: U.addDays(debut, 28) <= today },
      ],
    };
    const mesures = {};
    MESURES.forEach((m, i) => { mesures[U.addDays(debut, i * 7)] = m; });
    /* Les deux dernières semaines de Client 01 ne sont pas encore publiées */
    seances.filter((s) => s.semaine > 10).forEach((s) => { s.brouillon = true; });

    const debut2 = U.addDays(U.weekStart(today), -7), seances2 = [], logs2 = {};
    for (let w = 1; w <= 3; w++) {
      const lundi = decal(U.addDays(debut2, (w - 1) * 7));
      seances2.push({ id: `i${w}a`, semaine: w, nom: 'Force', date: U.addDays(lundi, 1), blocs: seanceA(w), ...(w === 3 ? { brouillon: true } : {}) });
      seances2.push({ id: `i${w}c`, semaine: w, nom: 'Intermittent', date: U.addDays(lundi, 3), blocs: seanceI(w), ...(w === 3 ? { brouillon: true } : {}) });
      seances2.push({ id: `i${w}b`, semaine: w, nom: 'Footing', date: U.addDays(lundi, 5), blocs: seanceF(w), ...(w === 3 ? { brouillon: true } : {}) });
    }
    seances2.filter((s) => s.semaine === 1).forEach((s, n) => {
      const L = { date: s.date, fini: true, exos: {}, duree: [48, 35, 31][n], rpe: [7, 8, 5][n], commentaire: ['Le squat est encore haut, à revoir en vidéo.', '', ''][n],
        forme: { date: s.date, fatigue: 4, sommeil: [3, 4, 4][n], courbatures: [5, 3, 3][n], stress: 4, humeur: 4, douleur: null } };
      s.blocs.forEach((b) => b.exos.forEach((p, i) => {
        const ex = PASSE[p.exo], kg = ex ? Math.round((ex.base * (ex.base > 20 ? 0.37 : 0.6)) / 2.5) * 2.5 : null;
        L.exos[`${b.lettre}${i + 1}`] = { sets: Array.from({ length: p.series }, (_, k) => ({ charge: kg, temps: null, km: p.exo === 'footing' ? 4.2 : null, m: p.exo === 'inter3030' ? [1180, 1140][k] : null, reps: parseInt(p.reps, 10) || null, rer: ex ? ex.rer[0][k] : null, fait: true })) };
      }));
      logs2[s.id] = L;
    });
    const cliente = {
      id: 'c02', code: 'Client 02', prenom: 'Inès', token: 'demo3h8p5w2zrta', debut: debut2, semaines: 12, prolongations: [],
      formule: 'Sur-mesure · 3 mois', total: 600, mesures: ['poids', 'cuisse'],
      paiements: [{ libelle: 'Versement unique', montant: 600, date: debut2, paye: true }],
    };
    const demande = { id: 'd01', date: new Date(U.parse(U.addDays(today, -1)).getTime() + 19 * 3600000).toISOString(), reponses: DEMANDE, rdv: true };
    return { version: 10, indispos: [absent], exos: EXOS.map((e) => ({ ...e })), clients: [client, cliente], programmes: { c01: seances, c02: seances2 }, logs: { c01: logs, c02: logs2 },
      mesures: { c01: mesures, c02: { [debut2]: { poids: 68.4, cuisse: 57 } } }, demandes: [demande],
      fiches: { c01: { ...JSON.parse(JSON.stringify(FICHE)), date: U.addDays(debut, -3) }, c02: { date: U.addDays(debut2, -3), partagee: false, age: '21', taille: '168', poids: '68', sport: 'Rugby', poste: 'Ailière', niveau: 'Élite 2', objectif: 'Garder ma vitesse jusqu\'au bout de la saison.', echeance: '', contraintes: [['Séances', '3 par semaine']], ressources: [['Lieu', 'Salle de sport']], blessures: [], autres: '', tests: {}, cars: {}, morpho: {}, force: {}, axes: [], angles: {} } }, releves: { c01: { accord: { date: debut, majeur: true }, os: { envergure: 193, humerus: 35, avantbras: 28, jambe: 96, tibia: 48 } } } };
  }

  window.DEMO = { build };
})();
