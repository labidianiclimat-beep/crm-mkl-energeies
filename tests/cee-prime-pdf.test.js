import test from "node:test";
import assert from "node:assert/strict";
import { ceePrime, ceePrimeGrid } from "../app/lib/cee-primes.js";
import { buildCeePrimePdf, buildCeePrimePdfBlob, ceeEuro, ceePrimeRecipient } from "../app/lib/cee-prime-pdf.js";

const CLIENT = {
  id: 12,
  firstName: "Marie",
  lastName: "Dupont",
  address: "12 rue des Lilas",
  postalCode: "67000",
  city: "Strasbourg",
  mobile: "06 12 34 56 78",
  email: "marie.dupont@example.com",
  clientNumber: 24,
};

const AIR_EAU = { type: "air-eau", department: "67", housing: "maison", etas: 145, surface: 110, coupDePouce: true };
const AIR_AIR = { type: "air-air", department: "06", housing: "appartement", scop: 4.2, surface: 130 };

function simulate(input, category) {
  return { result: ceePrime({ ...input, category }), grid: ceePrimeGrid(input), department: input.department };
}

/** Dans la plage 0x80-0x9F, WinAnsi ne suit pas Latin-1 : l’euro et l’apostrophe y vivent. */
const WINANSI_HIGH = {
  0x80: "€", 0x8c: "Œ", 0x91: "‘", 0x92: "’", 0x93: "“", 0x94: "”",
  0x95: "•", 0x96: "–", 0x97: "—", 0x9c: "œ",
};

/** Le flux PDF échappe les parenthèses et écrit le texte en WinAnsi. */
function decodePdf(raw) {
  return raw
    .replace(/\\([()\\])/g, "$1")
    .replace(/\\(\d{3})/g, (_, octal) => String.fromCharCode(parseInt(octal, 8)))
    .replace(/[\u0080-\u009f]/g, char => WINANSI_HIGH[char.charCodeAt(0)] || char);
}

function contains(raw, needle) {
  return raw.includes(needle);
}

async function rawPdf(input, category, extra = {}) {
  const blob = buildCeePrimePdfBlob({ ...simulate(input, category), ...extra });
  const bytes = Buffer.from(await blob.arrayBuffer());
  assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
  return decodePdf(bytes.toString("latin1"));
}

test("le pdf air-eau reprend le montant, la fiche et les conditions", async () => {
  const raw = await rawPdf(AIR_EAU, "TMO");
  for (const needle of [
    "Votre simulation de prime CEE",
    "10 400,00",
    "BAR-TH-171",
    "Maison individuelle",
    "H1 (département 67)",
    "Ménage très modeste",
    "Coup de pouce Chauffage",
    "Conditions d’accès à la prime CEE EDF par lot de travaux",
    "Page 1/3",
  ]) {
    assert.ok(contains(raw, needle), `absent du PDF : ${needle}`);
  }
});

test("le pdf air-air porte sa propre fiche et ne promet aucune bonification", async () => {
  const raw = await rawPdf(AIR_AIR, "MO");
  assert.ok(contains(raw, "BAR-TH-129"));
  assert.ok(contains(raw, "Pompe à chaleur air/air"));
  assert.ok(contains(raw, "Sans Coup de pouce"));
  assert.ok(contains(raw, "n’est pas bonifiée par le Coup de pouce Chauffage"));
  assert.ok(contains(raw, "conditions d’éligibilité complètes de la fiche BAR-TH-129"));
  assert.ok(!contains(raw, "BAR-TH-171"), "la fiche air-eau n’a rien à faire dans un PDF air-air");
});

test("le pdf affiche la grille entiere avec la tranche du client", async () => {
  const { grid } = simulate(AIR_EAU, "TMO");
  const raw = await rawPdf(AIR_EAU, "TMO");
  assert.equal(grid.rows.length, 3);
  grid.rows.forEach(row => {
    assert.ok(contains(raw, row.label), `tranche absente du PDF : ${row.label}`);
    row.amounts.forEach(amount => {
      assert.ok(contains(raw, ceeEuro(amount)), `montant absent du PDF : ${ceeEuro(amount)}`);
    });
  });
});

