/**
 * Primes CEE EDF pour les pompes à chaleur, barème du 11 au 31/12/2026.
 *
 * Source : « Livret barèmes CEE Intégré » du Partenariat Économies d'Énergie
 * d'EDF, réservé aux adhérents Synerciel. Les montants sont indicatifs : seule
 * une simulation sur le portail MyCEE EDF fait foi, et le dossier doit être
 * admissible au titre de la fiche standardisée concernée.
 *
 * Deux fiches sont couvertes :
 *   - BAR-TH-171, pompe à chaleur air-eau, avec et sans Coup de pouce Chauffage.
 *   - BAR-TH-129, pompe à chaleur air-air, sans Coup de pouce.
 */

export const CEE_BAREME = {
  from: "2026-12-11",
  to: "2026-12-31",
  label: "Barème CEE EDF du 11 au 31/12/2026",
  source: "Livret barèmes CEE EDF / Synerciel",
};

export const CEE_HOUSEHOLD_CATEGORIES = [
  { id: "TMO", label: "Très modeste", color: "bleu" },
  { id: "MO", label: "Modeste", color: "jaune" },
  { id: "INT", label: "Intermédiaire", color: "violet" },
  { id: "SUP", label: "Supérieur", color: "rose" },
];

const CATEGORY_INDEX = { TMO: 0, MO: 1, INT: 2, SUP: 3 };

/* ------------------------------------------------------------------ zones */

export const CEE_CLIMATE_ZONES = {
  H1: [
    "01", "02", "03", "05", "08", "10", "14", "15", "19", "21", "23", "25", "27", "28", "38", "39",
    "42", "43", "45", "51", "52", "54", "55", "57", "58", "59", "60", "61", "62", "63", "67", "68",
    "69", "70", "71", "73", "74", "75", "76", "77", "78", "80", "87", "88", "89", "90", "91", "92",
    "93", "94", "95",
  ],
  H2: [
    "04", "07", "09", "12", "16", "17", "18", "22", "24", "26", "29", "31", "32", "33", "35", "36",
    "37", "40", "41", "44", "46", "47", "48", "49", "50", "53", "56", "64", "65", "72", "79", "81",
    "82", "84", "85", "86",
  ],
  H3: ["06", "11", "13", "30", "34", "66", "83"],
};

/** Accepte un numéro de département ou un code postal à cinq chiffres. */
export function departmentCode(value) {
  const raw = String(value ?? "").trim().toUpperCase().replace(/\s/g, "");
  if (/^(2A|2B)$/.test(raw)) return raw;
  if (/^\d{5}$/.test(raw)) return raw.slice(0, 2) === "20" ? "" : raw.slice(0, 2);
  if (/^\d{1,2}$/.test(raw)) return raw.padStart(2, "0");
  return "";
}

export function climateZoneForDepartment(value) {
  const code = departmentCode(value);
  if (!code) return "";
  return Object.keys(CEE_CLIMATE_ZONES).find(zone => CEE_CLIMATE_ZONES[zone].includes(code)) || "";
}

const IDF_DEPARTMENTS = ["75", "77", "78", "91", "92", "93", "94", "95"];

export function isIleDeFrance(value) {
  return IDF_DEPARTMENTS.includes(departmentCode(value));
}

/* ------------------------------------------------- plafonds de ressources */

/** Plafonds de revenu fiscal de référence, source Anah 2026. */
export const ANAH_INCOME_CAPS = {
  idf: {
    rows: [
      { people: 1, tmo: 24031, mo: 29253, int: 40851 },
      { people: 2, tmo: 35270, mo: 42933, int: 60051 },
      { people: 3, tmo: 42357, mo: 51564, int: 71846 },
      { people: 4, tmo: 49455, mo: 60208, int: 84562 },
      { people: 5, tmo: 56580, mo: 68877, int: 96817 },
    ],
    extra: { tmo: 7116, mo: 8663, int: 12257 },
  },
  province: {
    rows: [
      { people: 1, tmo: 17363, mo: 22259, int: 31185 },
      { people: 2, tmo: 25393, mo: 32553, int: 45842 },
      { people: 3, tmo: 30540, mo: 39148, int: 55196 },
      { people: 4, tmo: 35676, mo: 45735, int: 64550 },
      { people: 5, tmo: 40835, mo: 52348, int: 73907 },
    ],
    extra: { tmo: 5151, mo: 6598, int: 9357 },
  },
};

