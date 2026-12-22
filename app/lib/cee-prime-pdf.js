/** PDF de simulation de prime CEE — vectoriel, charte MKL. */
import { jsPDF } from "jspdf";
import { companyDisplayName, DEFAULT_COMPANY } from "./company.js";
import { formatClientNumber } from "./client-number.js";
import { quoteBillingAddress } from "./devis.js";
import { loadPrintLogo, loadRgeLogo } from "./devis-pdf.js";
import { pdfFilename, reservePdfTab, triggerBlobDownload } from "./html-to-pdf.js";
import { CEE_BAREME, CEE_HOUSEHOLD_CATEGORIES } from "./cee-primes.js";

const BLUE = [64, 95, 174];
const DEEP = [21, 35, 71];
const GOLD = [255, 219, 98];
const INK = [31, 45, 79];
const MUTED = [125, 135, 153];
const SOFT = [238, 242, 250];
const ROW = [255, 245, 209];
const LINE = [228, 231, 238];
const PAGE_W = 210;
const MX = 17;
const MY = 16;
const FOOTER_Y = 286;
const CONTENT_BOTTOM = 274;
const ORIGIN_TOP = FOOTER_Y - 14;
const LOGO_W = 58;
const LOGO_H = 58 * (551 / 1446);
const RGE_H = LOGO_H;
const RGE_W = RGE_H * (719 / 968);
const INNER_W = PAGE_W - MX * 2;
const PILL_W = (INNER_W - 12) / 2;
const PILL_RIGHT_X = MX + PILL_W + 12;

/** jsPDF n’écrit que du Latin-1 : les symboles de comparaison sont dits en toutes lettres. */
const PERFORMANCE_SENTENCES = {
  "ETAS ≥ 140 %": "ETAS de 140 % et plus",
  "111 % ≤ ETAS < 140 %": "ETAS de 111 % à moins de 140 %",
  "SCOP ≥ 4,3": "SCOP de 4,3 et plus",
  "3,9 ≤ SCOP < 4,3": "SCOP de 3,9 à moins de 4,3",
  "SCOP ≥ 3,9": "SCOP de 3,9 et plus",
};

const HOUSING_SENTENCES = {
  maison: "Maison individuelle",
  appartement: "Appartement avec chauffage individuel",
};

const LOT_SENTENCES = {
  "BAR-TH-171": "Pompe à chaleur air/eau",
  "BAR-TH-129": "Pompe à chaleur air/air",
};

const LEGAL = "La simulation de la prime CEE et de son montant est effectuée en fonction des informations saisies "
  + "et tient compte de l’offre CEE d’EDF à la date de sa réalisation. Le montant de la prime CEE est fourni à titre "
  + "purement informatif et indicatif. L’octroi de la prime CEE est soumis au respect des critères d’éligibilité des "
  + "travaux et des conditions du contrat Partenaire Économies d’Énergie d’EDF. Les dossiers de demande de prime CEE "
  + "d’EDF sont traités conformément à la réglementation en vigueur sur les Certificats d’Économies d’Énergie. Le "
  + "montant définitif de la prime est par conséquent calculé à validation du dossier.";

