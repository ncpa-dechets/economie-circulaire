/* Page de suivi : tout vient de data/indicateurs.js, produit par scripts/indicateurs.py. */
"use strict";
(() => {
  const I = window.INDICATEURS, $ = id => document.getElementById(id), docs = I.documents;
  const ETATS = { jour: "À jour", ancien: "À actualiser", vide: "À demander ou à collecter" };
  const compte = e => I.socle.filter(x => x.etat === e).length, date = d => new Date(d + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  const page = x => docs[x.doc].lien + (x.page ? "#page=" + x.page : ""), externe = (href, ...t) => el("a", { href, target: "_blank", rel: "noopener" }, ...t);
  const renvoi = x => externe(page(x), `${docs[x.doc].court}, ${x.ref}${x.page ? ", p. " + x.page : ""}`);

  const repris = I.socle.filter(x => x.documents.length).length;
  $("resume").textContent = `${I.socle.length} indicateurs proposés pour faire vivre l'observatoire. ${repris} viennent de documents déjà adoptés ou de la liste de l'ADEME. ${compte("jour")} sont à jour, ${compte("vide") + compte("ancien")} restent à remplir.`;

  // La liste, par pilier
  const valeur = (x, v) => el("b", {}, nb(v, v % 1 ? x.decimales : 0));
  function fiche(x) {
    const ligne = (t, ...d) => [el("dt", {}, t), el("dd", {}, ...d)], suite = x.valeurs.slice(-6);
    return el("div", { class: "fiche" },
      el("div", {}, el("p", {}, x.definition), x.depart ? el("p", {}, `Point de départ : ${x.depart}.`) : null, x.note ? el("p", {}, x.note) : null,
        suite.length > 1 ? el("table", {}, el("thead", {}, el("tr", {}, ...suite.map(v => el("th", { scope: "col" }, String(v[0]))))), el("tbody", {}, el("tr", {}, ...suite.map(v => el("td", {}, nb(v[1], x.decimales)))))) : null),
      el("dl", {},
        ...ligne("Documents", ...(x.documents.length ? x.documents.map(d => el("div", {}, renvoi(d))) : ["Aucun. Ajouté par l'observatoire"])), ...x.documents.filter(d => d.ecart).flatMap(d => ligne("Différence avec l'ADEME", d.ecart)),
        ...ligne("Source", x.source, ...(x.valeurs.at(-1)?.[2] ? [el("div", {}, x.valeurs.at(-1)[2])] : [])), ...ligne("Service", x.service),
        ...ligne("Remplissage", x.mode === "auto" ? "Automatique" : "À saisir dans Excel", `, ${x.frequence.toLowerCase()}`),
        ...(x.avancement ? ligne("Où en est-on", x.avancement) : []), ...ligne("Code", x.id)));
  }
  function liste(filtre) {
    $("liste").replaceChildren(...Object.entries(I.piliers).flatMap(([id, nom]) => {
      const tous = I.socle.filter(x => x.pilier === id), vus = tous.filter(x => !filtre || x.etat === filtre);
      return !vus.length ? [] : [el("h3", {}, nom, el("small", {}, `${tous.filter(x => x.etat === "jour").length} à jour sur ${tous.length}`)), ...vus.map(x => {
        const v = x.valeurs.at(-1);
        return el("details", { class: "ind" }, el("summary", {},
          el("span", { class: "nom" }, x.nom, el("small", {}, x.unite + (x.documents.some(d => d.doc === "ademe" && !d.ecart) ? ", indicateur ADEME" : ""))),
          el("span", { class: "val" }, ...(v ? [valeur(x, v[1]), el("small", {}, `en ${v[0]}`)] : [el("small", {}, x.service)])),
          el("small", { class: "but" }, x.cible ? "Objectif : " + x.cible.texte : "Pas d'objectif chiffré"),
          el("span", { class: "pastille " + x.etat }, ETATS[x.etat])), fiche(x));
      })];
    }));
  }
  const boutons = [["", "Tous", I.socle.length], ...Object.entries(ETATS).map(([k, t]) => [k, t, compte(k)])].filter(b => b[2]).map(([k, t, n]) =>
    el("button", { type: "button", "aria-pressed": String(!k), onclick: e => { boutons.forEach(b => b.setAttribute("aria-pressed", String(b === e.currentTarget))); liste(k); } }, `${t} (${n})`));
  $("f-etat").append(...boutons);
  liste("");

  // Le recensement
  const tableau = (tetes, lignes) => el("table", {}, el("thead", {}, el("tr", {}, ...tetes.map(t => el("th", { scope: "col" }, t)))), el("tbody", {}, ...lignes));
  $("n-recensement").textContent = `${I.recensement.length} indicateurs liés à l'économie circulaire, relevés dans ${Object.keys(docs).length} documents.`;
  $("t-documents").append(tableau(["Document", "Statut", "Ce qu'il apporte", "Indicateurs"], Object.entries(docs).map(([k, d]) =>
    el("tr", {}, el("td", {}, externe(d.lien, d.nom)), el("td", {}, d.statut), el("td", {}, d.portee), el("td", { "data-t": "Indicateurs" }, String(I.recensement.filter(x => x.doc === k).length))))));
  $("f-document").append(...Object.entries(docs).map(([k, d]) => el("option", { value: k }, d.court)));
  $("f-pilier").append(...Object.entries(I.piliers).map(([k, t]) => el("option", { value: k }, t)));
  const noms = Object.fromEntries(I.socle.map(x => [x.id, x.nom]));
  function recensement() {
    const vus = I.recensement.filter(x => (!$("f-document").value || x.doc === $("f-document").value) && (!$("f-pilier").value || x.pilier === $("f-pilier").value));
    $("compteur").textContent = vus.length ? `${vus.length} indicateur${vus.length > 1 ? "s" : ""}, dont ${vus.filter(x => x.socle).length} repris dans la liste` : "Aucun indicateur dans ce document pour ce pilier";
    $("t-recensement").replaceChildren(...(vus.length ? [tableau(["Document et action", "Indicateur", "Objectif", "Dans la liste"], vus.map(x => el("tr", {},
      el("td", {}, renvoi(x)), el("td", {}, x.indicateur, el("small", {}, I.piliers[x.pilier] + (x.porteur ? ", " + x.porteur : "")), x.mesure ? el("small", { class: "mesure" }, `${x.mesure.texte}. ${x.mesure.source}, p. ${x.mesure.page}`) : null), x.cible ? el("td", { "data-t": "Objectif" }, x.cible) : el("td", {}), x.socle ? el("td", { "data-t": "Dans la liste" }, noms[x.socle]) : el("td", {}))))] : []));
  }
  $("f-document").addEventListener("change", recensement); $("f-pilier").addEventListener("change", recensement);
  recensement();

  $("t-reunir").append(...I.a_reunir.map(x => el("li", {}, el("b", {}, x.document), x.utilite, el("small", {}, "À demander : " + x.service))));
  $("pied").textContent = `Suivi mis à jour le ${date(I.genere_le)}. Un indicateur est à jour quand sa valeur porte sur ${I.annee_attendue} ou après.`;
})();
