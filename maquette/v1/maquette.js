/* Maquette : accueil et chapitre 2. Les chiffres viennent de donnees.js et complement.js. */
"use strict";
(() => {
  const D = window.DONNEES, S = D.dechets.serie, a = S[0], z = S.at(-1), [c0, c1] = window.COLLECTES;
  const R = "#B91E27", B = "#1E78B4", P = "#A9BAC4", evol = (x, y) => (y - x) / x * 100;
  const signe = (v, d = 0) => (v > 0 ? "+" : "−") + nb(Math.abs(v), d), cent = v => nb(Math.round(v / 100) * 100), pct = v => `${signe(v)} %`;
  const F = Object.fromEntries(D.economie.filieres.map(f => [f.id, f]));
  const pop = D.communes.reduce((s, c) => [s[0] + c.pop, s[1] + c.dgf], [0, 0]);
  const fam = f => D.lieux.filter(l => l.famille === f).length, eviter = fam("reparer") + fam("reemployer");
  const flux = Object.fromEntries(D.dechets.flux.map(f => [f.nom, f])), G = flux["Déblais et gravats"], V = flux["Déchets verts"], M = flux["Mobilier"];
  const plus = f => f[z.annee] - f[a.annee], dDech = z.decheterie_t - a.decheterie_t, dDom = c1.domicile - c0.domicile;
  const totalD = z.matiere + z.organique + z.energie + z.stockage + z.autre, part = k => z[k] / totalD * 100;
  const pro = D.dechets.sites.find(s => /professionnels/.test(s.nom)), autres = D.dechets.sites.filter(s => s !== pro), aP = D.dechets.annees_decheteries.filter(x => pro[x] > 0);
  const somme = x => autres.reduce((s, d) => s + d[x], 0), p0 = aP[0], dPro = pro[z.annee] - pro[p0], dTous = dPro + somme(z.annee) - somme(p0);

  /* Deux courbes légendées au bout, avec l'écart entre elles */
  function ouverture(h) {
    const L = h.clientWidth, H = 350, etroit = L < 480, g = 6, d = etroit ? 108 : 138, l = L - g - d, haut = 26, bas = 28, max = 22000;
    const x = an => g + (an - a.annee) / (z.annee - a.annee) * l, y = v => haut + (H - haut - bas) * (1 - v / max);
    const trace = k => S.map((s, i) => `${i ? "L" : "M"}${x(s.annee).toFixed(1)},${y(s[k]).toFixed(1)}`).join("");
    const svg = el("svg", { class: "g", viewBox: `0 0 ${L} ${H}`, height: H, role: "img", "aria-label": `De ${a.annee} à ${z.annee}, la déchèterie passe de ${nb(a.decheterie_t)} à ${nb(z.decheterie_t)} tonnes et les ordures résiduelles de ${nb(a.omr_t)} à ${nb(z.omr_t)} tonnes.` });
    svg.append(el("path", { d: trace("decheterie_t") + "L" + [...S].reverse().map(s => `${x(s.annee).toFixed(1)},${y(s.omr_t).toFixed(1)}`).join("L") + "Z", fill: R, opacity: .1 }),
      el("line", { x1: g, x2: g + l, y1: y(0), y2: y(0), stroke: "#9AA08C" }));
    for (const an of [a.annee, 2021, z.annee]) svg.append(el("text", { x: x(an), y: H - 6, "text-anchor": an === a.annee ? "start" : "middle" }, String(an)));
    for (const [k, c, nom, dy] of [["decheterie_t", R, "en déchèterie", -12], ["omr_t", B, "à la poubelle", 24]]) {
      svg.append(el("path", { d: trace(k), fill: "none", stroke: c, "stroke-width": 3, "stroke-linejoin": "round", "stroke-linecap": "round" }), el("circle", { cx: x(z.annee), cy: y(z[k]), r: 5.5, fill: c }),
        el("text", { x: g, y: y(a[k]) + dy }, `${nb(a[k])} t`), el("text", { x: x(z.annee) + 13, y: y(z[k]) + 2, class: "gros" }, pct(evol(a[k], z[k]))),
        el("text", { x: x(z.annee) + 13, y: y(z[k]) + 21 }, nom), el("text", { x: x(z.annee) + 13, y: y(z[k]) + 39 }, `${nb(z[k])} t`));
    }
    const zone = el("rect", { class: "zone", x: 0, y: 0, width: g + l + 8, height: H });
    zone.addEventListener("pointermove", e => {
      const s = S[Math.max(0, Math.min(S.length - 1, Math.round((e.clientX - svg.getBoundingClientRect().left - g) / l * (S.length - 1))))];
      bulle.montrer(e.clientX, e.clientY, String(s.annee), [{ couleur: R, valeur: `${nb(s.decheterie_t)} t`, nom: "en déchèterie" }, { couleur: B, valeur: `${nb(s.omr_t)} t`, nom: "à la poubelle" }]);
    });
    zone.addEventListener("pointerleave", bulle.cacher); svg.append(zone); h.replaceChildren(svg);
  }

  /* Barres de part et d'autre de zéro */
  function ecarts(h, lignes) {
    const L = h.clientWidth, etroit = L < 640, g = etroit ? 0 : 330, pas = etroit ? 66 : 54, min = Math.min(0, ...lignes.map(r => r.v)), max = Math.max(...lignes.map(r => r.v));
    const m = 68, k = (L - g - 2 * m) / (max - min), x0 = g + m - min * k, H = lignes.length * pas + 4;
    const svg = el("svg", { class: "g", viewBox: `0 0 ${L} ${H}`, height: H, role: "group" });
    lignes.forEach((r, i) => {
      const y = i * pas + (etroit ? 26 : 12), w = Math.max(2, Math.abs(r.v) * k), x = r.v < 0 ? x0 - w : x0;
      if (r.total) svg.append(el("line", { x1: 0, x2: L, y1: i * pas + 2, y2: i * pas + 2, stroke: "#9AA08C" }));
      svg.append(survol(el("g", { class: "barre", tabindex: 0, role: "img", "aria-label": `${r.nom} : ${signe(r.v)} tonnes` }, el("rect", { class: "zone", x: 1, y: i * pas + 3, width: L - 2, height: pas - 4 }),
        el("text", { x: 0, y: etroit ? y - 7 : y + 18, class: r.fort || r.total ? "fort" : null }, r.nom), el("rect", { class: "m", x, y, width: w, height: 24, rx: 3, fill: r.total ? "#566163" : r.fort ? R : "#7C98A8" }),
        el("text", { x: r.v < 0 ? x - 8 : x + w + 8, y: y + 18, "text-anchor": r.v < 0 ? "end" : "start", class: "fort" }, signe(r.v))), r.nom, [{ valeur: `${nb(r.de)} t`, nom: `en ${a.annee}` }, { valeur: `${nb(r.a)} t`, nom: `en ${z.annee}` }]));
    });
    lignes.forEach((_, i) => svg.append(el("line", { x1: x0, x2: x0, y1: i * pas + (etroit ? 23 : 4), y2: etroit ? i * pas + 53 : (i + 1) * pas + 4, stroke: "#566163", "pointer-events": "none" }))); h.replaceChildren(svg);
  }

  const mini = {
    lignes: (l, max = Math.max(...l.map(r => r[1]))) => el("div", { class: "mini", "aria-hidden": "true" }, ...l.map(([n, v, c, t]) => el("div", { class: "l" }, el("span", {}, n), el("b", {}, t || nb(v)), el("i", { style: `width:${v / max * 100}%;background:${c}` })))),
    bande: () => el("div", { class: "mini", "aria-hidden": "true" }, el("div", { class: "bande" }, ...[["matiere", B], ["organique", "#5C8A2E"], ["energie", "#7A5195"], ["stockage", R]].map(([k, c]) => el("i", { style: `flex:${z[k]};background:${c}` }))), "Recyclage, compostage, incinération, stockage"),
    points: () => el("div", { class: "mini", "aria-hidden": "true" }, el("div", { class: "pts" }, ...D.lieux.map((_, i) => el("i", { style: `background:${i < eviter ? R : P}` }))), "Un point par lieu ; en rouge, réparer ou réemployer")
  };
  const chapitres = [
    ["Qui produit nos déchets ?", `Le territoire compte ${nb(pop[0])} habitants à l'année, et ${nb(pop[1])} en population DGF, qui intègre notamment les résidences secondaires.`, () => mini.lignes([["Population INSEE", pop[0], "#7C98A8"], ["Population DGF", pop[1], "#566163"]]), "Qui produit ?"],
    ["Qu'est-ce qui augmente ?", `Les apports en déchèterie : ${pct(evol(a.decheterie_t, z.decheterie_t))} depuis ${a.annee}. Les gravats expliquent ${nb(plus(G) / dDech * 100)} % de cette hausse.`, () => mini.lignes([["Gravats " + a.annee, G[a.annee], P, `${nb(G[a.annee])} t`], ["Gravats " + z.annee, G[z.annee], R, `${nb(G[z.annee])} t`]]), "Qu'est-ce qui augmente ?"],
    ["Que deviennent ces déchets ?", `${nb(part("matiere") + part("organique"))} % sont recyclés ou compostés et ${nb(part("stockage"))} % sont stockés. Le reste est surtout incinéré avec récupération d'énergie.`, mini.bande, "Que deviennent-ils ?"],
    ["Peut-on éviter de jeter ?", `${eviter} lieux recensés permettent de réparer, de donner ou d'acheter d'occasion, contre ${fam("trier")} pour trier.`, mini.points, "Peut-on éviter ?"],
    ["Avec qui agir ?", `Les gravats renvoient au bâtiment, les biodéchets à la restauration : deux filières bien présentes sur le territoire.`, () => mini.lignes([["Établissements du bâtiment", F.btp.etablissements, "#566163"], ["Établissements de restauration", F.restauration.etablissements, "#7C98A8"]]), "Avec qui agir ?"]
  ];

  const pages = {
    accueil(m) {
      const fig = el("div");
      m.append(el("section", { class: "ouverture" }, el("div", { class: "large" },
        el("div", {}, el("h1", {}, el("span", {}, "La poubelle s'allège, "), el("span", {}, "la déchèterie se remplit")),
          el("p", {}, `Entre ${a.annee} et ${z.annee}, les ordures résiduelles ont reculé de ${cent(a.omr_t - z.omr_t)} tonnes. Dans le même temps, les apports en déchèterie ont augmenté de ${cent(dDech)} tonnes.`),
          el("a", { class: "bouton", href: "#chapitre-2" }, "Comprendre cette hausse")),
        el("figure", {}, fig, el("figcaption", {}, `Tonnes par an, ${a.annee}-${z.annee}. Source : ADEME, SINOE.`)))),
        el("section", { class: "large questions" }, el("h2", {}, "Cinq questions pour agir"), el("ol", {}, ...chapitres.map(([q, r, g], i) => el("li", {}, el(i === 1 ? "a" : "div", { class: "q", href: i === 1 ? "#chapitre-2" : null },
          el("span", { class: "n" }, String(i + 1)), el("div", {}, el("h3", {}, q), el("p", {}, r), i === 1 ? null : el("span", { class: "bientot" }, "Chapitre à développer")), g()))))),
        el("section", { class: "large libre" }, el("h3", {}, "Explorer les données"), el("p", {}, "La carte des lieux, les comparaisons avec les territoires voisins, les coûts, le détail par filière et les fichiers à télécharger restent accessibles dans un ", el("a", { href: "../../site/index.html#carte" }, "espace séparé"), ".")));
      ouverture(fig); return () => ouverture(fig);
    },

    "chapitre-2"(m) {
      const g1 = el("div"), g2 = el("div"), g3 = el("div");
      const fluxL = D.dechets.flux.filter(f => plus(f) >= 100).sort((x, y) => plus(y) - plus(x));
      const dessiner = () => {
        ecarts(g1, [["Déchèteries", "decheterie", true], ["Emballages, papiers et verre", "tri"], ["Végétaux, biodéchets et encombrants collectés", "domicile"], ["Ordures ménagères résiduelles", "omr"], ["Ensemble", "total", false, true]].map(([nom, k, fort, total]) => ({ nom: innerWidth < 640 && k === "domicile" ? "Végétaux et encombrants collectés" : nom, v: c1[k] - c0[k], de: c0[k], a: c1[k], fort, total })));
        barres(g2, { unite: "t", couleur: R, lignes: fluxL.map(f => ({ nom: f.nom === "DEEE" ? "Appareils électriques" : f.nom, valeur: plus(f), fort: f === G, detail: [{ valeur: `${nb(f[a.annee])} t`, nom: `en ${a.annee}` }, { valeur: `${nb(f[z.annee])} t`, nom: `en ${z.annee}` }] })) });
        courbes(g3, { annees: aP, unite: "t", hauteur: 260, series: [{ nom: "Les trois autres déchèteries", couleur: B, valeurs: aP.map(somme) }, { nom: "Déchèterie professionnelle", couleur: R, valeurs: aP.map(x => pro[x]) }] });
      };
      const vide = t => el("div", { class: "vide" }, t);
      m.append(el("section", { class: "large question" }, el("p", { class: "rang" }, "Question 2"), el("h1", {}, "Qu'est-ce qui augmente ?"),
          el("p", { class: "reponse" }, `Les apports en déchèterie, et d'abord les gravats. Ils ont presque doublé depuis ${a.annee}.`)),
        el("section", { class: "preuve" }, el("div", { class: "large" }, el("h2", {}, "La hausse vient surtout des déchèteries"), el("p", { class: "unite" }, `Évolution des tonnages entre ${a.annee} et ${z.annee}, en tonnes par an`), g1)),
        el("section", { class: "large pourquoi" }, el("div", { class: "txt" }, el("h2", {}, `Les gravats comptent pour ${nb(plus(G) / dDech * 100)} % de la hausse en déchèterie`),
          el("p", {}, `Les déchèteries reçoivent ${cent(plus(G))} tonnes de gravats de plus qu'en ${a.annee}. Les déchets verts viennent ensuite, avec ${cent(plus(V))} tonnes.`),
          el("p", {}, `Le mobilier part de plus bas, mais son tonnage a été multiplié par ${nb(M[z.annee] / M[a.annee], 1)}.`)), el("div", {}, el("p", { class: "unite" }, `Tonnes supplémentaires en déchèterie, ${a.annee}-${z.annee}`), g2)),
        el("section", { class: "large pourquoi" }, el("div", { class: "txt" }, el("h2", {}, "Les apports des professionnels ont plus que doublé"),
          el("p", {}, `La déchèterie professionnelle de Périers-en-Auge passe de ${cent(pro[p0])} à ${cent(pro[z.annee])} tonnes. Cette progression représente ${nb(dPro / dTous * 100)} % de la hausse en déchèterie depuis ${p0}, première année où le site est compté à part.`)),
          el("div", {}, el("p", { class: "unite" }, "Tonnes reçues par an"), el("div", { class: "leg" }, el("span", {}, el("i", { class: "trait", style: `background:${B}` }), "Les trois autres déchèteries"), el("span", {}, el("i", { class: "trait", style: `background:${R}` }), "Déchèterie professionnelle")), g3)),
        el("div", { class: "large" }, el("aside", { class: "attention" }, el("h2", {}, "Une partie de la hausse est peut-être un report"),
          el("p", {}, `La collecte des végétaux, biodéchets et encombrants a perdu ${cent(-dDom)} tonnes sur la période. Une part a pu être apportée en déchèterie. Même si c'était le cas de tout ce tonnage, la hausse resterait de ${cent(dDech + dDom)} tonnes.`))),
        el("section", { class: "large suite" }, el("h2", {}, "Ce que cela implique"), tableau(["Enjeu", "Piste à discuter", "Ce que fait NCPA"], [
          ["Les chantiers", `Travailler avec les ${nb(F.btp.etablissements)} établissements du bâtiment sur le tri à la source et le réemploi des matériaux.`, vide("À compléter : actions engagées, partenaires, objectif.")],
          ["Les déchets verts", "Vérifier d'abord l'effet du report, puis développer le broyage et le paillage sur place.", vide("À compléter : évolution de la collecte, offre de broyage.")],
          ["Le mobilier", "Repérer ce qui pourrait repartir en ressourcerie avant d'être jeté.", vide("À compléter : convention, tonnage détourné.")]])),
        el("section", { class: "large methode" }, el("details", {}, el("summary", {}, "Sources et précautions"), el("ul", {},
          el("li", {}, `Tonnages : ADEME, SINOE, ${a.annee}-${z.annee}. Les données de ${z.annee} peuvent encore être révisées.`), el("li", {}, `Le maximum en déchèterie a été atteint en ${[...S].sort((x, y) => y.decheterie_t - x.decheterie_t)[0].annee}, avec ${nb(Math.max(...S.map(s => s.decheterie_t)))} tonnes.`),
          el("li", {}, "La hausse du mobilier peut aussi venir d'un meilleur tri, ces objets étant auparavant déposés avec les encombrants."), el("li", {}, "Le détail par déchet et par déchèterie n'est publié que pour les années d'enquête.")))),
        el("nav", { class: "large voisins", "aria-label": "Chapitres voisins" }, el("a", { href: "#accueil" }, "Retour à l'accueil"), el("div", {}, "Question suivante", el("b", {}, "Que deviennent ces déchets ?"), el("span", { class: "bientot" }, "Chapitre à développer"))));
      dessiner(); return dessiner;
    }
  };

  let redessiner;
  function afficher() {
    if (location.hash === "#contenu") return;
    const p = pages[location.hash.slice(1)] ? location.hash.slice(1) : "accueil", m = document.getElementById("contenu"), fil = document.getElementById("fil");
    fil.hidden = p === "accueil";
    fil.replaceChildren(el("ol", {}, ...chapitres.map((c, i) => el("li", { class: i === 1 ? "ici" : null, "aria-current": i === 1 ? "step" : null }, `${i + 1}. ${c[3]}`))));
    m.replaceChildren(); bulle.cacher(); redessiner = pages[p](m); scrollTo(0, 0);
  }
  document.getElementById("pied").textContent = `Données ouvertes collectées le ${new Date(D.collecte_le + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}.`;
  addEventListener("hashchange", afficher);
  let w = innerWidth, t; addEventListener("resize", () => { if (innerWidth === w) return; w = innerWidth; clearTimeout(t); t = setTimeout(() => redessiner(), 150); });
  afficher();
})();
