/* Contenu des bilans : tests articulaires, rotations contrôlées et proportions du corps.
   D'après les deux fichiers de Matthieu, « Bilan Articulaire.xlsx » et « Bilan Morphoanatomique.xlsx » (2026-12-23) : les tests sont repris, pas les textes ni les logos.
   Aucun seuil ici : ceux des tests sont dans js/reperes.js, côté entraîneur. */
(function () {
  /* Les 9 articulations du bilan, dans l'ordre d'affichage */
  const ARTS = [['cou', 'Cou'], ['epaules', 'Épaules'], ['omoplates', 'Omoplates'], ['coudes', 'Coudes'], ['poignets', 'Poignets'], ['dos', 'Dos'], ['hanches', 'Hanches'], ['genoux', 'Genoux'], ['chevilles', 'Chevilles et pieds']];

  /* Un groupe = une vidéo à faire. n sert de clé aux fichiers importés : ne jamais le changer (1 à 8 : protocole v2 ; 9 à 17 : ajoutés le 2026-12-23).
     pa : passif puis actif. Consignes 1 à 8 : mots du protocole v2. Consignes 9 à 17 et passif du test 7 : à valider par Matthieu.
     points et calcul servent à l'outil de mesure de l'entraîneur :
     'haut' / 'bas' = segment comparé à la verticale (vers le haut ou vers le bas), 'angle' = angle au point 2, 'reste' = 180° moins cet angle, 'droit' = écart à 90°.
     alt = la même mesure en deux points, avec la verticale de l'image (altP : quand elle change en passif). signe : le résultat peut passer de l'autre côté de zéro. */
  const GROUPES = [
    { n: 1, art: 'chevilles', nom: 'Genou au mur', mat: 'un mur', pos: 'face au mur, un pied à quelques centimètres du mur, l\'autre en arrière.',
      actif: 'avance le genou vers le mur en gardant le talon collé au sol. Si ton genou touche facilement, recule un peu ton pied et recommence, jusqu\'à la position la plus reculée où il touche encore. Tiens deux secondes.', mot: 'Mouvement',
      camera: 'De profil, téléphone posé au sol, cadré sur le pied et le genou.', points: ['Pointe du pied, au sol', 'Talon, au sol', 'Genou'], calcul: 'droit', alt: { points: ['Cheville', 'Genou'], calcul: 'haut' }, lignes: [{ id: 'genou_mur', nom: 'Genou au mur', bref: 'Genou au mur' }] },
    { n: 2, art: 'hanches', nom: 'Rotation de hanche assis', mat: 'un lit, un banc ou une table haute ; un manche à balai', pos: 'assieds-toi au bord, les cuisses à plat et parallèles, les genoux pliés à angle droit, les jambes dans le vide. Le dos reste droit et le bassin à plat.',
      passif: 'avec le manche à balai tenu à la verticale, l\'extrémité basse contre ta cheville, fais pivoter ta jambe pour que ton pied parte le plus loin possible vers l\'extérieur. Reviens, puis vers l\'intérieur. Ta cuisse ne bouge pas : c\'est le tibia qui tourne.', actif: 'pose le manche et recommence sans t\'aider.', fin: 'Si tes fesses décollent ou si ton buste penche, reviens un peu.',
      camera: 'De face, téléphone posé au sol devant toi, à quelques pas, tes deux jambes dans le cadre.', points: ['Autre genou', 'Genou testé', 'Cheville'], calcul: 'droit', alt: { points: ['Genou', 'Cheville'], calcul: 'bas' },
      lignes: [{ id: 'hanche_ri', nom: 'Rotation de hanche, interne', bref: 'Rotation interne', court: 'Interne', pa: true }, { id: 'hanche_re', nom: 'Rotation de hanche, externe', bref: 'Rotation externe', court: 'Externe', pa: true }] },
    { n: 3, art: 'hanches', nom: 'Flexion de hanche, genou plié', pos: 'allongé sur le dos, les deux jambes tendues au sol.',
      passif: 'attrape un genou à deux mains et tire-le doucement vers ta poitrine, le plus loin possible. L\'autre jambe reste tendue et collée au sol. Tiens deux secondes.', actif: 'lâche ton genou et recommence sans t\'aider, l\'autre jambe toujours au sol.',
      camera: 'Strictement de profil, téléphone posé au sol, du côté de la jambe testée, tout ton corps dans le cadre.', points: ['Épaule', 'Hanche', 'Genou'], calcul: 'reste', lignes: [{ id: 'hanche_fl', nom: 'Flexion de hanche', bref: 'Flexion, genou plié', pa: true }] },
    { n: 12, art: 'hanches', nom: 'Flexion de hanche, jambe tendue', mat: 'une serviette', pos: 'allongé sur le dos, les deux jambes tendues au sol.',
      passif: 'passe la serviette derrière ton pied et tire doucement ta jambe tendue vers toi, le plus haut possible. Le genou reste tendu, l\'autre jambe collée au sol. Tiens deux secondes.', actif: 'enlève la serviette et recommence sans t\'aider.',
      camera: 'Strictement de profil, téléphone posé au sol, du côté de la jambe testée, tout ton corps dans le cadre.', points: ['Épaule', 'Hanche', 'Cheville'], calcul: 'reste', lignes: [{ id: 'hanche_jt', nom: 'Flexion de hanche, jambe tendue', bref: 'Flexion, jambe tendue', pa: true }] },
    { n: 4, art: 'hanches', nom: 'Extension de hanche à plat ventre', pos: 'allongé sur le ventre, jambes tendues, le front posé sur tes mains.',
      actif: 'sans t\'aider, soulève une jambe tendue le plus haut possible. L\'autre jambe reste au sol, et ton bassin aussi. Tiens deux secondes, redescends.', fin: 'Si ton bassin se soulève ou si tu creuses le bas du dos, tu es allé trop loin : redescends un peu.',
      camera: 'Strictement de profil, téléphone posé au sol, du côté de la jambe testée.', points: ['Épaule', 'Hanche', 'Genou'], calcul: 'reste', lignes: [{ id: 'hanche_ex', nom: 'Extension de hanche', bref: 'Extension' }] },
    { n: 13, art: 'hanches', nom: 'Écart de jambe', mat: 'un mur ou une chaise pour l\'équilibre', pos: 'debout, face au téléphone, une main sur l\'appui.',
      actif: 'écarte une jambe tendue sur le côté, le plus loin possible, le pied vers l\'avant. Ton buste et ton bassin restent droits. Tiens deux secondes.',
      camera: 'De face, à quelques pas, tout ton corps dans le cadre.', points: ['Autre hanche', 'Hanche testée', 'Genou'], calcul: 'droit', lignes: [{ id: 'hanche_abd', nom: 'Abduction de hanche', bref: 'Abduction' }] },
    { n: 14, art: 'hanches', nom: 'Jambe croisée', mat: 'un mur ou une chaise pour l\'équilibre', pos: 'debout, face au téléphone, une main sur l\'appui.',
      actif: 'passe une jambe tendue devant l\'autre, le plus loin possible vers le côté opposé, sans tourner le bassin. Tiens deux secondes.',
      camera: 'De face, à quelques pas, tout ton corps dans le cadre.', points: ['Autre hanche', 'Hanche testée', 'Genou'], calcul: 'droit', lignes: [{ id: 'hanche_add', nom: 'Adduction de hanche', bref: 'Adduction' }] },
    { n: 5, art: 'genoux', nom: 'Flexion de genou à plat ventre', pos: 'allongé sur le ventre, jambes tendues, le front posé sur tes mains.',
      passif: 'attrape ta cheville avec la main du même côté, ou passe une serviette autour, et tire doucement ton talon vers ta fesse. Ton bassin reste collé au sol. Tiens deux secondes.', actif: 'lâche ta cheville et recommence sans t\'aider.', fin: 'Si ton bassin décolle, tu es allé trop loin.',
      camera: 'Strictement de profil, téléphone posé au sol, tout ton corps dans le cadre.', points: ['Hanche', 'Genou', 'Cheville'], calcul: 'reste', lignes: [{ id: 'genou_fl', nom: 'Flexion de genou', bref: 'Flexion', pa: true }] },
    { n: 15, art: 'genoux', nom: 'Extension de genou', mat: 'un gros livre ou un coussin ferme', pos: 'assis ou allongé au sol, une jambe tendue, le talon posé sur le livre, rien sous le genou.',
      passif: 'relâche complètement ta jambe et laisse ton genou descendre vers le sol. Attends dix secondes.',
      camera: 'Strictement de profil, téléphone posé au sol, de la hanche à la cheville dans le cadre.', points: ['Hanche', 'Genou', 'Cheville'], calcul: 'reste', signe: ['Genou encore plié', 'Genou parti en arrière'], lignes: [{ id: 'genou_ext', nom: 'Extension de genou', bref: 'Extension, ce qu\'il manque pour être droit' }] },
    { n: 6, art: 'epaules', nom: 'Flexion d\'épaule', mat: 'un mur ; un manche à balai', passif: 'allongé sur le dos, genoux pliés, le bas du dos plaqué au sol. Tiens le manche à deux mains, écartées à largeur d\'épaules, bras tendus vers le plafond. Laisse tes bras descendre au-dessus de ta tête, vers le sol, en relâchant les épaules.',
      actif: 'debout, dos au mur, talons à une dizaine de centimètres, le bas du dos plaqué contre le mur. Monte tes bras tendus devant toi, puis au-dessus de ta tête, le plus haut possible.', fin: 'Si le bas du dos décolle, tu es allé trop loin.',
      camera: 'De profil, pour les deux positions, tout ton corps dans le cadre.', points: ['Hanche', 'Épaule', 'Coude'], calcul: 'angle', lignes: [{ id: 'epaule_fl', nom: 'Flexion d\'épaule', bref: 'Flexion', pa: true }] },
    { n: 9, art: 'epaules', nom: 'Bras en arrière', pos: 'debout, bras tendus le long du corps, paumes vers tes cuisses.',
      actif: 'emmène un bras tendu vers l\'arrière, le plus loin possible, sans pencher le buste. Tiens deux secondes.',
      camera: 'De profil, du côté du bras testé, de la tête aux genoux dans le cadre.', points: ['Hanche', 'Épaule', 'Coude'], calcul: 'angle', lignes: [{ id: 'epaule_ext', nom: 'Extension d\'épaule', bref: 'Extension' }] },
    { n: 10, art: 'epaules', nom: 'Bras sur le côté', mat: 'un mur', pos: 'debout, dos au mur, bras tendus le long du corps, paumes vers l\'avant.',
      actif: 'monte un bras tendu sur le côté, le plus haut possible, sans pencher le buste. Tiens deux secondes.',
      camera: 'De face, à quelques pas, des genoux jusqu\'au-dessus de ta main levée.', points: ['Hanche', 'Épaule', 'Coude'], calcul: 'angle', lignes: [{ id: 'epaule_abd', nom: 'Abduction d\'épaule', bref: 'Abduction' }] },
    { n: 11, art: 'epaules', nom: 'Bras croisé devant', pos: 'debout, bras tendus le long du corps.',
      actif: 'passe un bras tendu devant toi, vers la jambe opposée, le plus loin possible, sans tourner le buste. Tiens deux secondes.',
      camera: 'De face, de la tête aux genoux dans le cadre.', points: ['Hanche', 'Épaule', 'Coude'], calcul: 'angle', lignes: [{ id: 'epaule_add', nom: 'Adduction d\'épaule', bref: 'Adduction' }] },
    { n: 7, art: 'epaules', nom: 'Rotation d\'épaule', mat: 'un lit ou un banc ; un manche à balai',
      passif: 'allongé sur le dos, un bras écarté à hauteur d\'épaule, le coude plié à angle droit, la main vers le plafond. Avec l\'autre main ou le manche, pousse doucement ton avant-bras vers ta tête, puis vers tes pieds. Ton épaule reste au sol.',
      actif: 'à plat ventre au bord du lit, le bras écarté à hauteur d\'épaule et posé sur le lit, l\'avant-bras dans le vide. Sans bouger le haut du bras, fais monter ta main vers ta tête, le plus loin possible. Reviens, puis vers tes hanches.',
      camera: 'De profil, du côté du bras testé, téléphone posé à hauteur du lit.', points: ['Repère à la verticale du coude', 'Coude', 'Poignet'], calcul: 'angle', alt: { points: ['Coude', 'Poignet'], calcul: 'bas' }, altP: { points: ['Coude', 'Poignet'], calcul: 'haut' },
      lignes: [{ id: 'epaule_ri', nom: 'Rotation d\'épaule, interne', bref: 'Rotation interne', court: 'Interne', pa: true }, { id: 'epaule_re', nom: 'Rotation d\'épaule, externe', bref: 'Rotation externe', court: 'Externe', pa: true }] },
    { n: 16, art: 'poignets', nom: 'Poignet', mat: 'une table', pos: 'assis, l\'avant-bras posé sur la table, paume vers le bas, la main dans le vide.',
      passif: 'avec l\'autre main, plie doucement ton poignet vers le bas, le plus loin possible, puis vers le haut.', actif: 'recommence sans t\'aider, vers le bas puis vers le haut.',
      camera: 'De profil, téléphone à hauteur de la table, du coude au bout des doigts dans le cadre.', points: ['Coude', 'Poignet', 'Base des doigts'], calcul: 'reste',
      lignes: [{ id: 'poignet_fl', nom: 'Flexion de poignet', bref: 'Flexion', court: 'Flexion', pa: true }, { id: 'poignet_ex', nom: 'Extension de poignet', bref: 'Extension', court: 'Extension', pa: true }] },
    { n: 17, art: 'chevilles', nom: 'Gros orteil', pos: 'assis, pied nu à plat au sol, genou plié à angle droit.',
      passif: 'avec la main, lève ton gros orteil le plus haut possible. La plante du pied reste au sol.', actif: 'lâche-le et lève-le seul, sans t\'aider.',
      camera: 'De profil, côté intérieur du pied, téléphone posé au sol.', points: ['Talon', 'Base du gros orteil', 'Bout du gros orteil'], calcul: 'reste', lignes: [{ id: 'orteil', nom: 'Extension du gros orteil', bref: 'Gros orteil', pa: true }] },
    { n: 8, art: 'dos', nom: 'Dos rond, dos creux', pos: 'à quatre pattes, les mains sous les épaules, les genoux sous les hanches.',
      actif: 'enroule lentement ton dos vers le plafond en rentrant le menton, le plus rond possible. Puis creuse-le en levant la tête. Trois fois, lentement.', mot: 'Tout le dos',
      fin: 'Ensuite, essaie de ne bouger qu\'une partie à la fois, deux fois chacune : le bas du dos seul, le haut du dos seul, le cou seul. Si tu n\'y arrives pas, ce n\'est pas grave : c\'est justement ce que je veux voir.',
      camera: 'De profil, téléphone posé au sol, tout ton corps dans le cadre.', points: null,
      lignes: [{ id: 'dos', nom: 'Dos rond, dos creux', bref: 'Dos rond, dos creux', court: 'Tout le dos', texte: true }, { id: 'dos_lomb', nom: 'Bas du dos seul', bref: 'Bas du dos seul', court: 'Bas du dos', texte: true }, { id: 'dos_thor', nom: 'Haut du dos seul', bref: 'Haut du dos seul', court: 'Haut du dos', texte: true }] },
  ];

  /* Rotations contrôlées (onglet CARs). c : le mouvement se juge à gauche et à droite. Consignes à valider par Matthieu. */
  const m = (nom, c) => ({ nom, c });
  const deux = (...l) => l.map((x) => m(x, true));
  const CARS = [
    { n: 21, art: 'cou', id: 'rc_cou', nom: 'Cou', actif: 'assis ou debout, épaules basses. Dessine avec ta tête un cercle lent, seulement là où c\'est confortable. Tes épaules ne bougent pas.', camera: 'Une fois de face, une fois de profil, de la tête au nombril.',
      mvts: [m('Flexion'), m('Extension'), m('Flexion latérale', true), m('Rotation', true)], comp: ['Flexion latérale thoracique', 'Rotation thoracique', 'Flexion thoracique', 'Extension thoracique', 'Élévation de l\'omoplate en flexion latérale'] },
    { n: 22, art: 'dos', id: 'rc_dos', nom: 'Haut du dos', actif: 'assis sur une chaise, bras croisés sur la poitrine. Dessine un cercle avec le haut du buste. Ton bassin ne bouge pas.', camera: 'Une fois de face, une fois de profil, de la tête aux genoux.',
      mvts: [m('Flexion'), m('Extension'), m('Flexion latérale', true), m('Rotation', true)], comp: ['Flexion des hanches', 'Extension des hanches', 'Rotation du bassin', 'Déviation du bassin'] },
    { n: 23, art: 'omoplates', id: 'rc_omo', nom: 'Omoplates', actif: 'debout, bras tendus le long du corps. Dessine un cercle avec tes épaules : devant, en haut, derrière, en bas. Tes coudes restent tendus.', camera: 'Une fois de profil, une fois de dos, de la tête à la taille.',
      mvts: deux('Protraction', 'Rétraction', 'Élévation', 'Dépression'), comp: ['Flexion des coudes', 'Flexion thoracique', 'Extension thoracique', 'Rotation interne des épaules'] },
    { n: 24, art: 'epaules', id: 'rc_epa', nom: 'Épaules', video: 'espilmGsrsY', actif: 'debout, un bras tendu. Dessine le plus grand cercle possible autour de ton épaule. Ton buste et ta tête ne bougent pas.', camera: 'De profil, du côté du bras testé, bras levé dans le cadre.',
      mvts: deux('Flexion', 'Extension', 'Adduction', 'Abduction', 'Rotation interne', 'Rotation externe'), comp: ['Flexion du coude', 'Tête qui avance', 'Flexion latérale thoracique', 'Rotation thoracique', 'Flexion thoracique'] },
    { n: 25, art: 'coudes', id: 'rc_cde', nom: 'Coudes', actif: 'debout, le bras contre le corps. Plie le coude paume vers le haut, tourne la paume vers le bas, puis tends. Ton épaule ne bouge pas.', camera: 'De trois quarts, de l\'épaule à la main dans le cadre.',
      mvts: deux('Flexion', 'Extension', 'Pronation', 'Supination'), comp: ['Rotation interne de l\'épaule', 'Rotation externe de l\'épaule'] },
    { n: 26, art: 'poignets', id: 'rc_poi', nom: 'Poignets', actif: 'poing fermé, tiens ton avant-bras avec l\'autre main. Dessine un cercle avec ton poing. Ton avant-bras ne tourne pas.', camera: 'De près, de face, de l\'avant-bras au poing dans le cadre.',
      mvts: deux('Flexion', 'Extension', 'Déviation radiale', 'Déviation ulnaire'), comp: ['Pronation du coude', 'Supination du coude'] },
    { n: 27, art: 'hanches', id: 'rc_han', nom: 'Hanches', video: 'UWJcgeoA0H4', actif: 'dessine avec ton genou le plus grand cercle possible autour de ta hanche. Ton bassin et ton dos ne bougent pas.', camera: 'De profil, du côté de la jambe testée, tout ton corps dans le cadre.',
      mvts: deux('Flexion', 'Extension', 'Adduction', 'Abduction', 'Rotation interne', 'Rotation externe'), comp: ['Flexion lombaire', 'Extension lombaire', 'Rotation du bassin', 'Rotation thoracique', 'Flexion thoracique'] },
    { n: 28, art: 'genoux', id: 'rc_gen', nom: 'Genoux', actif: 'assis, tiens ta cuisse à deux mains, le pied décollé du sol. Tourne le tibia vers l\'intérieur, tends la jambe, tourne-le vers l\'extérieur, puis replie. Ta cuisse ne bouge pas.', camera: 'De face, de la cuisse au pied dans le cadre.',
      mvts: deux('Flexion', 'Extension', 'Rotation interne du tibia', 'Rotation externe du tibia'), comp: ['Inversion du talon', 'Éversion du talon', 'Rotation externe de hanche', 'Rotation interne de hanche'] },
    { n: 29, art: 'chevilles', id: 'rc_che', nom: 'Chevilles', actif: 'assis, tiens ton tibia à deux mains, le pied dans le vide. Dessine le plus grand cercle possible avec ton pied. Ton tibia ne bouge pas.', camera: 'De près, de face, du genou au pied dans le cadre.',
      mvts: deux('Flexion dorsale', 'Flexion plantaire', 'Inversion du talon', 'Éversion du talon'), comp: ['Rotation interne du tibia', 'Rotation externe du tibia', 'Rotation externe de hanche', 'Rotation interne de hanche'] },
  ].map((x) => ({ ...x, car: true }));
  const PHOTOS = { n: 31, nom: 'Photos de face, de profil et de dos', photo: true };

  /* L'ordre du joueur : par position, pour ne pas se relever à chaque test */
  const PARTIES = [
    ['Debout', [1, 6, 9, 10, 11, 13, 14]], ['Assis', [2, 16, 17]], ['Allongé sur le dos', [3, 12, 15]], ['Allongé sur le ventre', [4, 5, 7]], ['À quatre pattes', [8]],
    ['Rotations contrôlées', CARS.map((x) => x.n)]];

  const parN = (n) => GROUPES.concat(CARS, PHOTOS).find((x) => x.n === Number(n));
  const DOULEURS = ['Angle de fermeture', 'Autre'];
  const LEVIERS = ['Charnière thoraco-lombaire', 'Charnière lombo-sacrée', 'Les deux charnières'];
  /* Notes toutes prêtes de son bilan, proposées pendant la saisie */
  const NOTES = ['Bonne amplitude', 'Manque d\'amplitude', 'Bon en passif, manque en actif', 'Bon à droite, manque à gauche', 'Bon à gauche, manque à droite'];

  /* ---------- Rotations contrôlées : ce qui est coché ---------- */
  /* x.m[mouvement] : 'B' bon, 'M' manque, 'G', 'D' ou 'GD' manque à gauche, à droite, des deux côtés */
  const COTES = { M: '', G: ' à gauche', D: ' à droite', GD: ' des deux côtés' };
  const manques = (x) => Object.entries((x && x.m) || {}).filter(([, v]) => v && v !== 'B');
  const carRemplie = (x) => !!x && (Object.keys(x.m || {}).length > 0 || (x.comp || []).length > 0 || !!x.ctrl || !!x.note);
  function carTexte(x) {
    if (!carRemplie(x)) return '';
    const bas = (t) => t[0].toLowerCase() + t.slice(1), l = manques(x), out = [];
    if (l.length) out.push(`Manque : ${l.map(([k, v]) => bas(k) + COTES[v]).join(', ')}`);
    else if (Object.keys(x.m || {}).length) out.push('Bonne amplitude partout');
    if ((x.comp || []).length) out.push(`Compense avec : ${x.comp.map(bas).join(', ')}`);
    if (x.ctrl) out.push('Bon contrôle');
    if (x.note) out.push(x.note.replace(/\.$/, ''));
    return `${out.join('. ')}.`;
  }
  /* Proposition, jamais écrite d'office : un manque ou une compensation, c'est à travailler ; tout bon, c'est OK */
  const carPropose = (car, x) => (!x ? null : manques(x).length || (x.comp || []).length ? 'À travailler' : car.mvts.every((k) => (x.m || {})[k.nom] === 'B') ? 'OK' : null);

  /* ---------- Proportions du corps ----------
     Mesures en cm, au mètre ruban. ref : part de la taille, moyenne hommes / femmes calculée sur les médianes de 4 082 soldats et 1 986 soldates américains (ANSUR II, 2012, lues sur ergoassessment.cam).
     tol : largeur de la zone « dans la moyenne », choisie large car 1 cm d'erreur au mètre pèse déjà 3 % sur un bras. À valider par Matthieu.
     Corrections par rapport au fichier d'origine : un fémur ne se compare plus au tibia ni un humérus à l'avant-bras (le premier est presque toujours le plus long), mais à la taille du joueur. */
  const OS = [
    { id: 'envergure', nom: 'Envergure', min: 110, max: 250 }, { id: 'humerus', nom: 'Bras, de l\'épaule au coude', min: 18, max: 50 }, { id: 'avantbras', nom: 'Avant-bras, du coude au poignet', min: 14, max: 42 },
    { id: 'jambe', nom: 'Jambe, de la hanche au sol', min: 55, max: 130 }, { id: 'tibia', nom: 'Tibia, du genou au sol', min: 28, max: 75 }];
  const SEGMENTS = [
    { id: 'envergure', nom: 'Bras (envergure)', ref: 1.025, tol: 0.03, etats: ['Courts', 'Longs'], v: (o) => o.envergure },
    { id: 'humerus', nom: 'Humérus', ref: 0.191, tol: 0.04, etats: ['Courts', 'Longs'], v: (o) => o.humerus },
    { id: 'avantbras', nom: 'Avant-bras', ref: 0.15, tol: 0.04, etats: ['Courts', 'Longs'], v: (o) => o.avantbras },
    { id: 'jambe', nom: 'Jambes', ref: 0.515, tol: 0.04, etats: ['Courtes, buste long', 'Longues, buste court'], v: (o) => o.jambe },
    { id: 'femur', nom: 'Fémurs', ref: 0.248, tol: 0.05, etats: ['Courts', 'Longs'], v: (o) => (o.jambe != null && o.tibia != null ? Math.round((o.jambe - o.tibia) * 10) / 10 : null) },
    { id: 'tibia', nom: 'Tibias', ref: 0.267, tol: 0.04, etats: ['Courts', 'Longs'], v: (o) => o.tibia }];
  /* Ce que l'entraîneur juge à l'œil, sur les photos */
  const VISUELS = [{ id: 'clavicules', nom: 'Clavicules', choix: ['Courtes', 'Moyennes', 'Longues'] }, { id: 'cage', nom: 'Cage thoracique', choix: ['Plate et étroite', 'Moyenne', 'Épaisse et étendue'] }, { id: 'abdomen', nom: 'Abdomen', choix: ['Court', 'Moyen', 'Long'] }];
  /* Conseils proposés, à relire : une conséquence pratique, jamais un « point faible ». Rien quand la mesure est dans la moyenne. Rien pour l'abdomen : aucune conséquence démontrée sur le programme. */
  const CONSEILS = {
    envergure: { 'Courts': 'Moins de chemin à faire au développé couché. Au soulevé de terre, tu pars plus bas : surélever un peu la barre peut t\'aider.', 'Longs': 'La barre fait plus de chemin au développé couché et aux tractions : tes charges ne se comparent pas à celles des autres. Au soulevé de terre, tu pars plus haut, c\'est un avantage.' },
    humerus: { 'Courts': 'Au développé couché, tes coudes descendent moins bas.', 'Longs': 'Au développé couché, tes coudes descendent plus bas : on règle la prise et l\'amplitude pour que l\'épaule reste à l\'aise.' },
    avantbras: { 'Courts': 'Au curl, la charge est plus près du coude : un peu plus facile à charge égale.', 'Longs': 'Au curl, la charge est plus loin du coude : un peu plus dur à charge égale.' },
    jambe: { 'Courtes, buste long': 'Avec un buste long, le gainage du tronc compte beaucoup au squat et au soulevé de terre.', 'Longues, buste court': 'Au soulevé de terre, tes hanches partent plus haut : la barre hexagonale ou des pieds plus écartés peuvent être plus confortables.' },
    femur: { 'Courts': 'Tu restes plus facilement droit au squat.', 'Longs': 'Au squat, ton buste s\'incline davantage, c\'est normal. Talons surélevés, pieds un peu plus larges ou squat avant : on garde la variante où tu es bien.' },
    tibia: { 'Courts': 'Au squat, tes genoux avancent moins : la mobilité de tes chevilles compte d\'autant plus.', 'Longs': 'Au squat, tes genoux avancent plus loin, ce qui t\'aide à garder le buste droit.' },
    clavicules: { 'Courtes': 'Une prise un peu plus serrée est souvent plus confortable au développé couché et aux tractions.', 'Longues': 'Une prise un peu plus large est souvent plus confortable au développé couché et aux tractions.' },
    cage: { 'Plate et étroite': 'La barre descend plus bas au développé couché : arrête-toi là où l\'épaule reste à l\'aise.', 'Épaisse et étendue': 'La barre fait moins de chemin au développé couché.' },
    abdomen: {},
  };
  const MOYEN = 'Dans la moyenne';
  /* Une ligne par segment mesuré ou jugé : { id, nom, mesure (cm ou null), part (de la taille), ref, etat } */
  function proportions(taille, os, vus) {
    const T = U.readNum(taille), o = os || {}, out = [];
    SEGMENTS.forEach((s) => { const v = s.v(o); if (v == null) return; const part = T ? v / T : null;
      out.push({ id: s.id, nom: s.nom, mesure: v, part, ref: s.ref, etat: part == null ? null : part < s.ref * (1 - s.tol) ? s.etats[0] : part > s.ref * (1 + s.tol) ? s.etats[1] : MOYEN }); });
    VISUELS.forEach((s) => { const e = (vus || {})[s.id]; if (e) out.push({ id: s.id, nom: s.nom, mesure: null, etat: e }); });
    return out;
  }
  const conseil = (p) => (CONSEILS[p.id] || {})[p.etat] || '';
  /* Un conseil proposé qu'on n'a pas retouché suit la mesure quand elle change */
  const estPropose = (id, t) => Object.values(CONSEILS[id] || {}).includes(t);

  window.Bilan = { ARTS, GROUPES, CARS, PHOTOS, PARTIES, parN, DOULEURS, LEVIERS, NOTES, carRemplie, carTexte, carPropose, OS, SEGMENTS, VISUELS, MOYEN, proportions, conseil, estPropose };
})();