export function anahIncomeCaps({ people, idf = false } = {}) {
  const count = Math.max(1, Math.round(Number(people) || 0));
  const table = idf ? ANAH_INCOME_CAPS.idf : ANAH_INCOME_CAPS.province;
  const last = table.rows[table.rows.length - 1];
  const row = table.rows.find(item => item.people === count) || last;
  if (count <= last.people) return { tmo: row.tmo, mo: row.mo, int: row.int };
  const beyond = count - last.people;
  return {
    tmo: last.tmo + beyond * table.extra.tmo,
    mo: last.mo + beyond * table.extra.mo,
    int: last.int + beyond * table.extra.int,
  };
}

/** Catégorie de ménage d'après le revenu fiscal de référence du foyer. */
export function householdCategory({ people, income, idf = false, department } = {}) {
  const amount = Number(income);
  if (!Number.isFinite(amount) || amount < 0) return "";
  const inIdf = department === undefined ? Boolean(idf) : isIleDeFrance(department);
  const caps = anahIncomeCaps({ people, idf: inIdf });
  if (amount <= caps.tmo) return "TMO";
  if (amount <= caps.mo) return "MO";
  if (amount <= caps.int) return "INT";
  return "SUP";
}

/* ----------------------------------------------- tranches de surface */

const AIR_EAU_MAISON_BANDS = [
  { max: 70, label: "moins de 70 m²" },
  { max: 90, label: "de 70 à 90 m²" },
  { max: Infinity, label: "90 m² et plus" },
];

const AIR_EAU_APPARTEMENT_BANDS = [
  { max: 35, label: "moins de 35 m²" },
  { max: 60, label: "de 35 à 60 m²" },
  { max: Infinity, label: "60 m² et plus" },
];

const AIR_AIR_BANDS = [
  { max: 35, label: "moins de 35 m²" },
  { max: 60, label: "de 35 à 60 m²" },
  { max: 70, label: "de 60 à 70 m²" },
  { max: 90, label: "de 70 à 90 m²" },
  { max: 110, label: "de 90 à 110 m²" },
  { max: 130, inclusive: true, label: "de 110 à 130 m²" },
  { max: Infinity, label: "plus de 130 m²" },
];

function bandIndex(bands, surface) {
  const value = Number(surface);
  if (!Number.isFinite(value) || value <= 0) return -1;
  return bands.findIndex(band => (band.inclusive ? value <= band.max : value < band.max));
}

/* --------------------------------------------------------------- grilles */

/** Hors Coup de pouce, le barème ne distingue que deux niveaux : TMO=MO et INT=SUP. */
const pair = (precarite, autres) => [precarite, precarite, autres, autres];

/** BAR-TH-171, Coup de pouce Chauffage, maison individuelle. */
const AIR_EAU_CDP_MAISON = {
  H1: {
    standard: [
      [8199.1, 6781.06, 6738.9, 2127.06],
      [9617.14, 7631.88, 7502.46, 2977.88],
      [10400, 8908.12, 8647.8, 4254.12],
    ],
    haute: [
      [8912.8, 7209.28, 7123.2, 2555.28],
      [10400, 8231.39, 8040.48, 3577.39],
      [10400, 9764.56, 9416.4, 5110.56],
    ],
  },
  H2: {
    standard: [
      [7608.25, 6426.55, 6420.75, 1772.55],
      [8789.95, 7135.57, 7057.05, 2481.57],
      [10400, 8199.1, 8011.5, 3545.1],
    ],
    haute: [
      [8203, 6783.4, 6741, 2129.4],
      [9622.6, 7635.16, 7505.4, 2981.16],
      [10400, 8912.8, 8652, 4258.8],
    ],
  },
  H3: {
    standard: [
      [6721.98, 5894.78, 5943.52, 1240.79],
      [7549.17, 6391.1, 6388.94, 1737.1],
      [8789.95, 7135.57, 7057.05, 2481.57],
    ],
    haute: [
      [7138.3, 6144.58, 6167.7, 1490.58],
      [8132.02, 6740.81, 6702.78, 2086.81],
      [9622.6, 7635.16, 7505.4, 2981.16],
    ],
  },
};