const AIR_EAU_CONDITIONS = [
  {
    title: "Pompe à chaleur air/eau — BAR-TH-171",
    items: [
      "Bâtiments résidentiels existants.",
      "Application aux opérations engagées jusqu’au 31 décembre 2030.",
    ],
  },
  {
    title: "Conditions de bonification (dispositif Coup de pouce)",
    items: [
      "Le logement est la résidence principale.",
      "La PAC remplace une chaudière individuelle au charbon, au fioul ou au gaz.",
      "Le modèle de PAC est agréé (décret 2026-413) à la date d’engagement.",
      "Aucun dossier MaPrimeRénov’ n’a été déposé avant le 01/01/2027 pour ces travaux. Un dossier refusé ne compte pas.",
    ],
  },
  {
    title: "Critères d’éligibilité",
    items: [
      "La PAC est installée et mise en service pour s’assurer de son bon fonctionnement. Si l’installation a lieu durant "
        + "la période de chauffe, la PAC est conservée en fonctionnement durant le reste de la période de chauffe.",
      "Ne donnent pas lieu à la délivrance de certificats d’économies d’énergie au titre de la présente fiche les PAC "
        + "associées à un autre système de chauffage et les PAC utilisées uniquement pour le chauffage de l’eau chaude sanitaire.",
      "La présente opération n’est pas cumulable avec les opérations relevant des fiches BAR-TH-101 « Chauffe-eau solaire "
        + "individuel », BAR-TH-143 « Système solaire combiné », BAR-TH-148 « Chauffe-eau thermodynamique à accumulation » "
        + "et BAR-TH-168 « Dispositif solaire thermique ».",
      "La mise en place est réalisée par un professionnel titulaire d’un signe de qualité répondant aux exigences de "
        + "l’article 2 du décret n° 2014-812 du 16 juillet 2014.",
      "L’efficacité énergétique saisonnière pour le chauffage des locaux (Etas) de la PAC, selon le règlement (UE) "
        + "n° 813/2013 du 2 août 2013, est supérieure ou égale à 126 % pour une application basse température et à 111 % "
        + "pour une application moyenne ou haute température. L’Etas prise en compte est celle de la pompe à chaleur seule, "
        + "hors dispositif de régulation.",
      "Pour les PAC assurant uniquement le chauffage : avec un plancher, un plafond ou un mur chauffant et avec des "
        + "ventilo-convecteurs à eau, la PAC est d’application basse température et l’Etas à 35 °C est à considérer ; pour "
        + "tous les autres émetteurs, y compris les solutions mixtes et les radiateurs dits « basse température » à régime "
        + "d’eau 45 °C, la PAC est d’application moyenne ou haute température et l’Etas à 55 °C est à considérer.",
      "Pour les PAC assurant le chauffage et la production d’eau chaude sanitaire, la PAC est d’application moyenne ou "
        + "haute température et l’Etas à 55 °C est à considérer. Tout système déporté permettant la production de l’eau "
        + "chaude sanitaire est de même marque que la PAC.",
      "La PAC est équipée d’un régulateur relevant de l’une des classes IV, V, VI, VII ou VIII définies au paragraphe 6.1 "
        + "de la communication de la Commission 2014/C 207/02.",
      "Le professionnel rédige une note de dimensionnement du générateur par rapport aux déperditions calculées à "
        + "T = Tbase. La PAC installée est conforme aux préconisations de cette note, remise au bénéficiaire à "
        + "l’engagement de l’opération et actualisée le cas échéant à l’achèvement des travaux.",
    ],
  },
  {
    title: "Mentions portées sur la preuve de réalisation",
    items: [
      "La mise en place d’une pompe à chaleur de type air/eau avec ses marque et référence.",
      "Le type d’application choisi : basse température, ou moyenne ou haute température.",
      "L’usage de la pompe à chaleur : chauffage, ou chauffage et eau chaude sanitaire.",
      "L’efficacité énergétique saisonnière (Etas) déterminée selon l’application de la PAC installée.",
      "L’installation d’un régulateur ainsi que la classe de celui-ci.",
      "Dans le cas d’un système déporté produisant l’eau chaude sanitaire, sa mise en place avec ses marque et référence.",
    ],
  },
  {
    title: "Documents justificatifs spécifiques",
    items: [
      "La note de dimensionnement.",
      "La décision de qualification ou de certification du professionnel.",
      "La fiche d’information sur le produit de la PAC, mentionnée à l’article 3 du règlement (UE) 2017/1369.",
    ],
  },
];

const AIR_AIR_CONDITIONS = [
  {
    title: "Pompe à chaleur air/air — BAR-TH-129",
    items: [
      "Bâtiments résidentiels existants.",
      "La fiche BAR-TH-129 n’est pas bonifiée par le Coup de pouce Chauffage.",
    ],
  },
  {
    title: "Critères retenus par cette simulation",
    items: [
      "Un SCOP supérieur ou égal à 3,9.",
      "La zone climatique du département, la surface chauffée et la catégorie de ressources du ménage.",
      "La mise en place par un professionnel titulaire d’un signe de qualité.",
    ],
  },
  {
    title: "Pour les conditions complètes",
    items: [
      "Les conditions d’éligibilité complètes de la fiche BAR-TH-129 ne sont pas reprises dans ce document. "
        + "Se reporter à la fiche d’opération standardisée en vigueur avant tout engagement.",
    ],
  },
];

