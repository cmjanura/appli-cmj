/* Échanges avec le serveur (Google Apps Script).
   Chaque modification entre dans une file gardée sur l'appareil, puis part : sans réseau, rien n'est perdu, l'envoi reprend dès que ça capte.
   Envoi en text/plain : pas de requête préalable du navigateur, ce qu'Apps Script ne sait pas traiter. */
(function () {
  const C = window.CMJ_CONFIG || {};
  const dire = (nom, detail) => window.dispatchEvent(new CustomEvent(nom, { detail }));

  const Api = {
    actif: !!C.api,
    async appel(action, corps) {
      const body = JSON.stringify({ action, ...corps });
      let j;
      try {
        const r = await fetch(C.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body, keepalive: body.length < 30000 });
        j = await r.json();
      } catch (e) { throw new Error('Pas de réseau, ou le serveur ne répond pas.'); }
      if (!j.ok) { const e = new Error(j.erreur || 'Erreur du serveur'); e.serveur = true; throw e; }
      return j.data;
    },

    /* Une file par accès : l'entraîneur, ou le lien d'un client. auth() donne le lien ou la session au moment de l'envoi. */
    file(cle, action, auth) {
      let l = []; try { l = JSON.parse(localStorage.getItem(cle)) || []; } catch (e) { l = []; }
      let enCours = null, enVol = 0, arrete = false;
      const garder = () => { if (l.length) localStorage.setItem(cle, JSON.stringify(l)); else localStorage.removeItem(cle); };
      const F = {
        enAttente: () => l.length,
        attente: () => l.slice(),
        ajouter(ops) {
          ops.forEach((op) => {
            /* Une nouvelle version d'un document pas encore parti remplace la précédente */
            for (let i = l.length - 1; i >= enVol; i--) if (l[i].cle === op.cle) { if (l[i].apres === null || op.apres === null) break; l[i] = { ...op, avant: l[i].avant }; return; }
            l.push(op);
          });
          garder(); F.vider();
        },
        vider() {
          if (enCours) return enCours;
          if (!l.length || arrete) return Promise.resolve();
          enCours = (async () => {
            await null;
            try {
              while (l.length) {
                const lot = l.slice(0, 20); enVol = lot.length;
                try { await Api.appel(action, { ...auth(), ops: lot }); }
                catch (e) {
                  if (!e.serveur) throw e;
                  if (/Session expirée|Lien inconnu/.test(e.message)) { dire('cmj-acces', e.message); throw e; }
                  if (/verrou|lock|timed? ?out|Service|quota/i.test(e.message)) throw e;   /* serveur occupé : on réessaie */
                  if (lot.length > 1) { for (const op of lot) { try { await Api.appel(action, { ...auth(), ops: [op] }); } catch (x) { if (!x.serveur) throw x; U.toast(`Un enregistrement a été refusé : ${x.message}`); } l.shift(); enVol--; garder(); } continue; }
                  U.toast(`Un enregistrement a été refusé : ${e.message}`);
                }
                l.splice(0, lot.length); enVol = 0; garder();
              }
              dire('cmj-file', { n: 0 });
            } catch (e) { dire('cmj-file', { n: l.length, erreur: e.message }); } finally { enVol = 0; enCours = null; }
          })();
          return enCours;
        },
        arreter() { arrete = true; clearInterval(t); window.removeEventListener('online', F.vider); },
      };
      const t = setInterval(() => { if (l.length) F.vider(); }, 20000);
      window.addEventListener('online', F.vider);
      return F;
    },
  };
  window.Api = Api;
})();
