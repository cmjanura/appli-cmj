/* Photos et vidéos des tests de mobilité, importées par le joueur (ou par l'entraîneur s'il les a reçues autrement).
   Le fichier est d'abord gardé sur l'appareil (IndexedDB). En ligne, il part ensuite directement vers le Google Drive de l'entraîneur ; si le réseau coupe, l'envoi reprend où il en était.
   L'autre côté le télécharge quand il l'ouvre. En démo, rien ne quitte ce navigateur. */
(function () {
  const { h } = U;
  let base = null;
  const ouvrir = () => base || (base = new Promise((ok, non) => {
    const r = indexedDB.open('cmj-medias', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('m', { keyPath: 'id' }).createIndex('cid', 'cid');
    r.onsuccess = () => ok(r.result); r.onerror = () => { base = null; non(r.error); };
  }));
  const faire = async (mode, f) => {
    const b = await ouvrir();
    return new Promise((ok, non) => { const t = b.transaction('m', mode), q = f(t.objectStore('m')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => non(t.error); });
  };
  const urls = new Map();
  const url = (m) => { if (!urls.has(m.id)) urls.set(m.id, URL.createObjectURL(m.fichier)); return urls.get(m.id); };
  const estVideo = (m) => m.type.startsWith('video');

  /* Les fichiers ne sont pas dans les données de l'appli : cette date suffit à rafraîchir l'autre onglet ouvert */
  const prevenir = () => { if (!Api.actif) { Store.data().medias = Date.now(); Store.save(); } };
  const tous = () => faire('readonly', (s) => s.getAll());
  const garder = (m) => faire('readwrite', (s) => s.put(m));

  /* ---------- Envoi et téléchargement ---------- */
  const MORCEAU = 5 * 1024 * 1024, avance = {}, ecoutes = new Set();
  let envoi = false, reprise = null;
  /* encours : envois qui tournent ; annules : fichiers supprimés, même au milieu d'un envoi */
  const encours = new Map(), annules = new Set();
  const dire = () => ecoutes.forEach((f) => f());
  const b64 = (blob) => new Promise((ok, non) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => non(r.error); r.readAsDataURL(blob); });
  const octets = (t) => { const s = atob(t), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o; };
  const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
  /* Du téléphone droit vers Google Drive, en un seul envoi. Rend vrai si tout est parti ; sinon le serveur dira où reprendre. */
  const direct = (uri, m, recu) => new Promise((ok) => {
    const f = m.fichier, x = new XMLHttpRequest(); let garde;
    if (encours.has(m.id)) encours.get(m.id).couper = () => x.abort();
    const veille = () => { clearTimeout(garde); garde = setTimeout(() => x.abort(), 90000); };   /* plus rien ne bouge : on coupe et on reprend */
    x.open('PUT', uri); x.setRequestHeader('Content-Range', `bytes ${recu}-${f.size - 1}/${f.size}`);
    x.upload.onprogress = (e) => { veille(); avance[m.id] = Math.min(99, Math.round(((recu + e.loaded) / f.size) * 100)); dire(); };
    x.onloadend = () => { clearTimeout(garde); ok(x.status === 200 || x.status === 201); };
    veille(); x.send(f.slice(recu, f.size, m.type));
  });
  async function envoyerUn(m) {
    const f = m.fichier, base_ = () => { const a = Store.accesMedia(m.cid); if (!a) throw new Error('Accès fermé'); return { ...a, id: m.id }; };
    const debut = () => Api.appel('media.debut', { ...base_(), n: m.n, type: m.type, taille: f.size, date: m.date, origine: location.origin });
    const etat = () => Api.appel('media.etat', base_());
    let r = null, essais = 0, rates = 0;
    const vif = () => { if (annules.has(m.id)) throw new Error('Supprimé'); };
    if (m.commence) { try { r = await etat(); } catch (e) { if (!e.serveur) throw e; } }
    if (!r) { vif(); r = await debut(); m.commence = true; vif(); await garder(m); }
    while (!r.fini) {
      vif();
      avance[m.id] = Math.round((r.recu / f.size) * 100); dire();
      try {
        /* Deux envois directs de suite sans que rien n'arrive : on passe par le serveur, plus lent mais toujours possible */
        if (r.uri && rates < 2) {
          const avant = r.recu, tout = await direct(r.uri, m, r.recu);
          vif();
          if (!tout) await attendre(1500);   /* Google range d'abord ce qu'il a reçu */
          r = await etat();
          if (!r.fini) rates = r.recu > avant ? 0 : rates + 1;
        } else r = await Api.appel('media.morceau', { ...base_(), debut: r.recu, b64: await b64(f.slice(r.recu, r.recu + MORCEAU)) });
      } catch (e) { if (!e.serveur || !/recommencer/.test(e.message) || ++essais > 2) throw e; r = await debut(); }
    }
    vif(); m.etat = 'envoye'; await garder(m); delete avance[m.id];
    Store.noterMedia(m.cid, { id: m.id, n: m.n, type: m.type, date: m.date, taille: f.size, ok: true }); dire();
  }
  /* L'entraîneur télécharge droit depuis son Drive, avec un jeton gardé le temps du téléchargement */
  const recevoir = (a, m, dit) => new Promise((ok, non) => {
    const x = new XMLHttpRequest(); x.open('GET', `https://www.googleapis.com/drive/v3/files/${a.fichier}?alt=media`); x.setRequestHeader('Authorization', `Bearer ${a.jeton}`); x.responseType = 'blob';
    x.onprogress = (e) => { if (dit) dit(Math.min(99, Math.round((e.loaded / m.taille) * 100))); };
    x.onloadend = () => (x.status === 200 && x.response && x.response.size === m.taille ? ok(new Blob([x.response], { type: m.type })) : non(new Error('Téléchargement impossible')));
    x.send();
  });

  const Medias = {
    url, estVideo,
    async liste(cid, n) {
      let l = [];
      try { l = await faire('readonly', (s) => s.index('cid').getAll(cid)); } catch (e) { if (!Api.actif) throw e; }
      if (Api.actif) { const S = Store.medias(cid), ici = new Map(l.map((m) => [m.id, m])); l = S.filter((m) => m.ok || !ici.has(m.id)).map((m) => ({ ...ici.get(m.id), ...m, cid })).concat(l.filter((m) => m.etat !== 'envoye' && !S.some((x) => x.id === m.id && x.ok))); }
      return l.filter((m) => n == null || m.n === n).sort((a, b) => a.date - b.date);
    },
    /* Où en est le joueur : tests arrivés chez l'entraîneur, tests encore en route, total demandé */
    async bilan(c) {
      const tout = Bilan.PARTIES.flatMap(([, l]) => l), l = await Medias.liste(c.id), arrive = (m) => !Api.actif || m.ok || m.etat === 'envoye';
      const faits = tout.filter((n) => l.some((m) => m.n === n && arrive(m))).length;
      return { faits, enRoute: tout.filter((n) => l.some((m) => m.n === n && m.etat !== 'refuse')).length - faits, total: tout.length };
    },
    /* Appelle f à chaque changement d'avancement, tant que l'élément est à l'écran */
    suivre(el, f) { const g = () => { if (el.isConnected) f(); else ecoutes.delete(g); }; ecoutes.add(g); },
    avancement: (m) => (m.etat === 'refuse' ? 'Refusé' : avance[m.id] != null ? `Envoi ${avance[m.id]} %` : m.etat === 'a_envoyer' ? 'En attente' : !m.ok && !m.fichier ? 'Envoi en cours' : null),
    async enAttente(cid) { try { return (await tous()).filter((m) => m.cid === cid && m.etat === 'a_envoyer').length; } catch (e) { return 0; } },
    occupe: () => envoi,
    /* Deux fichiers à la fois : l'ouverture et la confirmation de l'un se font pendant que l'autre part */
    async envoyer() {
      if (!Api.actif || envoi) return;
      envoi = true; clearTimeout(reprise); let verrou = null, panne = null; const pris = new Set();
      const ouvrier = async () => {
        while (!panne) {
          const m = (await tous()).filter((x) => x.etat === 'a_envoyer' && !pris.has(x.id) && !annules.has(x.id) && Store.accesMedia(x.cid)).sort((a, b) => a.date - b.date)[0];
          if (!m) return;
          pris.add(m.id);
          const tour = { m }; encours.set(m.id, tour); tour.fin = envoyerUn(m);
          try { await tour.fin; }
          catch (e) {
            delete avance[m.id];
            if (annules.has(m.id)) { pris.delete(m.id); continue; }
            if (e.serveur && /trop lourd|plein|Seulement|inconnu/.test(e.message)) { m.etat = 'refuse'; await garder(m); U.toast(e.message); dire(); continue; }
            panne = e;
          } finally { encours.delete(m.id); }
        }
      };
      try {
        if (navigator.wakeLock && (await tous()).some((x) => x.etat === 'a_envoyer')) { try { verrou = await navigator.wakeLock.request('screen'); } catch (e) { /* l'écran pourra s'éteindre */ } }
        await Promise.all([ouvrier(), ouvrier()]);
      } catch (e) { panne = e; }
      envoi = false; if (verrou) verrou.release().catch(() => {});
      if (panne) { Object.keys(avance).forEach((k) => delete avance[k]); reprise = setTimeout(() => Medias.envoyer(), 20000); }
      dire();
    },
    /* Rend le fichier lisible : déjà sur l'appareil, ou téléchargé morceau par morceau */
    async charger(m, dit) {
      if (m.fichier) return m;
      const acces = Store.accesMedia(m.cid);
      if (acces && acces.session) { try { m.fichier = await recevoir(await Api.appel('media.jeton', { ...acces, id: m.id }), m, dit); } catch (e) { /* par le serveur, morceau par morceau */ } }
      const parts = []; let d = 0, lu = 0;
      while (!m.fichier && d != null) { const r = await Api.appel('media.lire', { ...Store.accesMedia(m.cid), id: m.id, debut: d }), o = octets(r.b64); parts.push(o); lu += o.length; d = r.suite; if (dit) dit(Math.min(99, Math.round((lu / m.taille) * 100))); }
      if (!m.fichier) m.fichier = new Blob(parts, { type: m.type });
      try { await garder({ id: m.id, cid: m.cid, n: m.n, type: m.type, nom: '', date: m.date, fichier: m.fichier, etat: 'envoye' }); } catch (e) { /* pas de place : relu en ligne la prochaine fois */ }
      return m;
    },
    async ajouter(cid, n, fichiers) {
      let refuses = 0;
      for (const f of fichiers) {
        if (!/^(image|video)\//.test(f.type)) { refuses++; continue; }
        await faire('readwrite', (s) => s.put({ id: U.uid(), cid, n, type: f.type, nom: f.name, date: Date.now(), fichier: f, ...(Api.actif ? { etat: 'a_envoyer' } : {}) }));
      }
      prevenir(); Medias.envoyer();
      if (refuses) U.toast('Seulement des photos ou des vidéos.');
    },
    /* Supprime partout : sur l'appareil, chez l'entraîneur et dans son Drive. Un envoi en cours est d'abord coupé. */
    async supprimer(m) {
      annules.add(m.id);
      try {
        const tour = encours.get(m.id);
        if (tour) { if (tour.couper) tour.couper(); await tour.fin.catch(() => {}); }
        const ici = tour ? tour.m : await faire('readonly', (s) => s.get(m.id)).catch(() => null), la = Store.enLigne && Store.medias(m.cid).find((x) => x.id === m.id);
        if (Api.actif && (la || (ici && ici.commence))) {
          const acces = { ...Store.accesMedia(m.cid), id: m.id };
          /* Coupé juste à la fin, le fichier peut être déjà dans le Drive : le serveur le retrouve ici, puis l'efface */
          if (!(la && la.ok)) { try { await Api.appel('media.etat', acces); } catch (e) { if (!e.serveur) throw e; } }
          await Api.appel('media.suppr', acces); Store.noterMedia(m.cid, m, true);
        }
        try { await faire('readwrite', (s) => s.delete(m.id)); } catch (e) { if (!Api.actif) throw e; }
      } catch (e) { annules.delete(m.id); setTimeout(() => Medias.envoyer(), 500); throw e; }
      urls.delete(m.id); delete avance[m.id]; prevenir(); dire();
    },
    /* Demande confirmation, supprime, et dit si ça n'a pas marché. Rend vrai si le fichier n'existe plus. */
    async demanderSuppr(m, suite = '') {
      if (!await U.confirmer(`Supprimer cette ${estVideo(m) ? 'vidéo' : 'photo'} ? C'est définitif.${suite ? ` ${suite}` : ''}`, 'Supprimer')) return false;
      try { await Medias.supprimer(m); U.toast(estVideo(m) ? 'Vidéo supprimée.' : 'Photo supprimée.'); return true; } catch (e) { U.toast(`Pas supprimée. ${e.message}`); return false; }
    },
    async viderClient(cid) { for (const m of (await tous()).filter((x) => x.cid === cid)) await faire('readwrite', (s) => s.delete(m.id)); },
    vider: () => faire('readwrite', (s) => s.clear()).catch(() => {}),

    /* Ouvre la galerie, l'appareil photo ou les fichiers, puis enregistre */
    importer(cid, n, apres) {
      const i = h('input', { type: 'file', accept: 'image/*,video/*', multiple: true, hidden: true, onchange: async () => {
        const f = [...i.files]; i.remove();
        if (!f.length) return;
        try { await Medias.ajouter(cid, n, f); apres(); } catch (e) { U.toast('Import impossible : il n\'y a peut-être plus assez de place sur l\'appareil.'); }
      } });
      document.body.appendChild(i); i.click();
    },
    vignette(m, onclick) {
      const av = Medias.avancement(m), quoi = estVideo(m) ? 'Vidéo' : 'Photo';
      if (!m.fichier) return h('button', { type: 'button', class: 'vgn sans' + (estVideo(m) ? ' film' : ''), disabled: !m.ok, onclick }, h('span', {}, quoi), h('span', {}, av || U.fmtDM(U.iso(new Date(m.date)))));
      const v = estVideo(m) ? h('video', { src: `${url(m)}#t=0.1`, muted: true, playsinline: true, preload: 'metadata' }) : h('img', { src: url(m), alt: '' });
      return h('button', { type: 'button', class: 'vgn' + (estVideo(m) ? ' film' : ''), 'aria-label': `${quoi} importée le ${U.fmtDM(U.iso(new Date(m.date)))}${av ? `, ${av.toLowerCase()}` : ''}`, onclick }, v, av ? h('span', { class: 'vgn-av' }, av) : null);
    },

    /* Côté joueur : la vignette et sa croix */
    rang(zone, l, remplir) {
      const signe = l.map((m) => `${m.id}${!!m.ok}${m.etat}${!!m.fichier}${!!Medias.avancement(m)}`).join();
      if (zone.dataset.signe === signe && l.length) { l.forEach((m, i) => { const t = zone.children[i].querySelector('.vgn-av'); if (t) t.textContent = Medias.avancement(m); }); return; }   /* sinon, la croix changerait sous le doigt à chaque pour cent */
      zone.dataset.signe = signe; zone.hidden = !l.length;
      U.clear(zone).append(...l.map((m) => h('span', { class: 'vgn-w' }, Medias.vignette(m, () => voir(m, remplir)),
        h('button', { type: 'button', class: 'vgn-x', 'aria-label': `Supprimer ${estVideo(m) ? 'cette vidéo' : 'cette photo'}`, onclick: async (e) => { const b = e.currentTarget; b.disabled = true; if (await Medias.demanderSuppr(m)) remplir(); else b.disabled = false; } }, '×'))));
    },

    /* Côté joueur : tous les tests rangés par position, la consigne, ses fichiers et ce qu'il a senti. Tout est replié : la liste est longue, il avance quand il veut. */
    tests(c) {
      const R = Store.releve(c.id), total = h('p', { class: 'ts-total', role: 'status' }), nbs = {}, majs = [], tout = Bilan.PARTIES.flatMap(([, l]) => l);
      const charge = Medias.liste(c.id).catch(() => []);   /* navigation privée : pas de stockage */
      const compter = () => { const k = tout.filter((n) => nbs[n]).length; total.textContent = `${k} ${k > 1 ? 'tests importés' : 'test importé'} sur ${tout.length}`; majs.forEach((f) => f()); };
      const un = (n) => {
        const g = Bilan.parN(n), r = R[n] || (R[n] = {}), zone = h('div', { class: 'vgns' }), etat = h('span', { class: 'ts-etat' });
        const poser = (l) => {
          Medias.rang(zone, l, remplir);
          nbs[n] = l.length; etat.textContent = l.length ? l.map(Medias.avancement).find(Boolean) || (l.length > 1 ? `${l.length} fichiers` : 'Importé') : 'À filmer'; etat.classList.toggle('fait', !!l.length);
        };
        const remplir = async () => { try { poser(await Medias.liste(c.id, n)); } catch (e) { poser([]); } compter(); };
        charge.then((l) => poser(l.filter((m) => m.n === n)));
        Medias.suivre(zone, async () => { const l = await Medias.liste(c.id, n).catch(() => null); if (l && (l.length || nbs[n])) { poser(l); compter(); } });
        const choix = (cle, nom) => h('div', { class: 'sens' }, h('span', {}, nom), ['Étirement', 'Pincement'].map((v) => {
          const b = h('button', { type: 'button', class: 'opt' + (r[cle] === v ? ' on' : ''), 'aria-pressed': String(r[cle] === v), onclick: () => {
            r[cle] = r[cle] === v ? null : v; Store.save();
            b.parentNode.querySelectorAll('.opt').forEach((x) => { const on = x.textContent === r[cle]; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
          } }, v); return b;
        }));
        const ou = h('input', { class: 'input', placeholder: 'Où ?', 'aria-label': `Où, ${g.nom.toLowerCase()}`, value: r.ou || '', oninput: () => { r.ou = ou.value; Store.save(); } });
        const cote = g.lignes && !g.lignes[0].texte || (g.car && g.mvts.every((k) => k.c)), dit = (t, x) => (x ? h('p', { class: 'ts-c' }, h('strong', {}, `${t} : `), x) : null);
        return h('details', { class: 'tst' }, h('summary', {}, h('span', { class: 'ts-nom' }, g.nom), etat),
          dit('Matériel', g.mat), dit('Position', g.pos), dit('Passif', g.passif), dit(g.car ? 'Mouvement' : g.mot || 'Actif', g.actif),
          g.car ? h('p', { class: 'ts-c' }, 'Trois tours lents dans chaque sens', cote ? ', de chaque côté.' : '.') : [g.fin ? h('p', { class: 'ts-c' }, g.fin) : null, cote ? h('p', { class: 'ts-c' }, 'Fais les deux côtés.') : null],
          dit('Caméra', g.camera[0].toLowerCase() + g.camera.slice(1)),
          g.video ? h('button', { type: 'button', class: 'lien-btn', onclick: () => U.sheet(g.nom, U.videoFrame(g.video), { large: true }) }, 'Voir la démonstration') : null,
          zone, h('button', { type: 'button', class: 'btn ghost', 'aria-label': `Importer une photo ou une vidéo, ${g.nom}`, onclick: () => Medias.importer(c.id, n, () => { remplir(); U.toast('Importé.'); }) }, 'Importer une photo ou une vidéo'),
          h('p', { class: 'ts-c' }, 'Ce que tu ressens en fin de mouvement\u00a0:'), cote ? [choix('g', 'Gauche'), choix('d', 'Droite')] : [choix('g', g.nom === 'Cou' ? 'Cou' : 'Dos'), ou]);
      };
      const parties = Bilan.PARTIES.map(([nom, l]) => {
        const nb = h('span', { class: 'petit doux' }), dire = () => { nb.textContent = `${l.filter((n) => nbs[n]).length} sur ${l.length}`; }; majs.push(dire);
        return h('section', { class: 'carte ts' }, h('div', { class: 'ts-t' }, h('h2', { class: 'fi-t' }, nom), nb),
          nom === 'Rotations contrôlées' ? h('p', { class: 'petit doux' }, 'Dessine le plus grand cercle possible avec une articulation, lentement, tout le reste du corps immobile. Ça doit être lent et contrôlé, pas forcé.') : null, l.map(un));
      });
      charge.then(compter);
      const fil = h('p', { class: 'ts-envoi', role: 'status', hidden: true }), dit = async () => { const k = await Medias.enAttente(c.id); fil.hidden = !k; fil.textContent = `Envoi en cours : encore ${k} ${k > 1 ? 'fichiers' : 'fichier'}. Garde l'application ouverte, de préférence en wifi.`; };
      if (Api.actif) { Medias.suivre(fil, dit); setTimeout(dit, 0); }
      return [total, fil, ...parties];
    },
    /* Les longueurs du corps et les photos, pour les proportions. Rien n'est obligatoire. */
    corps(c) {
      const R = Store.releve(c.id), o = R.os || (R.os = {}), n = Bilan.PHOTOS.n, zone = h('div', { class: 'vgns' });
      const remplir = async () => { let l = []; try { l = await Medias.liste(c.id, n); } catch (e) { /* navigation privée */ } Medias.rang(zone, l, remplir); };
      remplir();
      return h('section', { class: 'carte ts' }, h('h2', { class: 'fi-t' }, 'Les longueurs de ton corps'), h('p', { class: 'petit doux' }, 'Elles me servent à choisir tes variantes d\'exercices. Au mètre ruban, pieds nus, au demi-centimètre près. À deux, c\'est plus précis. Touche « Où prendre la mesure ? » pour voir le schéma.'),
        Bilan.OS.map((s) => { const i = h('input', { id: `os-${s.id}`, class: 'input', inputmode: 'decimal', autocomplete: 'off', value: o[s.id] != null ? U.num(o[s.id]) : '', onchange: () => {
          const v = U.readNum(i.value); if (i.value.trim() && (v == null || v < s.min || v > s.max)) { U.toast(`${s.nom} : vérifie la valeur.`); i.value = o[s.id] != null ? U.num(o[s.id]) : ''; return; }
          if (v == null) delete o[s.id]; else o[s.id] = v; Store.save(); U.toast('Enregistré.');
        } });
        return h('div', { class: 'mes' }, h('div', {}, h('label', { class: 'mes-nom', for: `os-${s.id}` }, s.nom), h('button', { type: 'button', class: 'mes-ou', 'aria-label': `Où prendre la mesure ? ${s.nom}`, onclick: () => U.sheet(s.nom, h('div', {}, Schemas.svg(s.id, s.nom), h('p', { class: 'texte' }, Schemas.texte(s.id)))) }, 'Où prendre la mesure\u00a0?')), h('div', { class: 'avec-unite' }, i, h('span', { class: 'unite' }, 'cm'))); }),
        h('h3', { class: 'ts-h' }, 'Tes photos'), h('p', { class: 'petit doux' }, 'Facultatif : debout, bras relâchés, une de face, une de profil, une de dos.'), zone,
        h('button', { type: 'button', class: 'btn ghost', onclick: () => Medias.importer(c.id, n, () => { remplir(); U.toast('Importé.'); }) }, 'Importer des photos'));
    },
  };
  function voir(m, apres) {
    const zone = h('div', {}, h('p', { class: 'texte doux', role: 'status' }, 'Téléchargement…'));
    const s = U.sheet(estVideo(m) ? 'Ta vidéo' : 'Ta photo', h('div', { class: 'voir' }, zone,
      h('button', { type: 'button', class: 'btn ghost suppr', onclick: async () => { if (await Medias.demanderSuppr(m)) { s.fermer(); apres(); } } }, estVideo(m) ? 'Supprimer cette vidéo' : 'Supprimer cette photo')), { large: true });
    const poser = () => U.clear(zone).append(estVideo(m) ? h('video', { src: url(m), controls: true, playsinline: true }) : h('img', { src: url(m), alt: '' }));
    if (m.fichier) poser(); else Medias.charger(m, (p) => { zone.firstChild.textContent = `Téléchargement ${p} %`; }).then(poser).catch((e) => { zone.firstChild.textContent = e.message; });
  }
  window.Medias = Medias;
})();