function pdfLatin(value) {
  return String(value ?? "")
    .replace(/[\u00a0\u202f\u2007\u2009]/g, " ")
    .replace(/[\u2012\u2013\u2014\u2015]/g, "-")
    .replace(/\u2265/g, ">=")
    .replace(/\u2264/g, "<=");
}

function setFill(pdf, rgb) {
  pdf.setFillColor(...rgb);
}

function setStroke(pdf, rgb) {
  pdf.setDrawColor(...rgb);
}

function setInk(pdf, rgb = INK) {
  pdf.setTextColor(...rgb);
}

function wrap(pdf, text, width) {
  return pdf.splitTextToSize(pdfLatin(text || ""), width);
}

function imageFormat(data) {
  const value = String(data || "");
  if (value.startsWith("data:image/jpeg") || value.startsWith("data:image/jpg")) return "JPEG";
  return "PNG";
}

function drawLogo(pdf, logoData, x, y, w, h) {
  if (!logoData || !String(logoData).startsWith("data:")) return;
  try {
    pdf.addImage(logoData, imageFormat(logoData), x, y, w, h);
  } catch {
    /* logo optionnel */
  }
}

export function ceeEuro(value) {
  return pdfLatin(
    new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: 2 }).format(value || 0)
  );
}

function performanceSentence(result) {
  return PERFORMANCE_SENTENCES[result?.performanceLabel] || pdfLatin(result?.performanceLabel || "—");
}

function categorySentence(result) {
  const found = CEE_HOUSEHOLD_CATEGORIES.find(item => item.id === result?.category);
  return found ? `Ménage ${found.label.toLowerCase()}` : "—";
}

function lotLabel(result) {
  return LOT_SENTENCES[result?.fiche] || result?.label || "Pompe à chaleur";
}

/** La simulation se fait avec ou sans client : sans fiche nommée, le bloc disparaît. */
export function ceePrimeRecipient(client) {
  if (!client) return null;
  const name = String(client.company || "").trim()
    || [client.firstName, client.lastName].map(part => String(part || "").trim()).filter(Boolean).join(" ")
    || String(client.name || "").trim();
  if (!name) return null;
  return {
    name,
    address: quoteBillingAddress(client),
    contact: [client.mobile || client.phone, client.email].map(part => String(part || "").trim()).filter(Boolean).join(" · "),
    number: formatClientNumber(client.clientNumber),
  };
}

function drawHeader(ctx, { continued = false } = {}) {
  const { pdf, logoData, rgeLogoData } = ctx;
  drawLogo(pdf, logoData, MX, MY, LOGO_W, LOGO_H);
  drawLogo(pdf, rgeLogoData, MX + LOGO_W + 4, MY, RGE_W, RGE_H);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  setInk(pdf, MUTED);
  pdf.text(pdfLatin(CEE_BAREME.label), PAGE_W - MX, MY + LOGO_H - 1, { align: "right" });
  if (continued) {
    pdf.setFont("helvetica", "italic");
    pdf.setFontSize(9);
    pdf.text("Simulation de prime CEE — suite", PAGE_W - MX, MY + 3, { align: "right" });
  }
  const lineY = MY + LOGO_H + 4;
  setStroke(pdf, GOLD);
  pdf.setLineWidth(1.1);
  pdf.line(MX, lineY, PAGE_W - MX, lineY);
  ctx.y = lineY + 9;
}

function drawFooter(ctx, page, total) {
  const { pdf, companyName } = ctx;
  setStroke(pdf, LINE);
  pdf.setLineWidth(0.3);
  pdf.line(MX, FOOTER_Y - 4, PAGE_W - MX, FOOTER_Y - 4);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  setInk(pdf, MUTED);
  pdf.text(pdfLatin(companyName), MX, FOOTER_Y);
  pdf.text("Simulation de prime CEE", PAGE_W / 2, FOOTER_Y, { align: "center" });
  pdf.text(`Page ${page}/${total}`, PAGE_W - MX, FOOTER_Y, { align: "right" });
}

function newPage(ctx) {
  ctx.pdf.addPage();
  ctx.page += 1;
  drawHeader(ctx, { continued: true });
}

function ensureSpace(ctx, height, bottom = CONTENT_BOTTOM) {
  if (ctx.y + height <= bottom) return;
  newPage(ctx);
}