test("les seuils de performance sont ecrits en toutes lettres", async () => {
  // jsPDF écrit en WinAnsi : un ≥ serait purement et simplement supprimé du document.
  assert.ok(contains(await rawPdf(AIR_EAU, "TMO"), "ETAS de 140 % et plus"));
  assert.ok(contains(await rawPdf(AIR_AIR, "MO"), "SCOP de 3,9 et plus"));
});

test("une simulation ineligible ne produit pas de document", () => {
  const refuse = ceePrime({ ...AIR_EAU, etas: 100, category: "TMO" });
  assert.equal(refuse.eligible, false);
  assert.throws(() => buildCeePrimePdf({ result: refuse }), /non .ligible/);
});

test("le nombre de pages suit la longueur des conditions", () => {
  assert.equal(buildCeePrimePdf(simulate(AIR_EAU, "TMO")).getNumberOfPages(), 3);
  assert.equal(buildCeePrimePdf(simulate(AIR_AIR, "MO")).getNumberOfPages(), 2);
});

test("le bloc client ne pousse rien hors de la premiere page", () => {
  // L'air-air est le cas le plus haut : sept tranches de grille, et le client par-dessus.
  const long = {
    ...CLIENT,
    company: "SCI DU PARC DES TUILERIES ET ASSOCIES",
    address: "128 avenue du Général Charles de Gaulle, bâtiment C escalier 4",
    city: "Villeneuve-Loubet",
  };
  for (const client of [CLIENT, long]) {
    assert.equal(
      buildCeePrimePdf({ ...simulate(AIR_AIR, "MO"), client }).getNumberOfPages(),
      2,
      "la mention légale a débordé sur une page de plus"
    );
  }
  assert.equal(buildCeePrimePdf({ ...simulate(AIR_EAU, "TMO"), client: CLIENT }).getNumberOfPages(), 3);
});

test("la simulation sans client ne nomme personne", async () => {
  const raw = await rawPdf(AIR_EAU, "TMO");
  assert.ok(contains(raw, "par l’entreprise MKL ÉNERGIES."));
  assert.ok(!contains(raw, "Dupont"));
  assert.ok(!contains(raw, "marie.dupont@example.com"));
});

test("la simulation pour un client porte sa fiche", async () => {
  const raw = await rawPdf(AIR_EAU, "TMO", { client: CLIENT });
  assert.ok(contains(raw, "par l’entreprise MKL ÉNERGIES pour Marie Dupont."));
  assert.ok(contains(raw, "Marie Dupont"));
  assert.ok(contains(raw, "12 rue des Lilas 67000 Strasbourg"));
  assert.ok(contains(raw, "06 12 34 56 78 · marie.dupont@example.com"));
  assert.ok(contains(raw, "MKL-CL-00024"));
  // Le reste du document ne bouge pas d’un pouce.
  assert.ok(contains(raw, "10 400,00"));
  assert.ok(contains(raw, "BAR-TH-171"));
});

test("le destinataire se deduit de la fiche client, ou reste vide", () => {
  assert.equal(ceePrimeRecipient(null), null);
  assert.equal(ceePrimeRecipient({ id: 3 }), null, "une fiche sans nom ne fait pas un destinataire");
  assert.equal(ceePrimeRecipient(CLIENT).name, "Marie Dupont");
  assert.equal(ceePrimeRecipient(CLIENT).address, "12 rue des Lilas 67000 Strasbourg");
  assert.equal(ceePrimeRecipient({ company: "SCI du Parc", lastName: "Dupont" }).name, "SCI du Parc");
  assert.equal(ceePrimeRecipient({ name: "Client repris" }).name, "Client repris");
  assert.equal(ceePrimeRecipient({ lastName: "Dupont" }).number, "");
});