/** BAR-TH-171, Coup de pouce Chauffage, appartement avec chauffage individuel. */
const AIR_EAU_CDP_APPARTEMENT = {
  H1: {
    standard: [
      [6553.3, 5793.58, 5852.7, 1139.58],
      [7313.02, 6249.41, 6261.78, 1595.41],
      [8452.6, 6933.16, 6875.4, 2279.16],
    ],
    haute: [
      [6951.1, 6032.26, 6066.9, 1378.26],
      [7869.94, 6583.56, 6561.66, 1929.56],
      [9248.2, 7410.52, 7303.8, 2756.52],
    ],
  },
  H2: {
    standard: [
      [6236.75, 5603.65, 5682.25, 949.65],
      [6869.85, 5983.51, 6023.15, 1329.51],
      [7819.5, 6553.3, 6534.5, 1899.3],
    ],
    haute: [
      [6568.25, 5802.55, 5860.75, 1148.55],
      [7333.95, 6261.97, 6273.05, 1607.97],
      [8482.5, 6951.1, 6891.5, 2297.1],
    ],
  },
  H3: {
    standard: [
      [5761.93, 5318.76, 5426.58, 664.75],
      [6205.1, 5584.66, 5665.21, 930.66],
      [6869.85, 5983.51, 6023.15, 1329.51],
    ],
    haute: [
      [5993.98, 5457.98, 5551.52, 803.99],
      [6529.97, 5779.58, 5840.14, 1125.58],
      [7333.95, 6261.97, 6273.05, 1607.97],
    ],
  },
};

/** BAR-TH-171 hors Coup de pouce, maison individuelle. */
const AIR_EAU_MAISON = {
  H1: {
    standard: [pair(654.48, 425.41), pair(916.27, 595.58), pair(1308.96, 850.82)],
    haute: [pair(786.24, 511.06), pair(1100.74, 715.48), pair(1572.48, 1022.11)],
  },
  H2: {
    standard: [pair(545.4, 354.51), pair(763.56, 496.31), pair(1090.8, 709.02)],
    haute: [pair(655.2, 425.88), pair(917.28, 596.23), pair(1310.4, 851.76)],
  },
  H3: {
    standard: [pair(381.78, 248.16), pair(534.49, 347.42), pair(763.56, 496.31)],
    haute: [pair(458.64, 298.12), pair(642.1, 417.36), pair(917.28, 596.23)],
  },
};

/** BAR-TH-171 hors Coup de pouce, appartement avec chauffage individuel. */
const AIR_EAU_APPARTEMENT = {
  H1: {
    standard: [pair(350.64, 227.92), pair(490.9, 319.08), pair(701.28, 455.83)],
    haute: [pair(424.08, 275.65), pair(593.71, 385.91), pair(848.16, 551.3)],
  },
  H2: {
    standard: [pair(292.2, 189.93), pair(409.08, 265.9), pair(584.4, 379.86)],
    haute: [pair(353.4, 229.71), pair(494.76, 321.59), pair(706.8, 459.42)],
  },
  H3: {
    standard: [pair(204.54, 132.95), pair(286.36, 186.13), pair(409.08, 265.9)],
    haute: [pair(247.38, 160.8), pair(346.33, 225.12), pair(494.76, 321.59)],
  },
};

/** BAR-TH-129, maison individuelle. */
const AIR_AIR_MAISON = {
  H1: {
    standard: [
      pair(280.44, 182.29), pair(467.4, 303.81), pair(560.88, 364.57), pair(654.36, 425.33),
      pair(934.8, 607.62), pair(1028.28, 668.38), pair(1495.68, 972.19),
    ],
    haute: [
      pair(288.72, 187.67), pair(481.2, 312.78), pair(577.44, 375.34), pair(673.68, 437.89),
      pair(962.4, 625.56), pair(1058.64, 688.12), pair(1539.84, 1000.9),
    ],
  },
  H2: {
    standard: [
      pair(229.32, 149.06), pair(382.2, 248.43), pair(458.64, 298.12), pair(535.08, 347.8),
      pair(764.4, 496.86), pair(840.84, 546.55), pair(1223.04, 794.98),
    ],
    haute: [
      pair(236.16, 153.5), pair(393.6, 255.84), pair(472.32, 307.01), pair(551.04, 358.18),
      pair(787.2, 511.68), pair(865.92, 562.85), pair(1259.52, 818.69),
    ],
  },
  H3: {
    standard: [
      pair(153, 99.45), pair(255, 165.75), pair(306, 198.9), pair(357, 232.05),
      pair(510, 331.5), pair(561, 364.65), pair(816, 530.4),
    ],
    haute: [
      pair(157.32, 102.26), pair(262.2, 170.43), pair(314.64, 204.52), pair(367.08, 238.6),
      pair(524.4, 340.86), pair(576.84, 374.95), pair(839.04, 545.38),
    ],
  },
};

