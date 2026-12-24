/* Page « Quels indicateurs suivre ? » : la liste vient de data/indicateurs.js. Les réponses restent dans le navigateur, seul l'export Excel les fait sortir. */
"use strict";
(() => {
  const I = window.INDICATEURS, $ = id => document.getElementById(id), CLE = "observatoire-avis-indicateurs";
  // Valeur gardée, libellé affiché et exporté, ton
  const SUIVRE = [["oui", "Retenir", "pour"], ["voir", "À discuter", "entre"], ["non", "Écarter", "contre"]];
  const DONNEE = [["oui", "Oui", "pour"], ["construire", "À construire", "entre"], ["complique", "Trop compliqué", "contre"], ["inconnu", "Je ne sais pas", ""]];
  const Q_SUIVRE = "Faut-il le suivre ?", Q_DONNEE = "A-t-on la donnée ?", AUTO = "Calcul automatique";
  const libelle = (choix, v) => choix.find(c => c[0] === v)?.[1] || "", pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;

  // Un contenu abîmé ou d'une ancienne version ne doit pas bloquer la page
  function lire() {
    const vide = { par: "", avis: {}, propositions: [] };
    try {
      const r = JSON.parse(localStorage.getItem(CLE)) || {};
      return { par: typeof r.par === "string" ? r.par : "", avis: r.avis && typeof r.avis === "object" ? r.avis : {}, propositions: Array.isArray(r.propositions) ? r.propositions : [] };
    } catch { return vide; }
  }
  let R = lire();
  function garder() {
    try { localStorage.setItem(CLE, JSON.stringify(R)); }
    catch { $("garde").textContent = "Ce navigateur ne garde pas vos réponses : exportez le fichier Excel avant de fermer la page."; }
    decompte();
  }
  const avis = id => R.avis[id] || {};
  function noter(id, cle, v) {
    const a = { ...avis(id), [cle]: v };
    if (!v) delete a[cle];
    if (Object.keys(a).length) R.avis[id] = a; else delete R.avis[id];
    garder();
  }

  const manuels = I.socle.filter(x => x.mode === "manuel").length;
  $("resume").textContent = `Voici ${I.socle.length} indicateurs proposés pour l'observatoire. Dites lesquels garder et, pour ${manuels} d'entre eux, si la donnée est disponible. Les ${I.socle.length - manuels} autres sont déjà calculés automatiquement.`;

  // Une question : des boutons dont un seul est actif, et qu'un second clic désactive
  function question(x, cle, titre, choix) {
    const boutons = choix.map(([v, t, ton]) => el("button", { type: "button", class: ton, "aria-pressed": String(avis(x.id)[cle] === v), onclick: () => {
      const nouveau = avis(x.id)[cle] === v ? "" : v;
      noter(x.id, cle, nouveau);
      boutons.forEach((b, i) => b.setAttribute("aria-pressed", String(choix[i][0] === nouveau)));
    } }, t));
    return [el("span", {}, titre), el("div", { class: "seg", role: "group", "aria-label": `${titre} ${x.nom}` }, ...boutons)];
  }
  function remarque(x) {
    const boite = el("div", { class: "remarque" });
    const champ = () => { const t = el("textarea", { rows: 2, maxlength: 1000, "aria-label": `Remarque : ${x.nom}`, placeholder: "Votre remarque, ou la raison de votre choix", oninput: e => noter(x.id, "remarque", e.target.value.trim()) }); t.value = avis(x.id).remarque || ""; return t; };
    boite.append(avis(x.id).remarque ? champ() : el("button", { type: "button", class: "lien", "aria-label": `Ajouter une remarque : ${x.nom}`, onclick: () => { const t = champ(); boite.replaceChildren(t); t.focus(); } }, "Ajouter une remarque"));
    return boite;
  }
  const ligne = x => el("article", { class: "avis" },
    el("div", {}, el("h4", {}, x.nom), el("p", { class: "def" }, x.definition), el("small", {}, `Unité : ${x.unite}. Service concerné : ${x.service}.`)),
    el("div", { class: "choix" }, ...question(x, "suivre", Q_SUIVRE, SUIVRE),
      ...(x.mode === "auto" ? [el("span", {}, Q_DONNEE), el("span", { class: "calcul" }, "Oui, calculée automatiquement")] : question(x, "donnee", Q_DONNEE, DONNEE)), remarque(x)));

  // Filtres. La liste ne bouge pas pendant qu'on répond : elle n'est refaite qu'au changement de filtre
  const F = { sans: false, service: "" }, services = x => x.service.split(", ").map(s => s[0].toUpperCase() + s.slice(1));
  function liste() {
    const vus = I.socle.filter(x => (!F.sans || !avis(x.id).suivre) && (!F.service || services(x).includes(F.service)));
    $("liste").replaceChildren(...Object.entries(I.piliers).flatMap(([id, nom]) => {
      const l = vus.filter(x => x.pilier === id);
      return l.length ? [el("h3", {}, nom, el("small", {}, pluriel(l.length, "indicateur"))), ...l.map(ligne)] : [];
    }));
    $("n-liste").textContent = vus.length ? `${pluriel(vus.length, "indicateur")} affiché${vus.length > 1 ? "s" : ""}` : "Aucun indicateur pour ces filtres";
  }
  const vues = [[false, "Tous"], [true, "Sans avis"]].map(([v, t]) => el("button", { type: "button", "aria-pressed": String(v === F.sans), onclick: e => { F.sans = v; vues.forEach(b => b.setAttribute("aria-pressed", String(b === e.currentTarget))); liste(); } }, t));
  $("f-vus").append(...vues);
  $("f-service").append(el("option", { value: "" }, `Tous : ${I.socle.length}`), ...[...new Set(I.socle.flatMap(services))].sort((a, b) => a.localeCompare(b, "fr")).map(s => el("option", { value: s }, `${s} : ${I.socle.filter(x => services(x).includes(s)).length}`)));
  $("f-service").addEventListener("change", e => { F.service = e.target.value; liste(); });

  // Propositions
  function propositions() {
    $("propositions").replaceChildren(...R.propositions.map((p, i) => {
      const suivi = cle => ({ oninput: e => { p[cle] = e.target.value; garder(); } });
      const nom = el("input", { maxlength: 150, ...suivi("nom") }), raison = el("textarea", { rows: 1, maxlength: 1000, ...suivi("raison") });
      const pilier = el("select", suivi("pilier"), el("option", { value: "" }, "À préciser"), ...Object.entries(I.piliers).map(([k, t]) => el("option", { value: k }, t)));
      nom.value = p.nom || ""; raison.value = p.raison || ""; pilier.value = I.piliers[p.pilier] ? p.pilier : "";
      return el("div", { class: "proposition" }, el("label", {}, "Indicateur", nom), el("label", {}, "Pilier", pilier), el("label", {}, "Pourquoi le suivre, où trouver la donnée", raison),
        el("button", { type: "button", class: "lien", "aria-label": `Retirer la proposition ${i + 1}`, onclick: () => { R.propositions.splice(i, 1); garder(); propositions(); $("ajouter").focus(); } }, "Retirer"));
    }));
  }
  $("ajouter").addEventListener("click", () => { R.propositions.push({ nom: "", pilier: "", raison: "" }); garder(); propositions(); $("propositions").lastElementChild.querySelector("input").focus(); });
  const proposees = () => R.propositions.filter(p => (p.nom || "").trim() || (p.raison || "").trim());

  // Le même décompte dans la barre et dans le fichier Excel
  function bilan() {
    const n = v => I.socle.filter(x => avis(x.id).suivre === v).length, total = SUIVRE.reduce((s, c) => s + n(c[0]), 0), p = proposees().length;
    return `${total} avis sur ${I.socle.length}` + (total ? ` : ${n("oui")} à retenir, ${n("voir")} à discuter, ${n("non")} à écarter` : "") + (p ? `. ${pluriel(p, "proposition")}` : "");
  }
  function decompte() { $("decompte").textContent = bilan(); }

  const par = $("par");
  par.addEventListener("input", () => { R.par = par.value; garder(); });
  function tout() { par.value = R.par; liste(); propositions(); decompte(); }
  $("effacer").addEventListener("click", () => {
    if (!confirm("Effacer toutes vos réponses sur cet ordinateur ? Les fichiers Excel déjà exportés ne changent pas.")) return;
    R = { par: "", avis: {}, propositions: [] }; garder(); tout();
  });

  $("exporter").addEventListener("click", () => {
    const qui = R.par.trim(), d = new Date(), jour = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-");
    const rang = Object.keys(I.piliers), ordre = [...I.socle].sort((a, b) => rang.indexOf(a.pilier) - rang.indexOf(b.pilier));
    const fichier = classeur({
      titre: "Avis sur les indicateurs de l'économie circulaire", feuille: "Avis",
      sous: `${qui ? `Rempli par : ${qui}. ` : ""}Exporté le ${d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}.`, note: bilan() + ".",
      colonnes: [{ titre: "Code", largeur: 10 }, { titre: "Pilier", largeur: 24 }, { titre: "Indicateur", largeur: 38, gras: true }, { titre: "Ce qu'on compte", largeur: 56 }, { titre: "Unité", largeur: 18 }, { titre: "Service concerné", largeur: 24 },
        { titre: Q_SUIVRE, largeur: 16, choix: SUIVRE.map(c => c[1]) }, { titre: Q_DONNEE, largeur: 19, choix: [...DONNEE.map(c => c[1]), AUTO] }, { titre: "Remarque", largeur: 44 }, { titre: "Rempli par", largeur: 22 }],
      couleurs: Object.fromEntries([...SUIVRE, ...DONNEE].filter(c => c[2]).map(c => [c[1], c[2]])),
      lignes: [...ordre.map(x => { const a = avis(x.id); return [x.id, I.piliers[x.pilier], x.nom, x.definition, x.unite, x.service, libelle(SUIVRE, a.suivre), x.mode === "auto" ? AUTO : libelle(DONNEE, a.donnee), a.remarque, qui]; }),
        ...proposees().map(p => ["Nouveau", I.piliers[p.pilier] || "À préciser", (p.nom || "").trim() || "Sans nom", "", "", "", "", "", (p.raison || "").trim(), qui])]
    });
    const nom = qui.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).replace(/-$/, "");
    const lien = el("a", { href: URL.createObjectURL(fichier), download: `avis-indicateurs-${nom ? nom + "-" : ""}${jour}.xlsx` });
    document.body.append(lien); lien.click(); lien.remove();
    setTimeout(() => URL.revokeObjectURL(lien.href), 10000);
  });

  tout();
})();
