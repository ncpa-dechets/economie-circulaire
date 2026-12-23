/* Petits graphiques SVG, sans bibliothèque. Les textes viennent des données : toujours textContent, jamais innerHTML. */
"use strict";
const nb = (v, d = 0) => v == null ? "–" : v.toLocaleString("fr-FR", { maximumFractionDigits: d, minimumFractionDigits: d });

function el(nom, attrs = {}, ...enfants) {
  const svg = ["svg", "g", "path", "rect", "line", "circle", "text"].includes(nom);
  const e = svg ? document.createElementNS("http://www.w3.org/2000/svg", nom) : document.createElement(nom);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (v != null && v !== false) e.setAttribute(k, v === true ? "" : v);
  }
  // Espace insécable avant la ponctuation double : « ? » ou « : » ne passe pas seul à la ligne
  e.append(...enfants.filter(x => x != null).map(x => typeof x === "string" ? x.replace(/ (?=[:?!;»%€])/g, "\u00a0") : x));
  return e;
}

const bulle = {
  montrer(x, y, titre, lignes) {
    const b = document.getElementById("bulle");
    b.replaceChildren(el("b", {}, titre), ...lignes.map(l => el("div", {}, l.couleur ? el("i", { style: `background:${l.couleur}` }) : null, el("strong", {}, l.valeur), l.nom || "")));
    b.hidden = false;
    const r = b.getBoundingClientRect();
    b.style.left = Math.max(6, Math.min(x + 14, innerWidth - r.width - 8)) + "px";
    b.style.top = (y - r.height - 12 < 4 ? y + 16 : y - r.height - 12) + "px";
  },
  cacher() { document.getElementById("bulle").hidden = true; }
};

/* Maximum et pas « ronds » pour l'axe */
function graduations(max, n = 4) {
  const brut = max / n, p = 10 ** Math.floor(Math.log10(brut)), pas = [1, 2, 2.5, 5, 10].map(m => m * p).find(m => m >= brut);
  const haut = Math.ceil(max / pas - 1e-9) * pas;
  return Array.from({ length: Math.round(haut / pas) + 1 }, (_, i) => i * pas);
}

function survol(noeud, titre, lignes) {
  const m = e => bulle.montrer(e.clientX, e.clientY, titre, lignes);
  noeud.addEventListener("pointermove", m);
  noeud.addEventListener("pointerleave", bulle.cacher);
  noeud.addEventListener("focus", () => { const r = noeud.getBoundingClientRect(); bulle.montrer(r.left + r.width / 2, r.top, titre, lignes); });
  noeud.addEventListener("blur", bulle.cacher);
  return noeud;
}