/** BAR-TH-129, appartement : une seule tranche de SCOP, à partir de 3,9. */
const AIR_AIR_APPARTEMENT = {
  H1: [
    pair(127.8, 83.07), pair(178.92, 116.3), pair(255.6, 166.14), pair(306.72, 199.37),
    pair(383.4, 249.21), pair(485.64, 315.67), pair(639, 415.35),
  ],
  H2: [
    pair(104.4, 67.86), pair(146.16, 95), pair(208.8, 135.72), pair(250.56, 162.86),
    pair(313.2, 203.58), pair(396.72, 257.87), pair(522, 339.3),
  ],
  H3: [
    pair(69.6, 45.24), pair(97.44, 63.34), pair(139.2, 90.48), pair(167.04, 108.58),
    pair(208.8, 135.72), pair(264.48, 171.91), pair(348, 226.2),
  ],
};

/* -------------------------------------------------------------- calculs */

function resolveZone({ zone, department }) {
  const direct = String(zone || "").trim().toUpperCase();
  if (CEE_CLIMATE_ZONES[direct]) return direct;
  return climateZoneForDepartment(department);
}

function refuse(reason) {
  return { eligible: false, amount: null, reason };
}

function housingKey(housing) {
  return String(housing || "maison").toLowerCase().startsWith("appart") ? "appartement" : "maison";
}

export function ceePrimeAirEau({
  zone,
  department,
  surface,
  housing = "maison",
  etas,
  category,
  coupDePouce = false,
} = {}) {
  const resolvedZone = resolveZone({ zone, department });
  if (!resolvedZone) return refuse("Zone climatique inconnue pour ce département.");
  const index = CATEGORY_INDEX[String(category || "").toUpperCase()];
  if (index === undefined) return refuse("Catégorie de ménage inconnue.");
  const etasValue = Number(etas);
  if (!Number.isFinite(etasValue)) return refuse("ETAS manquant.");
  if (etasValue < 111) return refuse("ETAS inférieur à 111 % : la pompe à chaleur n'est pas éligible.");

  const home = housingKey(housing);
  const bands = home === "maison" ? AIR_EAU_MAISON_BANDS : AIR_EAU_APPARTEMENT_BANDS;
  const row = bandIndex(bands, surface);
  if (row < 0) return refuse("Surface chauffée manquante.");

  const tables = coupDePouce
    ? { maison: AIR_EAU_CDP_MAISON, appartement: AIR_EAU_CDP_APPARTEMENT }
    : { maison: AIR_EAU_MAISON, appartement: AIR_EAU_APPARTEMENT };
  const performance = etasValue >= 140 ? "haute" : "standard";
  const amount = tables[home][resolvedZone][performance][row][index];

  return {
    eligible: true,
    amount,
    fiche: "BAR-TH-171",
    label: "Pompe à chaleur air-eau",
    zone: resolvedZone,
    category: String(category).toUpperCase(),
    housing: home,
    coupDePouce: Boolean(coupDePouce),
    surfaceBand: bands[row].label,
    performanceLabel: performance === "haute" ? "ETAS ≥ 140 %" : "111 % ≤ ETAS < 140 %",
  };
}