function drawPill(pdf, x, y, w, label) {
  setFill(pdf, BLUE);
  pdf.roundedRect(x, y, w, 8, 4, 4, "F");
  pdf.setFont("helvetica", "bolditalic");
  pdf.setFontSize(10);
  setInk(pdf, [255, 255, 255]);
  pdf.text(pdfLatin(label), x + w / 2, y + 5.4, { align: "center" });
}

function drawValueBox(pdf, x, y, w, label) {
  setFill(pdf, SOFT);
  pdf.roundedRect(x, y, w, 10, 4, 4, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(10);
  setInk(pdf, DEEP);
  pdf.text(pdfLatin(label), x + w / 2, y + 6.5, { align: "center" });
}

function drawRecipient(ctx, recipient) {
  if (!recipient) return;
  const { pdf } = ctx;
  const lines = [recipient.address, recipient.contact].filter(Boolean);
  const height = 9 + lines.length * 4;
  setFill(pdf, SOFT);
  pdf.roundedRect(MX, ctx.y, INNER_W, height, 3, 3, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(10);
  setInk(pdf, DEEP);
  pdf.text(pdfLatin(recipient.name), MX + 6, ctx.y + 6.5);
  if (recipient.number) {
    pdf.setFontSize(7.5);
    setInk(pdf, BLUE);
    pdf.text(pdfLatin(recipient.number), PAGE_W - MX - 6, ctx.y + 6.5, { align: "right" });
  }
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8.5);
  setInk(pdf, MUTED);
  lines.forEach((line, index) => {
    pdf.text(pdfLatin(line), MX + 6, ctx.y + 10.8 + index * 4);
  });
  ctx.y += height + 5;
}

function drawLotTable(ctx, result) {
  const { pdf } = ctx;
  drawPill(pdf, MX, ctx.y, PILL_W, "Lot(s) de travaux");
  drawPill(pdf, PILL_RIGHT_X, ctx.y, PILL_W, "Prime CEE EDF");
  ctx.y += 11;
  drawValueBox(pdf, MX, ctx.y, PILL_W, lotLabel(result));
  drawValueBox(pdf, PILL_RIGHT_X, ctx.y, PILL_W, ceeEuro(result.amount));
  const arrowX = MX + PILL_W + 3.5;
  const arrowY = ctx.y + 5;
  setFill(pdf, BLUE);
  pdf.triangle(arrowX, arrowY - 2.6, arrowX, arrowY + 2.6, arrowX + 4, arrowY, "F");
  ctx.y += 16;
}

function drawInstallation(ctx, result, { department }) {
  const { pdf } = ctx;
  const rows = [
    ["Lot de travaux", lotLabel(result)],
    ["Fiche standardisée", result.fiche],
    ["Logement", HOUSING_SENTENCES[result.housing] || "—"],
    ["Zone climatique", department ? `${result.zone} (département ${department})` : result.zone],
    ["Surface chauffée", result.surfaceBand],
    ["Performance", performanceSentence(result)],
    ["Ressources du ménage", categorySentence(result)],
    ["Bonification", result.coupDePouce ? "Coup de pouce Chauffage" : "Sans Coup de pouce"],
  ];
  const w = 98;
  const height = 10 + rows.length * 5.8 + 3;
  setFill(pdf, SOFT);
  pdf.roundedRect(MX, ctx.y, w, height, 3, 3, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  setInk(pdf, BLUE);
  pdf.text("VOTRE INSTALLATION", MX + 6, ctx.y + 7);
  let y = ctx.y + 14;
  rows.forEach(([label, value]) => {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8.5);
    setInk(pdf, MUTED);
    pdf.text(pdfLatin(label), MX + 6, y);
    pdf.setFont("helvetica", "bold");
    setInk(pdf, DEEP);
    pdf.text(pdfLatin(value), MX + w - 6, y, { align: "right" });
    y += 5.8;
  });

  const totalX = MX + w + 8;
  const totalW = PAGE_W - MX - totalX;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(12);
  setInk(pdf, DEEP);
  pdf.text("Total de votre prime", totalX + totalW / 2, ctx.y + 24, { align: "center" });
  pdf.text("CEE EDF* :", totalX + totalW / 2, ctx.y + 30, { align: "center" });
  pdf.setFont("helvetica", "bolditalic");
  pdf.setFontSize(21);
  setInk(pdf, BLUE);
  pdf.text(ceeEuro(result.amount), totalX + totalW / 2, ctx.y + 44, { align: "center" });

  ctx.y += height + 6;
  setStroke(pdf, BLUE);
  pdf.setLineWidth(1.2);
  pdf.line(MX, ctx.y, PAGE_W - MX, ctx.y);
  ctx.y += 6;
}

/** La grille complète replace le montant dans son barème, sans recalcul côté PDF. */
function drawGrid(ctx, grid, result) {
  if (!grid?.eligible || !grid.rows?.length) return;
  const { pdf } = ctx;
  const labelW = 50;
  const cellW = (INNER_W - labelW) / CEE_HOUSEHOLD_CATEGORIES.length;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  setInk(pdf, BLUE);
  pdf.text("BARÈME APPLIQUÉ", MX, ctx.y);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  setInk(pdf, MUTED);
  const scope = [
    grid.fiche,
    `zone ${grid.zone}`,
    (HOUSING_SENTENCES[result.housing] || "").toLowerCase(),
    performanceSentence(result),
    result.coupDePouce ? "avec Coup de pouce" : "hors Coup de pouce",
  ].filter(Boolean).join(" · ");
  pdf.text(pdfLatin(scope), PAGE_W - MX, ctx.y, { align: "right" });
  ctx.y += 4;

  setFill(pdf, SOFT);
  pdf.rect(MX, ctx.y, INNER_W, 7, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(7.5);
  setInk(pdf, MUTED);
  pdf.text("Surface chauffée", MX + 3, ctx.y + 4.7);
  CEE_HOUSEHOLD_CATEGORIES.forEach((category, index) => {
    pdf.text(pdfLatin(category.label), MX + labelW + cellW * (index + 1) - 3, ctx.y + 4.7, { align: "right" });
  });
  ctx.y += 7;

  grid.rows.forEach((row, index) => {
    const active = index === grid.activeIndex;
    if (active) {
      setFill(pdf, ROW);
      pdf.rect(MX, ctx.y, INNER_W, 5.9, "F");
    }
    pdf.setFont("helvetica", active ? "bold" : "normal");
    pdf.setFontSize(8);
    setInk(pdf, active ? DEEP : INK);
    pdf.text(pdfLatin(row.label), MX + 3, ctx.y + 4.1);
    row.amounts.forEach((amount, column) => {
      pdf.text(ceeEuro(amount), MX + labelW + cellW * (column + 1) - 3, ctx.y + 4.1, { align: "right" });
    });
    ctx.y += 5.9;
    setStroke(pdf, LINE);
    pdf.setLineWidth(0.2);
    pdf.line(MX, ctx.y, PAGE_W - MX, ctx.y);
  });
  ctx.y += 5;
}

function drawLegal(ctx) {
  const { pdf } = ctx;
  pdf.setFont("helvetica", "italic");
  pdf.setFontSize(7);
  setInk(pdf, MUTED);
  const lines = wrap(pdf, `*${LEGAL}`, INNER_W - 2);
  // La note d’origine occupe le bas de page : la mention légale s’arrête avant.
  ensureSpace(ctx, lines.length * 3.2, ORIGIN_TOP - 4);
  lines.forEach(line => {
    pdf.text(line, PAGE_W / 2, ctx.y, { align: "center" });
    ctx.y += 3.2;
  });
}

/** La note d’origine est réservée en bas de page : rien d’autre ne descend jusque-là. */
function drawOrigin(ctx) {
  const { pdf, companyName } = ctx;
  pdf.setFont("helvetica", "italic");
  pdf.setFontSize(7);
  setInk(pdf, MUTED);
  const text = `Cette simulation est réalisée par ${companyName} à partir du barème CEE EDF en vigueur `
    + "du 11 au 31 décembre 2026. Aucune des données saisies pour la simulation n’est conservée.";
  let y = ORIGIN_TOP;
  wrap(pdf, text, INNER_W - 40).forEach(line => {
    pdf.text(line, PAGE_W - MX, y, { align: "right" });
    y += 3.2;
  });
  ctx.y = y;
}

function drawSectionTitle(ctx, title) {
  const { pdf } = ctx;
  ensureSpace(ctx, 14);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(10.5);
  setInk(pdf, BLUE);
  pdf.text(pdfLatin(title), MX, ctx.y);
  ctx.y += 2;
  setStroke(pdf, GOLD);
  pdf.setLineWidth(0.8);
  pdf.line(MX, ctx.y, MX + 26, ctx.y);
  ctx.y += 5.5;
}

function drawBullet(ctx, text) {
  const { pdf } = ctx;
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  const lines = wrap(pdf, text, INNER_W - 6);
  ensureSpace(ctx, lines.length * 4.1 + 2);
  setFill(pdf, BLUE);
  pdf.rect(MX, ctx.y - 1.7, 1.7, 1.7, "F");
  setInk(pdf, INK);
  lines.forEach(line => {
    pdf.text(line, MX + 6, ctx.y);
    ctx.y += 4.1;
  });
  ctx.y += 1.6;
}

function drawConditions(ctx, result) {
  const { pdf } = ctx;
  newPage(ctx);
  setFill(pdf, BLUE);
  pdf.roundedRect(MX, ctx.y - 6, INNER_W, 9, 4, 4, "F");
  pdf.setFont("helvetica", "bolditalic");
  pdf.setFontSize(10);
  setInk(pdf, [255, 255, 255]);
  pdf.text("Conditions d’accès à la prime CEE EDF par lot de travaux", PAGE_W / 2, ctx.y + 0.3, { align: "center" });
  ctx.y += 12;
  const sections = result.fiche === "BAR-TH-129" ? AIR_AIR_CONDITIONS : AIR_EAU_CONDITIONS;
  sections.forEach(section => {
    drawSectionTitle(ctx, section.title);
    section.items.forEach(item => drawBullet(ctx, item));
    ctx.y += 2;
  });
}

export function buildCeePrimePdf({
  result,
  grid = null,
  client = null,
  department = "",
  company = DEFAULT_COMPANY,
  logoData = "",
  rgeLogoData = "",
  date = new Date(),
} = {}) {
  if (!result?.eligible) throw new Error("Simulation non éligible : aucun PDF à produire.");
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const companyName = companyDisplayName(company);
  const ctx = { pdf, logoData, rgeLogoData, companyName, y: MY, page: 1 };

  drawHeader(ctx);
  pdf.setFont("helvetica", "bolditalic");
  pdf.setFontSize(21);
  setInk(pdf, BLUE);
  pdf.text("Votre simulation de prime CEE", MX, ctx.y + 4);
  ctx.y += 11;
  const recipient = ceePrimeRecipient(client);
  pdf.setFont("helvetica", "italic");
  pdf.setFontSize(10);
  setInk(pdf, INK);
  const intro = `Réalisée le ${date.toLocaleDateString("fr-FR")} par l’entreprise ${companyName.toUpperCase()}`;
  pdf.text(pdfLatin(recipient ? `${intro} pour ${recipient.name}.` : `${intro}.`), MX, ctx.y);
  ctx.y += 9;

  drawRecipient(ctx, recipient);
  drawLotTable(ctx, result);
  drawInstallation(ctx, result, { department });
  drawGrid(ctx, grid, result);
  drawLegal(ctx);
  drawOrigin(ctx);
  drawConditions(ctx, result);

  for (let page = 1; page <= ctx.page; page += 1) {
    pdf.setPage(page);
    drawFooter(ctx, page, ctx.page);
  }
  return pdf;
}

export function buildCeePrimePdfBlob(options) {
  return new Blob([buildCeePrimePdf(options).output("arraybuffer")], { type: "application/pdf" });
}

export async function downloadCeePrimePdf({
  result,
  grid = null,
  client = null,
  department = "",
  company = DEFAULT_COMPANY,
  toast,
} = {}) {
  if (!result?.eligible) {
    toast?.("Complétez la simulation avant d’éditer le PDF.");
    return null;
  }
  toast?.("Préparation de la simulation…");
  const tab = reservePdfTab();
  try {
    const [logoData, rgeLogoData] = await Promise.all([loadPrintLogo(), loadRgeLogo()]);
    const blob = buildCeePrimePdfBlob({ result, grid, client, department, company, logoData, rgeLogoData });
    if (!blob.size) throw new Error("PDF vide.");
    const who = ceePrimeRecipient(client)?.name;
    const title = `Simulation prime CEE ${who || lotLabel(result)}`;
    triggerBlobDownload(blob, pdfFilename(title, "simulation-prime-cee"), tab);
    toast?.("Simulation ouverte");
    return blob;
  } catch (error) {
    try { tab?.close(); } catch { /* ignore */ }
    toast?.(error?.message || "Génération de la simulation impossible.");
    throw error;
  }
}