/* Courbes : series = [{nom, couleur, valeurs:[…|null]}] sur des années réelles */
function courbes(hote, { annees, series, unite = "", hauteur = 240, etiquettes = true, decimales = 0 }) {
  const L = hote.clientWidth || 480, m = { h: 16, d: etiquettes ? 48 : 40, b: 24, g: 46 }, l = L - m.g - m.d, H = hauteur - m.h - m.b;
  const ticks = graduations(Math.max(...series.flatMap(s => s.valeurs.filter(v => v != null))), hauteur < 180 ? 2 : 4), max = ticks.at(-1);
  const [a0, a1] = [annees[0], annees.at(-1)], x = a => m.g + (a - a0) / (a1 - a0) * l, y = v => m.h + H - v / max * H;
  const svg = el("svg", { class: "g", viewBox: `0 0 ${L} ${hauteur}`, height: hauteur, role: "img", "aria-label": series.map(s => `${s.nom} : ${nb(s.valeurs.find(v => v != null), decimales)} à ${nb(s.valeurs.at(-1), decimales)} ${unite}`).join(" ; ") + ` (${a0}-${a1})` });
  for (const t of ticks) svg.append(el("line", { x1: m.g, x2: L - m.d, y1: y(t), y2: y(t), stroke: t ? "#ECE9E2" : "#BDB8AB" }), el("text", { x: m.g - 7, y: y(t) + 4, "text-anchor": "end" }, nb(t, t % 1 ? 1 : 0)));
  const pas = Math.ceil(annees.length / Math.max(2, Math.floor(l / 52)));
  annees.forEach((a, i) => { if ((annees.length - 1 - i) % pas === 0) svg.append(el("text", { x: x(a), y: hauteur - 5, "text-anchor": "middle" }, String(a))); });
  const repere = el("line", { y1: m.h, y2: m.h + H, stroke: "#566163", visibility: "hidden" });
  svg.append(repere);
  for (const s of series) {
    let d = "", leve = true;
    s.valeurs.forEach((v, i) => { if (v == null) { leve = true; return; } d += `${leve ? "M" : "L"}${x(annees[i]).toFixed(1)},${y(v).toFixed(1)}`; leve = false; });
    svg.append(el("path", { d, fill: "none", stroke: s.couleur, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }));
    const f = s.valeurs.at(-1);
    svg.append(el("circle", { cx: x(a1), cy: y(f), r: 4.5, fill: s.couleur, stroke: "#fff", "stroke-width": 2 }));
    if (etiquettes) svg.append(el("text", { x: x(a1) + 8, y: y(f) + 4, class: "fort" }, nb(f, decimales)));
  }
  const zone = el("rect", { class: "zone", x: m.g - 10, y: 0, width: l + 20, height: hauteur });
  zone.addEventListener("pointermove", e => {
    const r = svg.getBoundingClientRect(), a = a0 + (e.clientX - r.left - m.g) / l * (a1 - a0);
    const i = annees.reduce((p, c, j) => Math.abs(c - a) < Math.abs(annees[p] - a) ? j : p, 0);
    repere.setAttribute("x1", x(annees[i])); repere.setAttribute("x2", x(annees[i])); repere.setAttribute("visibility", "visible");
    bulle.montrer(e.clientX, e.clientY, String(annees[i]), series.map(s => ({ couleur: s.couleur, valeur: s.valeurs[i] == null ? "non disponible" : `${nb(s.valeurs[i], decimales)} ${unite}`, nom: series.length > 1 ? s.nom : "" })));
  });
  zone.addEventListener("pointerleave", () => { repere.setAttribute("visibility", "hidden"); bulle.cacher(); });
  svg.append(zone);
  hote.replaceChildren(svg);
}

/* Barres horizontales : lignes = [{nom, valeur, fort, detail:[…]}] ; reperes = [{nom, valeur}] */
function barres(hote, { lignes, unite = "", couleur = "#1E78B4", reperes = [], decimales = 0 }) {
  const L = hote.clientWidth || 480, g = Math.min(190, L * .4), d = 54, pas = 32, haut = reperes.length * 19 + 4, H = haut + lignes.length * pas;
  const max = Math.max(...lignes.map(r => r.valeur), ...reperes.map(r => r.valeur)), x = v => v / max * (L - g - d);
  const svg = el("svg", { class: "g", viewBox: `0 0 ${L} ${H}`, height: H, role: "group" });
  lignes.forEach((r, i) => {
    const y = haut + i * pas, w = Math.max(2, x(r.valeur)), ray = Math.min(4, w), c = r.fort === false ? "#9DB9CB" : couleur;
    // L'étiquette passe à droite d'un repère qui la barrerait
    const gene = reperes.map(p => g + x(p.valeur)).find(p => p > g + w && p < g + w + 44), tx = gene ? gene + 7 : g + w + 7;
    const nom = el("text", { x: g - 10, y: y + 20, "text-anchor": "end", class: r.fort ? "fort" : null }, r.nom);
    const barre = el("g", { class: "barre", tabindex: 0, role: "img", "aria-label": `${r.nom} : ${nb(r.valeur, decimales)} ${unite}` },
      el("rect", { class: "zone", x: 1, y: y + 1, width: L - 2, height: pas - 2 }), nom,
      el("path", { class: "m", fill: c, d: `M${g},${y + 7}h${w - ray}a${ray},${ray} 0 0 1 ${ray},${ray}v${18 - 2 * ray}a${ray},${ray} 0 0 1 ${-ray},${ray}h${-(w - ray)}z` }),
      el("text", { x: tx, y: y + 20, class: "fort" }, nb(r.valeur, decimales)));
    svg.append(survol(barre, r.nom, r.detail || [{ valeur: `${nb(r.valeur, decimales)} ${unite}` }]));
  });
  reperes.forEach((r, i) => {
    const px = g + x(r.valeur), droite = px > L * .62;
    svg.append(el("line", { x1: px, x2: px, y1: i * 19 + 4, y2: H, stroke: "#566163", "stroke-width": 1.5, "stroke-dasharray": "6 4", "pointer-events": "none" }),
      el("text", { x: px + (droite ? -6 : 6), y: i * 19 + 14, "text-anchor": droite ? "end" : "start" }, `${r.nom} : ${nb(r.valeur, decimales)}`));
  });
  hote.replaceChildren(svg);
}