export function ceePrimeAirAir({ zone, department, surface, housing = "maison", scop, category } = {}) {
  const resolvedZone = resolveZone({ zone, department });
  if (!resolvedZone) return refuse("Zone climatique inconnue pour ce département.");
  const index = CATEGORY_INDEX[String(category || "").toUpperCase()];
  if (index === undefined) return refuse("Catégorie de ménage inconnue.");
  const scopValue = Number(scop);
  if (!Number.isFinite(scopValue)) return refuse("SCOP manquant.");
  if (scopValue < 3.9) return refuse("SCOP inférieur à 3,9 : la pompe à chaleur n'est pas éligible.");

  const row = bandIndex(AIR_AIR_BANDS, surface);
  if (row < 0) return refuse("Surface chauffée manquante.");

  const home = housingKey(housing);
  const performance = scopValue >= 4.3 ? "haute" : "standard";
  const amount = home === "maison"
    ? AIR_AIR_MAISON[resolvedZone][performance][row][index]
    : AIR_AIR_APPARTEMENT[resolvedZone][row][index];

  return {
    eligible: true,
    amount,
    fiche: "BAR-TH-129",
    label: "Pompe à chaleur air-air",
    zone: resolvedZone,
    category: String(category).toUpperCase(),
    housing: home,
    coupDePouce: false,
    surfaceBand: AIR_AIR_BANDS[row].label,
    // L'appartement n'a qu'une tranche de SCOP : le seuil de 4,3 n'y change rien.
    performanceLabel: home === "appartement"
      ? "SCOP ≥ 3,9"
      : (performance === "haute" ? "SCOP ≥ 4,3" : "3,9 ≤ SCOP < 4,3"),
  };
}

export function ceePrime({ type, ...input } = {}) {
  const kind = normalizeType(type);
  if (kind === "air-eau") return ceePrimeAirEau(input);
  if (kind === "air-air") return ceePrimeAirAir(input);
  return refuse("Type de pompe à chaleur inconnu.");
}

function normalizeType(type) {
  const kind = String(type || "").toLowerCase().replace(/[^a-z]/g, "");
  if (kind === "aireau") return "air-eau";
  if (kind === "airair") return "air-air";
  return "";
}

export function ceeSurfaceBands(type, housing = "maison") {
  const kind = normalizeType(type);
  if (!kind) return [];
  if (kind === "air-air") return AIR_AIR_BANDS.map(band => band.label);
  const bands = housingKey(housing) === "maison" ? AIR_EAU_MAISON_BANDS : AIR_EAU_APPARTEMENT_BANDS;
  return bands.map(band => band.label);
}

/**
 * Toute la grille d'une configuration, pour l'afficher et la confronter au
 * livret imprimé. `surface` ne sert qu'à désigner la ligne active.
 */
export function ceePrimeGrid({ type, surface, ...input } = {}) {
  const kind = normalizeType(type);
  if (!kind) return refuse("Type de pompe à chaleur inconnu.");
  const labels = ceeSurfaceBands(kind, input.housing);
  const bands = kind === "air-air"
    ? AIR_AIR_BANDS
    : (housingKey(input.housing) === "maison" ? AIR_EAU_MAISON_BANDS : AIR_EAU_APPARTEMENT_BANDS);

  // Une surface par tranche suffit : la grille ne varie pas à l'intérieur d'une tranche.
  const probes = bands.map((band, i) => (
    band.max === Infinity ? (bands[i - 1]?.max ?? 1) + 10 : band.max - 0.5
  ));
  const rows = [];
  for (let i = 0; i < bands.length; i += 1) {
    const amounts = CEE_HOUSEHOLD_CATEGORIES.map(category => {
      const cell = ceePrime({ ...input, type: kind, surface: probes[i], category: category.id });
      return cell.eligible ? cell.amount : null;
    });
    if (amounts.some(value => value === null)) {
      return ceePrime({ ...input, type: kind, surface: probes[i], category: "TMO" });
    }
    rows.push({ label: labels[i], amounts });
  }
  const active = ceePrime({ ...input, type: kind, surface, category: "TMO" });
  return {
    eligible: true,
    rows,
    activeIndex: active.eligible ? labels.indexOf(active.surfaceBand) : -1,
    fiche: kind === "air-eau" ? "BAR-TH-171" : "BAR-TH-129",
    zone: rows.length ? ceePrime({ ...input, type: kind, surface: probes[0], category: "TMO" }).zone : "",
    performanceLabel: ceePrime({ ...input, type: kind, surface: probes[0], category: "TMO" }).performanceLabel,
  };
}
