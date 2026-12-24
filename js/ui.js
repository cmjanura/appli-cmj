/* Outils communs : création d'éléments, dates en français, fenêtres du bas, messages. */
(function () {
  const U = {};

  U.h = function (tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'style' && typeof v === 'object') {
          for (const [p, pv] of Object.entries(v)) { if (p.startsWith('--')) el.style.setProperty(p, pv); else el.style[p] = pv; }
        }
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'value') el.value = v;
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, v);
      }
    }
    const add = (c) => {
      if (c == null || c === false) return;
      if (Array.isArray(c)) c.forEach(add);
      else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    };
    kids.forEach(add);
    return el;
  };
  const h = U.h;

  U.clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
  U.uid = () => Math.random().toString(36).slice(2, 10);
  U.token = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 20);

  /* Dates (format ISO local AAAA-MM-JJ) */
  U.JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  U.MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  U.MOIS_C = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  U.iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  U.parse = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
  U.today = () => U.iso(new Date());
  U.addDays = (iso, n) => { const d = U.parse(iso); d.setDate(d.getDate() + n); return U.iso(d); };
  U.diffDays = (a, b) => Math.round((U.parse(b) - U.parse(a)) / 86400000);
  U.weekStart = (iso) => { const d = U.parse(iso); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return U.iso(d); };
  U.jour1 = (n) => (n === 1 ? '1er' : String(n));
  U.fmtLong = (iso) => { const d = U.parse(iso); return `${U.JOURS[d.getDay()]} ${U.jour1(d.getDate())} ${U.MOIS[d.getMonth()]}`; };
  U.fmtDate = (iso) => { const d = U.parse(iso); return `${U.jour1(d.getDate())} ${U.MOIS[d.getMonth()]} ${d.getFullYear()}`; };
  U.fmtDay = (iso) => { const d = U.parse(iso); return `${U.JOURS[d.getDay()].slice(0, 3)}. ${d.getDate()} ${U.MOIS_C[d.getMonth()]}`; };
  U.fmtDM = (iso) => { const d = U.parse(iso); return `${d.getDate()} ${U.MOIS_C[d.getMonth()]}`; };

  /* Nombres à la française : 82,5 */
  U.num = (x) => (x == null || x === '' ? '' : String(Math.round(Number(x) * 100) / 100).replace('.', ','));
  U.readNum = (s) => { if (s == null) return null; const t = String(s).trim().replace(',', '.'); if (t === '') return null; const n = Number(t); return Number.isFinite(n) ? n : null; };
  U.euros = (n) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} €`;
  U.duree = (s) => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60), r = s % 60; return m ? `${m}:${String(r).padStart(2, '0')}` : `${r} s`; };
  /* Temps d'une performance, en secondes : 3,05 s ou 1:28 */
  U.temps = (s) => { if (s == null) return '—'; if (s < 60) return `${U.num(s)} s`; const t = Math.round(s); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
  U.reposTxt = (s) => (s >= 60 ? (s % 60 ? `${Math.floor(s / 60)} min ${s % 60}` : `${s / 60} min`) : `${s} s`);

  U.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  /* Message bref en bas de l'écran */
  let toastEl, toastT;
  U.toast = (msg) => {
    if (!toastEl) { toastEl = h('div', { class: 'toast', role: 'status' }); document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2600);
  };

  /* Fenêtre qui monte du bas (téléphone) ou s'ouvre au centre (ordinateur) */
  U.sheet = (titre, contenu, opts = {}) => {
    const fermer = () => { fond.classList.remove('on'); setTimeout(() => fond.remove(), 220); if (opts.onClose) opts.onClose(); document.removeEventListener('keydown', esc); };
    const esc = (e) => { if (e.key === 'Escape') fermer(); };
    const boite = h('div', { class: 'sheet' + (opts.large ? ' large' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': titre },
      h('div', { class: 'sheet-tete' },
        h('div', { class: 'sheet-titre' }, titre),
        h('button', { class: 'btn-x', 'aria-label': 'Fermer', onclick: fermer }, '×')),
      h('div', { class: 'sheet-corps' }, contenu));
    const fond = h('div', { class: 'fond', onclick: (e) => { if (e.target === fond) fermer(); } }, boite);
    document.body.appendChild(fond);
    document.addEventListener('keydown', esc);
    requestAnimationFrame(() => fond.classList.add('on'));
    return { fermer, boite };
  };

  U.confirmer = (question, oui = 'Oui', non = 'Annuler') => new Promise((res) => {
    let rep = false;
    const s = U.sheet('Confirmer', h('div', {},
      h('p', { class: 'texte' }, question),
      h('div', { class: 'ligne-btn' },
        h('button', { class: 'btn', onclick: () => { rep = true; s.fermer(); } }, oui),
        h('button', { class: 'btn ghost', onclick: () => s.fermer() }, non))), { onClose: () => res(rep) });
  });

  /* Identifiant d'une vidéo YouTube, quelle que soit la forme du lien */
  U.youtubeId = (lien) => {
    if (!lien) return null;
    const s = String(lien).trim();
    if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
    const m = s.match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : null;
  };

  /* Lecteur YouTube intégré : reste dans l'appli (playsinline), sans suggestions d'autres chaînes en fin de vidéo,
     en boucle, sans le son au départ (les démos se regardent en boucle). */
  U.videoFrame = (id) => h('div', { class: 'video' },
    h('iframe', {
      src: `https://www.youtube-nocookie.com/embed/${id}?playsinline=1&rel=0&autoplay=1&mute=1&loop=1&playlist=${id}&modestbranding=1`,
      title: 'Démonstration', allow: 'autoplay; encrypted-media; picture-in-picture', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin',
    }));

  window.U = U;
})();
