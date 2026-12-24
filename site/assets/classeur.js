/* Fabrique un classeur Excel dans le navigateur, sans bibliothèque ni envoi : un .xlsx est un zip de fichiers XML.
   classeur({ titre, sous, note, feuille, colonnes: [{ titre, largeur, choix }], lignes: [[texte…]], couleurs: { texte: "pour"|"entre"|"contre" } }) renvoie un Blob. */
"use strict";
const classeur = (() => {
  const octets = t => new TextEncoder().encode(t);
  // Les caractères de contrôle sont interdits en XML : un seul rendrait le fichier illisible
  const xml = t => String(t).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "").replace(/\r\n?/g, "\n").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const lettre = i => String.fromCharCode(65 + i); // 26 colonnes au plus
  const table = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n; });
  const crc = o => { let c = -1; for (const x of o) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };

  function zip(fichiers) {
    const d = new Date(), heure = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, jour = (d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate();
    const bloc = champs => { const v = new DataView(new ArrayBuffer(champs.reduce((s, c) => s + c[0], 0))); let p = 0; for (const [n, x] of champs) { n === 2 ? v.setUint16(p, x, true) : v.setUint32(p, x, true); p += n; } return new Uint8Array(v.buffer); };
    const corps = [], index = []; let position = 0, taille = 0;
    for (const [nom, texte] of Object.entries(fichiers)) {
      const n = octets(nom), o = octets(texte), commun = [[2, 20], [2, 0], [2, 0], [2, heure], [2, jour], [4, crc(o)], [4, o.length], [4, o.length], [2, n.length], [2, 0]];
      const tete = bloc([[4, 0x04034b50], ...commun]), entree = bloc([[4, 0x02014b50], [2, 20], ...commun, [2, 0], [2, 0], [2, 0], [4, 0], [4, position]]);
      corps.push(tete, n, o); index.push(entree, n);
      position += tete.length + n.length + o.length; taille += entree.length + n.length;
    }
    const nb = index.length / 2;
    return [...corps, ...index, bloc([[4, 0x06054b50], [2, 0], [2, 0], [2, nb], [2, nb], [4, taille], [4, position], [2, 0]])];
  }

  const TETE = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = "http://schemas.openxmlformats.org/", MAIN = `xmlns="${NS}spreadsheetml/2006/main"`, REL = NS + "officeDocument/2006/relationships";
  const TONS = { pour: ["FFDDE8CF", "FF3F4A2B"], entre: ["FFFBE7CC", "FF7A4A0C"], contre: ["FFF3DDDE", "FF8E141C"] };
  const police = (taille, couleur, gras) => `<font>${gras ? "<b/>" : ""}<sz val="${taille}"/><color rgb="${couleur}"/><name val="Calibri"/><family val="2"/></font>`;
  const uni = c => `<fill><patternFill patternType="solid"><fgColor rgb="${c}"/><bgColor indexed="64"/></patternFill></fill>`;
  // Styles : 0 normal, 1 titre, 2 sous-titre, 3 en-tête, 4 cellule, 5 cellule en gras, 6 réponse à choisir
  const STYLES = `${TETE}<styleSheet ${MAIN}><fonts count="5">${police(11, "FF1B211F")}${police(18, "FFB91E27", true)}${police(11, "FF566163")}${police(11, "FFFFFFFF", true)}${police(11, "FF1B211F", true)}</fonts>` +
    `<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${uni("FF1B211F")}${uni("FFFFFBE8")}</fills>` +
    '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFD8D3C7"/></bottom><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7">' +
    [[0, 0, 0, 0], [1, 0, 0, 0], [2, 0, 0, 0], [3, 2, 0, 1], [0, 0, 1, 1], [4, 0, 1, 1], [4, 3, 1, 1]].map(([f, r, b, w]) => `<xf numFmtId="0" fontId="${f}" fillId="${r}" borderId="${b}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"${w ? ' wrapText="1"' : ""}/></xf>`).join("") +
    `</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="3">${Object.values(TONS).map(([fond, encre]) => `<dxf><font><color rgb="${encre}"/></font><fill><patternFill patternType="solid"><fgColor rgb="${fond}"/><bgColor rgb="${fond}"/></patternFill></fill></dxf>`).join("")}</dxfs></styleSheet>`;

  return ({ titre, sous, note, feuille, colonnes, lignes, couleurs }) => {
    const premiere = 5, derniere = premiere + lignes.length - 1, fin = lettre(colonnes.length - 1);
    // Texte « inlineStr » : une saisie qui commence par « = » reste du texte, jamais une formule
    const c = (l, i, t, s) => t ? `<c r="${lettre(i)}${l}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xml(t)}</t></is></c>` : `<c r="${lettre(i)}${l}" s="${s}"/>`;
    const rang = (l, contenu, h) => `<row r="${l}"${h ? ` ht="${h}" customHeight="1"` : ""}>${contenu}</row>`;
    const aChoix = colonnes.map((x, i) => ({ ...x, zone: `${lettre(i)}${premiere}:${lettre(i)}${derniere}`, debut: `${lettre(i)}${premiere}` })).filter(x => x.choix);
    let priorite = 0;
    const regles = aChoix.map(x => `<conditionalFormatting sqref="${x.zone}">${x.choix.filter(v => couleurs[v]).map(v => `<cfRule type="cellIs" dxfId="${Object.keys(TONS).indexOf(couleurs[v])}" priority="${++priorite}" operator="equal"><formula>"${xml(v)}"</formula></cfRule>`).join("")}</conditionalFormatting>`).join("");
    const listes = aChoix.map(x => `<dataValidation type="list" allowBlank="1" showErrorMessage="0" sqref="${x.zone}"><formula1>"${xml(x.choix.join(","))}"</formula1></dataValidation>`).join("");
    const page = `${TETE}<worksheet ${MAIN}><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${fin}${derniere}"/><sheetViews><sheetView showGridLines="0" tabSelected="1" workbookViewId="0"><pane xSplit="3" ySplit="4" topLeftCell="D5" activePane="bottomRight" state="frozen"/><selection pane="topRight"/><selection pane="bottomLeft"/><selection pane="bottomRight" activeCell="D5" sqref="D5"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>` +
      `<cols>${colonnes.map((x, i) => `<col min="${i + 1}" max="${i + 1}" width="${x.largeur}" customWidth="1"/>`).join("")}</cols><sheetData>` +
      rang(1, c(1, 0, titre, 1), 28) + rang(2, c(2, 0, sous, 2), 18) + rang(3, c(3, 0, note, 2), 18) + rang(4, colonnes.map((x, i) => c(4, i, x.titre, 3)).join(""), 34) +
      lignes.map((l, k) => rang(premiere + k, l.map((t, i) => c(premiere + k, i, t, colonnes[i].choix ? 6 : colonnes[i].gras ? 5 : 4)).join(""))).join("") +
      `</sheetData><autoFilter ref="A4:${fin}${derniere}"/>${regles}<dataValidations count="${aChoix.length}">${listes}</dataValidations><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
    const nom = `'${feuille.replace(/'/g, "''")}'`;
    return new Blob(zip({
      "[Content_Types].xml": `${TETE}<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
      "_rels/.rels": `${TETE}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      "xl/workbook.xml": `${TETE}<workbook ${MAIN} xmlns:r="${REL}"><sheets><sheet name="${xml(feuille)}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">${xml(nom)}!$A$4:$${fin}$${derniere}</definedName><definedName name="_xlnm.Print_Titles" localSheetId="0">${xml(nom)}!$4:$4</definedName></definedNames></workbook>`,
      "xl/_rels/workbook.xml.rels": `${TETE}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
      "xl/styles.xml": STYLES, "xl/worksheets/sheet1.xml": page
    }), { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  };
})();
