/* Roue de l'économie circulaire, porte d'entrée du site. Redessinée d'après le schéma de l'ADEME : trois axes, sept piliers cliquables.
   Les angles sont en degrés, dans le sens horaire, 0 en haut. */
"use strict";
function roue(piliers, axes) {
  const R = 200, r = 120, milieu = (R + r) / 2, POINTE = 13, JEU = 3.5, DEPART = -24;
  const s = (nom, attrs, ...enfants) => { const e = document.createElementNS("http://www.w3.org/2000/svg", nom); for (const [k, v] of Object.entries(attrs)) if (v != null) k.startsWith("on") ? e.addEventListener(k.slice(2), v) : e.setAttribute(k, v); e.append(...enfants); return e; };
  const p = (a, d) => [Math.sin(a * Math.PI / 180) * d, -Math.cos(a * Math.PI / 180) * d].map(v => v.toFixed(1)).join(" ");
  const arc = (d, a, sens = 1) => `A${d} ${d} 0 0 ${sens ? 1 : 0} ${p(a, d)}`;
  // Une flèche : la pointe dépasse et entre dans l'encoche de la suivante
  const fleche = a => { const z = a + 120 - JEU; return `M${p(a, R)}${arc(R, z)}L${p(z, R + 13)}L${p(z + POINTE, milieu)}L${p(z, r - 13)}L${p(z, r)}${arc(r, a, 0)}L${p(a + POINTE, milieu)}Z`; };
  // Position des piliers sur le bord extérieur, et texte de chaque flèche : [mot fort, suite]
  const PLACES = { offre: [2, 32, 60, 86], demande: [128, 196], dechets: [282] };
  const TEXTES = { offre: ["OFFRE", "des acteurs économiques"], demande: ["DEMANDE ET COMPORTEMENT", "des consommateurs"], dechets: ["GESTION", "des déchets"] };

  const defs = s("defs", {}), svg = s("svg", { viewBox: "-236 -236 472 472", class: "roue", "aria-hidden": "true" }, defs), noeuds = new Map();
  Object.entries(axes).forEach(([cle, axe], i) => {
    const a = DEPART + 120 * i, bas = cle === "demande", siens = piliers.filter(x => x.axe === cle);
    // En bas du cercle, le texte tourne dans l'autre sens pour rester à l'endroit
    const lignes = (bas ? [148, 171] : [160, 138]).map((d, k) => {
      const id = `arc-${cle}-${k}`, de = a + POINTE, vers = a + 120 - JEU;
      defs.append(s("path", { id, d: bas ? `M${p(vers, d)}${arc(d, de, 0)}` : `M${p(de, d)}${arc(d, vers)}` }));
      return s("text", { class: k ? "suite-axe" : "nom-axe" }, s("textPath", { href: "#" + id, startOffset: "50%" }, TEXTES[cle][k]));
    });
    const aller = () => siens.length === 1 ? location.hash = siens[0].id : document.getElementById("axe-" + cle).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    svg.append(s("g", { class: "axe", onclick: aller }, s("path", { d: fleche(a), fill: axe.couleur }), ...lignes));
  });
  for (const [k, mot] of ["Prévention", "et gestion efficace", "des ressources"].entries()) svg.append(s("text", { class: k ? "coeur" : "coeur fort", y: -16 + 23 * k }, mot));
  // Les liens de la roue doublent les étiquettes : ils restent hors du parcours au clavier
  for (const cle of Object.keys(axes)) piliers.filter(x => x.axe === cle).forEach((x, i) => {
    const [cx, cy] = p(PLACES[cle][i], 204).split(" "), dessin = icone(x.icone);
    for (const [k, v] of Object.entries({ x: -13, y: -13, width: 26, height: 26 })) dessin.setAttribute(k, v);
    const n = s("a", { href: "#" + x.id, tabindex: -1, class: "noeud", transform: `translate(${cx} ${cy})`, style: `--c:${axes[cle].couleur}` }, s("title", {}, x.nom), s("circle", { r: 23 }), dessin);
    noeuds.set(x.id, n); svg.append(n);
  });

  // Étiquettes : survoler l'une éclaire l'autre
  const etiquette = x => {
    const a = el("a", { class: "etiquette", href: "#" + x.id }, el("span", { class: "rond" }, icone(x.icone)), el("span", {}, el("b", {}, x.nom), el("small", {}, x.cle)));
    const lier = (de, vers) => { for (const [e, on] of [["pointerenter", true], ["pointerleave", false], ["focus", true], ["blur", false]]) de.addEventListener(e, () => vers.classList.toggle("vif", on)); };
    lier(a, noeuds.get(x.id)); lier(noeuds.get(x.id), a);
    return a;
  };
  return el("div", { class: "entree" }, el("div", { class: "cercle" }, svg), ...Object.entries(axes).map(([cle, axe]) =>
    el("section", { class: "groupe-axe " + cle, style: `--c:${axe.couleur}` }, el("h2", {}, axe.nom), ...piliers.filter(x => x.axe === cle).map(etiquette))));
}
