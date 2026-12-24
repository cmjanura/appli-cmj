/* Métronome intégré, deux modes :
   - Tempo : lit le tempo prescrit (descente-pause-montée, X = le plus vite possible ; un 4e chiffre = pause en haut),
     un bip par seconde, un son différent au début de chaque phase, et le compte des répétitions ;
   - BPM : un bip régulier, vitesse réglable.
   Le son est fabriqué par le navigateur (Web Audio), sans fichier audio. Sur iPhone, ce type de son se mélange à la
   musique au lieu de la couper (type de session « ambient »), mais il se tait quand l'iPhone est en mode silencieux. */
(function () {
  const { h } = U;
  let ctx = null;

  function audio() {
    if (!ctx) {
      try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { /* ancien navigateur */ }
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  const SONS = {
    descente: { f: 880, g: 0.5 }, pause: { f: 620, g: 0.45 }, montee: { f: 1320, g: 0.7 }, haut: { f: 620, g: 0.45 },
    tic: { f: 520, g: 0.28 }, prep: { f: 440, g: 0.35 }, accent: { f: 1180, g: 0.6 }, bpm: { f: 760, g: 0.4 },
  };
  function bip(t, type) {
    const s = SONS[type] || SONS.tic, c = audio();
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.value = s.f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(s.g, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g).connect(c.destination);
    o.start(t); o.stop(t + 0.1);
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

  /* Moteur : planifie les bips un peu en avance (méthode classique, précise même si l'écran rame) */
  function moteur(onBeat) {
    let timer = null, prochain = 0, i = 0, gen = null, file = [], raf = null;
    const AVANCE = 0.12;
    function tick() {
      const c = audio();
      while (prochain < c.currentTime + AVANCE) {
        const b = gen(i++);
        if (!b) { arreter(true); return; }
        bip(prochain, b.son);
        file.push({ t: prochain, b });
        prochain += b.duree;
      }
    }
    function dessiner() {
      const c = ctx;
      while (file.length && file[0].t <= c.currentTime) onBeat(file.shift().b);
      raf = requestAnimationFrame(dessiner);
    }
    function demarrer(g) {
      gen = g; i = 0; file = [];
      const c = audio();
      prochain = c.currentTime + 0.08;
      tick(); timer = setInterval(tick, 25); dessiner();
      veille(true);
    }
    function arreter(fin) {
      clearInterval(timer); timer = null; cancelAnimationFrame(raf);
      if (fin) { setTimeout(() => onBeat({ fin: true }), Math.max(0, (prochain - ctx.currentTime) * 1000)); }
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
    });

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
    function start() { m.demarrer(mode === 'tempo' ? genTempo() : genBpm()); btn.textContent = 'Arrêter'; }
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
      onglets, rond, phaseEl, repEl, zoneTempo, zoneBpm, btn,
      h('p', { class: 'note' }, 'Sur iPhone, enlève le mode silencieux pour entendre le bip.'));
    choisir(mode);
    U.sheet('Métronome', corps, { onClose: () => m.arreter() });
  }

  /* Fin du repos : deux bips (mêlés à la musique) et une vibration sur Android */
  function signal() {
    try { const c = audio(); bip(c.currentTime + 0.02, 'montee'); bip(c.currentTime + 0.22, 'montee'); } catch (e) { /* pas de son */ }
    if (navigator.vibrate) navigator.vibrate([120, 80, 120]);
  }
  /* À appeler sur un geste (toucher) pour que l'iPhone autorise le son ensuite */
  function deverrouiller() { try { audio(); } catch (e) { /* rien */ } }

  window.Metronome = { ouvrir, lireTempo, signal, deverrouiller };
})();