/* Colonnes empilées à 100 % : parts = [{cle, nom, couleur}] */
/* Une colonne par période, valeur écrite au-dessus. « court » remplace le nom quand la place manque */
function colonnes(hote, { lignes, unite = "", couleur = "#1E78B4", hauteur = 240, decimales = 0 }) {
  const L = hote.clientWidth || 480, haut = 24, bas = 26, H = hauteur - haut - bas, pas = L / lignes.length, lb = Math.min(48, pas - 6), max = Math.max(...lignes.map(r => r.valeur));
  const svg = el("svg", { class: "g", viewBox: `0 0 ${L} ${hauteur}`, height: hauteur, role: "group" }, el("line", { x1: 0, x2: L, y1: haut + H, y2: haut + H, stroke: "#BDB8AB" }));
  lignes.forEach((r, i) => {
    const h = Math.max(2, r.valeur / max * H), c = i * pas + pas / 2;
    svg.append(survol(el("g", { class: "barre", tabindex: 0, role: "img", "aria-label": `${r.titre || r.nom} : ${nb(r.valeur, decimales)} ${unite}` },
      el("rect", { class: "zone", x: i * pas + 1, y: 1, width: pas - 2, height: hauteur - 2 }),
      el("rect", { class: "m", x: c - lb / 2, y: haut + H - h, width: lb, height: h, rx: 2, fill: couleur }),
      el("text", { x: c, y: haut + H - h - 7, "text-anchor": "middle", class: "fort" }, nb(r.valeur, decimales)),
      el("text", { x: c, y: hauteur - 6, "text-anchor": "middle" }, pas < 44 && r.court ? r.court : r.nom)), r.titre || r.nom, r.detail || [{ valeur: `${nb(r.valeur, decimales)} ${unite}` }]));
  });
  hote.replaceChildren(svg);
}

function empile(hote, { donnees, parts, hauteur = 260 }) {
  const L = hote.clientWidth || 480, g = 42, b = 24, H = hauteur - b - 8, pas = (L - g) / donnees.length, lb = Math.min(48, pas - 8);
  const svg = el("svg", { class: "g", viewBox: `0 0 ${L} ${hauteur}`, height: hauteur, role: "group" });
  for (const t of [0, 25, 50, 75, 100]) svg.append(el("line", { x1: g, x2: L, y1: 8 + H - H * t / 100, y2: 8 + H - H * t / 100, stroke: "#ECE9E2" }), el("text", { x: g - 6, y: 12 + H - H * t / 100, "text-anchor": "end" }, `${t} %`));
  donnees.forEach((r, i) => {
    const total = parts.reduce((s, p) => s + r[p.cle], 0), x = g + i * pas + (pas - lb) / 2; let y = 8 + H;
    const col = el("g", { class: "barre", tabindex: 0, role: "img", "aria-label": `${r.annee} : ` + parts.map(p => `${p.nom} ${nb(r[p.cle] / total * 100)} %`).join(", ") }, el("rect", { class: "zone", x: g + i * pas + 1, y: 2, width: pas - 2, height: hauteur - 4 }));
    for (const p of parts) {
      const part = r[p.cle] / total, h = part * H; y -= h;
      if (h < 1) continue;
      col.append(el("rect", { class: "m", x, y: y + 2, width: lb, height: Math.max(1, h - 2), rx: 2, fill: p.couleur }));
      if (h > 20 && lb > 32) col.append(el("text", { x: x + lb / 2, y: y + h / 2 + 5, "text-anchor": "middle", class: "dans" }, nb(part * 100)));
    }
    col.append(el("text", { x: x + lb / 2, y: hauteur - 5, "text-anchor": "middle" }, String(r.annee)));
    svg.append(survol(col, String(r.annee), [...parts].reverse().map(p => ({ couleur: p.couleur, valeur: `${nb(r[p.cle] / total * 100)} %`, nom: `${p.nom} (${nb(r[p.cle])} t)` }))));
  });
  hote.replaceChildren(svg);
}

function tableau(entetes, lignes) {
  return el("table", {}, el("thead", {}, el("tr", {}, ...entetes.map(t => el("th", { scope: "col" }, t)))),
    el("tbody", {}, ...lignes.map(l => el("tr", {}, ...l.map(v => el("td", {}, v instanceof Node ? v : String(v ?? "–")))))));
}
