/* Métronome intégré, deux modes :
   - Tempo : lit le tempo prescrit (descente-pause-montée, X = le plus vite possible ; un 4e chiffre = pause en haut),
     un bip par seconde, un son différent au début de chaque phase, et le compte des répétitions ;
   - BPM : un bip régulier, vitesse réglable.
   Le son est fabriqué par le navigateur (Web Audio), sans fichier audio. Sur iPhone, deux choix, et pas de troisième (vérifié dans le code de Safari) :
   - « Avec ma musique » (session « ambient ») : le bip se mélange à la musique, mais se tait en mode silencieux ;
   - « Même en silencieux » (session « playback ») : le bip sonne toujours, mais il arrête la musique. */
(function () {
  const { h } = U;
  let ctx = null;
  const FORT = 'cmj-met-fort', fort = () => localStorage.getItem(FORT) === '1', iphone = () => 'audioSession' in navigator;

  /* neuf : à chaque départ, sur un geste, on repart d'un son neuf. Après un appel ou un passage en arrière-plan, l'iPhone garde parfois l'ancien « interrompu », donc muet. */
  function audio(neuf) {
    try { if (iphone()) navigator.audioSession.type = fort() ? 'playback' : 'ambient'; } catch (e) { /* ancien navigateur */ }
    if (ctx && (neuf || ctx.state === 'closed')) { const v = ctx; ctx = null; try { const p = v.close(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* déjà fermé */ } }
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running') { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); }
    return ctx;
  }

  const SONS = {
    descente: { f: 880, g: 0.9 }, pause: { f: 660, g: 0.85 }, montee: { f: 1480, g: 1 }, haut: { f: 660, g: 0.85 },
    tic: { f: 740, g: 0.5 }, prep: { f: 600, g: 0.6 }, accent: { f: 1180, g: 0.9 }, bpm: { f: 880, g: 0.8 },
  };
  function bip(t, type) {
    const s = SONS[type] || SONS.tic, c = ctx;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.value = s.f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(s.g, t + 0.004);
    g.gain.setValueAtTime(s.g, t + 0.05);   /* tenu 50 ms : plus facile à entendre par-dessus une musique */
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    o.connect(g).connect(c.destination);
    o.start(t); o.stop(t + 0.14);
  }

  /* « 3-1-X » → phases d'une répétition, en secondes (X compte 1 temps) */
  const NOMS = ['Descente', 'Pause', 'Montée', 'Pause en haut'];
  const TYPES = ['descente', 'pause', 'montee', 'haut'];
  function lireTempo(t) {
    if (!t) return null;
    const p = String(t).toUpperCase().split(/[-–\s/]+/).filter(Boolean);
    if (p.length < 3 || p.length > 4) return null;
    const phases = [];
    for (let i = 0; i < p.length; i++) {
      const x = p[i] === 'X';
      const n = x ? 1 : parseInt(p[i], 10);
      if (!x && !(n >= 0 && n <= 10)) return null;
      if (n > 0) phases.push({ nom: NOMS[i] + (x ? ' · le plus vite possible' : ''), type: TYPES[i], temps: n });
    }
    return phases.length ? phases : null;
  }

  /* Moteur : planifie les bips un peu en avance (précis même si l'écran rame). Il suit l'horloge du son ;
     si elle ne tourne pas (son bloqué par l'iPhone), il passe à l'horloge du téléphone : le compte continue à l'écran, et onMuet prévient. */
  function moteur(onBeat, onMuet) {
    let timer = null, prochain = 0, i = 0, gen = null, file = [], raf = null, muet = false, vu = 0, vuA = 0;
    const AVANCE = 0.12, temps = () => (muet ? performance.now() / 1000 : ctx.currentTime);
    function surveiller() {
      const t = ctx.currentTime, n = performance.now();
      if (t !== vu) { vu = t; vuA = n; return; }
      if (n - vuA < 900) { if (ctx.state !== 'running' && n - vuA > 300) audio(); return; }
      const reste = prochain - t; muet = true; prochain = temps() + Math.max(0, Math.min(reste, 1));
      file.forEach((x) => { x.t = temps(); }); onMuet();
    }
    function tick() {
      if (!muet) surveiller();
      const m = temps();
      if (prochain < m - 0.5) prochain = m + 0.05;   /* retour d'arrière-plan : on ne rattrape pas les bips manqués */
      while (prochain < m + AVANCE) {
        const b = gen(i++);
        if (!b) { arreter(true); return; }
        if (!muet) bip(prochain, b.son);
        file.push({ t: prochain, b });
        prochain += b.duree;
      }
    }
    function dessiner() {
      while (file.length && file[0].t <= temps()) onBeat(file.shift().b);
      raf = requestAnimationFrame(dessiner);
    }
    function demarrer(g) {
      gen = g; i = 0; file = []; muet = false;
      audio(true); vu = ctx.currentTime; vuA = performance.now();
      prochain = ctx.currentTime + 0.08;
      tick(); timer = setInterval(tick, 25); dessiner();
      veille(true);
    }
    function arreter(fin) {
      const etait = !!timer;
      clearInterval(timer); timer = null; cancelAnimationFrame(raf);
      if (fin && etait) { setTimeout(() => { if (!timer) onBeat({ fin: true }); }, Math.max(0, (prochain - temps()) * 1000)); }
      file = []; veille(false);
    }
    return { demarrer, arreter, actif: () => !!timer };
  }

  /* Garder l'écran allumé pendant que le métronome tourne */
  let verrou = null;
  async function veille(on) {
    try {
      if (on && 'wakeLock' in navigator && !verrou) { verrou = await navigator.wakeLock.request('screen'); verrou.addEventListener('release', () => { verrou = null; }); }
      if (!on && verrou) { await verrou.release(); verrou = null; }
    } catch (e) { verrou = null; }
  }

  function ouvrir(opts = {}) {
    const phases = lireTempo(opts.tempo);
    let mode = phases ? 'tempo' : 'bpm';
    let bpm = Number(localStorage.getItem('cmj-bpm')) || 60;
    const repsCible = parseInt(opts.reps, 10) || null;
    let arretAuto = !!repsCible;

    const phaseEl = h('div', { class: 'met-phase' }, 'Prêt');
    const compteEl = h('div', { class: 'met-compte' }, '');
    const repEl = h('div', { class: 'met-rep' }, '');
    const rond = h('div', { class: 'met-rond' }, compteEl);
    const btn = h('button', { class: 'btn large', onclick: () => (m.actif() ? stop() : start()) }, 'Démarrer');

    const m = moteur((b) => {
      if (b.fin) { btn.textContent = 'Démarrer'; phaseEl.textContent = 'Terminé'; compteEl.textContent = ''; repEl.textContent = ''; rond.className = 'met-rond'; delete rond.dataset.type; return; }
      rond.classList.remove('pulse'); void rond.offsetWidth; rond.classList.add('pulse');
      rond.dataset.type = b.phase || b.son;
      phaseEl.textContent = b.label;
      compteEl.textContent = b.compte != null ? String(b.compte) : '';
      repEl.textContent = b.rep ? `Répétition ${b.rep}${repsCible && arretAuto ? ' / ' + repsCible : ''}` : '';
    }, () => { alerte.hidden = false; });

    /* Le son est bloqué : on le dit, au lieu de laisser croire que le métronome est cassé */
    const alerte = h('p', { class: 'met-muet', role: 'alert', hidden: true }, 'Ton téléphone bloque le son, le compte continue à l\'écran. Ferme complètement l\'application, puis rouvre-la.' + (!iphone() ? '' : ' Si ça recommence, mets ton iPhone à jour : iOS 26 a eu un bug de son sur les applications posées sur l\'écran d\'accueil.'));
    const aide = h('p', { class: 'note' });
    const dire = () => { aide.textContent = fort() ? 'Le bip sonne même en mode silencieux, mais il arrête ta musique.' : 'Le bip se mélange à ta musique. Il est muet si ton iPhone est en mode silencieux.'; };
    const sons = iphone() ? h('div', { class: 'onglets-mini met-sons', role: 'group', 'aria-label': 'Son du métronome' }, [['0', 'Avec ma musique'], ['1', 'Même en silencieux']].map(([v, nom]) =>
      h('button', { type: 'button', class: (fort() ? '1' : '0') === v ? 'on' : '', 'aria-pressed': String((fort() ? '1' : '0') === v), onclick: (e) => {
        localStorage.setItem(FORT, v); [...sons.children].forEach((b) => { const on = b === e.currentTarget; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
        dire(); relancer();
      } }, nom))) : null;
    if (sons) dire();

    function genTempo() {
      const seq = [];
      phases.forEach((p) => { for (let k = 0; k < p.temps; k++) seq.push({ son: k === 0 ? p.type : 'tic', phase: p.type, label: p.nom, compte: k + 1, duree: 1 }); });
      const prep = [3, 2, 1].map((n) => ({ son: 'prep', label: 'En place', compte: n, duree: 1 }));
      return (i) => {
        if (i < prep.length) return prep[i];
        const j = i - prep.length, rep = Math.floor(j / seq.length) + 1;
        if (arretAuto && repsCible && rep > repsCible) return null;
        return Object.assign({}, seq[j % seq.length], { rep });
      };
    }
    function genBpm() {
      return (i) => ({ son: 'bpm', label: `${bpm} bpm`, compte: (i % 4) + 1, duree: 60 / bpm });
    }
    function start() { alerte.hidden = true; m.demarrer(mode === 'tempo' ? genTempo() : genBpm()); btn.textContent = 'Arrêter'; }
    function stop() { m.arreter(); btn.textContent = 'Démarrer'; phaseEl.textContent = 'Prêt'; compteEl.textContent = ''; repEl.textContent = ''; rond.className = 'met-rond'; delete rond.dataset.type; }
    function relancer() { if (m.actif()) { m.arreter(); start(); } }

    const bpmVal = h('div', { class: 'met-bpm-val' }, String(bpm));
    const regler = (v) => { bpm = Math.max(30, Math.min(200, v)); bpmVal.textContent = bpm; curseur.value = bpm; localStorage.setItem('cmj-bpm', bpm); relancer(); };
    const curseur = h('input', { type: 'range', min: 30, max: 200, step: 1, value: bpm, class: 'met-curseur', 'aria-label': 'Battements par minute', oninput: (e) => regler(Number(e.target.value)) });
    const zoneBpm = h('div', { class: 'met-bpm' },
      h('div', { class: 'met-bpm-ligne' },
        h('button', { class: 'btn rond', 'aria-label': 'Moins vite', onclick: () => regler(bpm - 1) }, '−'),
        h('div', {}, bpmVal, h('div', { class: 'petit' }, 'battements par minute')),
        h('button', { class: 'btn rond', 'aria-label': 'Plus vite', onclick: () => regler(bpm + 1) }, '+')),
      curseur);

    const zoneTempo = phases ? h('div', { class: 'met-tempo' },
      h('div', { class: 'met-legende' }, phases.map((p) => h('span', { class: 'met-ph', 'data-type': p.type }, `${p.nom.split(' ·')[0]} ${p.temps} s`))),
      repsCible ? h('label', { class: 'case' },
        h('input', { type: 'checkbox', checked: arretAuto, onchange: (e) => { arretAuto = e.target.checked; } }),
        h('span', {}, `S'arrêter après ${repsCible} répétitions`)) : null) : null;

    const onglets = h('div', { class: 'onglets-mini' },
      phases ? h('button', { class: mode === 'tempo' ? 'on' : '', onclick: () => choisir('tempo') }, `Tempo ${opts.tempo}`) : null,
      h('button', { class: mode === 'bpm' ? 'on' : '', onclick: () => choisir('bpm') }, 'BPM'));
    function choisir(md) {
      if (m.actif()) stop();
      mode = md;
      [...onglets.children].forEach((b) => b.classList.toggle('on', (md === 'tempo') === b.textContent.startsWith('Tempo')));
      if (zoneTempo) zoneTempo.style.display = md === 'tempo' ? '' : 'none';
      zoneBpm.style.display = md === 'bpm' ? '' : 'none';
    }

    const corps = h('div', { class: 'met' },
      opts.nom ? h('div', { class: 'met-exo' }, opts.nom) : null,
      onglets, rond, phaseEl, repEl, alerte, zoneTempo, zoneBpm, btn, sons, sons ? aide : null);
    choisir(mode);
    U.sheet('Métronome', corps, { onClose: () => m.arreter() });
  }

  /* Fin du repos : deux bips (mêlés à la musique) et une vibration sur Android */
  function signal() {
    try { const c = audio(); if (c.state !== 'closed') bip(c.currentTime + 0.02, 'montee'); bip(c.currentTime + 0.22, 'montee'); } catch (e) { /* pas de son */ }
    if (navigator.vibrate) navigator.vibrate([120, 80, 120]);
  }
  /* À appeler sur un geste (toucher) pour que l'iPhone autorise le son ensuite */
  function deverrouiller() { try { audio(!!ctx && ctx.state !== 'running'); } catch (e) { /* rien */ } }

  window.Metronome = { ouvrir, lireTempo, signal, deverrouiller };
})();
