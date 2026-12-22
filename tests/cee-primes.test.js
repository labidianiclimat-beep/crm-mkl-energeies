import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canAccessNav, moduleForNav } from "../app/lib/access-control.js";
import { ceePrimeGrid, ceeSurfaceBands } from "../app/lib/cee-primes.js";
import { CEE_BAREMES, CURRENT_CEE_BAREME, ceeBareme, ceeBaremePartner } from "../app/lib/cee-baremes.js";
import {
  CEE_CLIMATE_ZONES,
  anahIncomeCaps,
  ceePrime,
  ceePrimeAirAir,
  ceePrimeAirEau,
  climateZoneForDepartment,
  departmentCode,
  householdCategory,
  isIleDeFrance,
} from "../app/lib/cee-primes.js";

test("chaque departement metropolitain a une zone et une seule", () => {
  const all = [...CEE_CLIMATE_ZONES.H1, ...CEE_CLIMATE_ZONES.H2, ...CEE_CLIMATE_ZONES.H3];
  assert.equal(new Set(all).size, all.length, "un departement est classe deux fois");
  const attendus = Array.from({ length: 95 }, (_, i) => String(i + 1).padStart(2, "0"))
    .filter(code => code !== "20");
  assert.deepEqual([...all].sort(), attendus.sort());
  assert.equal(climateZoneForDepartment("67"), "H1");
  assert.equal(climateZoneForDepartment("33"), "H2");
  assert.equal(climateZoneForDepartment("06"), "H3");
  // La Corse ne figure pas au bareme : mieux vaut un vide qu'une zone inventee.
  assert.equal(climateZoneForDepartment("2A"), "");
  assert.equal(climateZoneForDepartment("20250"), "");
});

test("un code postal suffit a trouver le departement", () => {
  assert.equal(departmentCode("67000"), "67");
  assert.equal(departmentCode("6"), "06");
  assert.equal(departmentCode(" 75 "), "75");
  assert.equal(departmentCode(""), "");
  assert.equal(climateZoneForDepartment("68200"), "H1");
  assert.equal(isIleDeFrance("93100"), true);
  assert.equal(isIleDeFrance("67000"), false);
});

test("la categorie de menage suit les plafonds anah", () => {
  assert.equal(householdCategory({ people: 1, income: 17363 }), "TMO");
  assert.equal(householdCategory({ people: 1, income: 17364 }), "MO");
  assert.equal(householdCategory({ people: 1, income: 22259 }), "MO");
  assert.equal(householdCategory({ people: 1, income: 22260 }), "INT");
  assert.equal(householdCategory({ people: 1, income: 31185 }), "INT");
  assert.equal(householdCategory({ people: 1, income: 31186 }), "SUP");
  assert.equal(householdCategory({ people: 4, income: 35676 }), "TMO");
  // L'Ile-de-France a ses propres plafonds, deduits du departement.
  assert.equal(householdCategory({ people: 1, income: 24031, department: "93" }), "TMO");
  assert.equal(householdCategory({ people: 1, income: 24031, department: "67" }), "INT");
  assert.deepEqual(anahIncomeCaps({ people: 7 }), { tmo: 51137, mo: 65544, int: 92621 });
  assert.deepEqual(anahIncomeCaps({ people: 6, idf: true }), { tmo: 63696, mo: 77540, int: 109074 });
});

test("la prime air-eau coup de pouce suit la grille du 11 au 31 decembre 2026", () => {
  const base = { type: "air-eau", department: "67", housing: "maison", coupDePouce: true };
  assert.equal(ceePrime({ ...base, surface: 60, etas: 120, category: "TMO" }).amount, 8199.1);
  assert.equal(ceePrime({ ...base, surface: 80, etas: 120, category: "MO" }).amount, 7631.88);
  assert.equal(ceePrime({ ...base, surface: 120, etas: 145, category: "TMO" }).amount, 10400);
  assert.equal(ceePrime({ ...base, surface: 120, etas: 145, category: "SUP" }).amount, 5110.56);
  assert.equal(ceePrime({ ...base, department: "83", surface: 60, etas: 120, category: "INT" }).amount, 5943.52);
  const appartement = { ...base, housing: "appartement", department: "83" };
  assert.equal(ceePrime({ ...appartement, surface: 30, etas: 120, category: "SUP" }).amount, 664.75);
  assert.equal(ceePrime({ ...appartement, surface: 70, etas: 145, category: "TMO" }).amount, 7333.95);
});

test("la prime air-eau hors coup de pouce ne distingue que deux niveaux de ressources", () => {
  const base = { type: "air-eau", department: "33", housing: "maison" };
  const tmo = ceePrime({ ...base, surface: 80, etas: 150, category: "TMO" });
  const mo = ceePrime({ ...base, surface: 80, etas: 150, category: "MO" });
  const int = ceePrime({ ...base, surface: 80, etas: 150, category: "INT" });
  const sup = ceePrime({ ...base, surface: 80, etas: 150, category: "SUP" });
  assert.equal(tmo.amount, 917.28);
  assert.equal(mo.amount, tmo.amount);
  assert.equal(int.amount, 596.23);
  assert.equal(sup.amount, int.amount);
  assert.equal(tmo.coupDePouce, false);
  assert.equal(tmo.performanceLabel, "ETAS ≥ 140 %");
  assert.equal(
    ceePrime({ ...base, department: "75", housing: "appartement", surface: 20, etas: 120, category: "TMO" }).amount,
    350.64
  );
});

test("la prime air-air depend du scop en maison mais pas en appartement", () => {
  const maison = { type: "air-air", department: "67", housing: "maison" };
  assert.equal(ceePrime({ ...maison, surface: 150, scop: 4.5, category: "TMO" }).amount, 1539.84);
  assert.equal(ceePrime({ ...maison, surface: 150, scop: 4, category: "TMO" }).amount, 1495.68);
  assert.equal(ceePrime({ ...maison, department: "06", surface: 30, scop: 4, category: "SUP" }).amount, 99.45);
  const appartement = { type: "air-air", department: "33", housing: "appartement" };
  const confort = ceePrime({ ...appartement, surface: 100, scop: 5, category: "TMO" });
  const simple = ceePrime({ ...appartement, surface: 100, scop: 3.9, category: "TMO" });
  assert.equal(confort.amount, 313.2);
  assert.equal(simple.amount, confort.amount);
  assert.equal(confort.performanceLabel, "SCOP ≥ 3,9");
});

test("la tranche de 110 a 130 metres carres inclut la borne haute", () => {
  const base = { type: "air-air", department: "67", housing: "maison", scop: 4, category: "TMO" };
  assert.equal(ceePrime({ ...base, surface: 130 }).surfaceBand, "de 110 à 130 m²");
  assert.equal(ceePrime({ ...base, surface: 130.5 }).surfaceBand, "plus de 130 m²");
  assert.equal(ceePrime({ ...base, surface: 110 }).surfaceBand, "de 110 à 130 m²");
  assert.equal(ceePrime({ ...base, surface: 109.9 }).surfaceBand, "de 90 à 110 m²");
});

test("un equipement sous le seuil de performance n est pas eligible", () => {
  const sousEtas = ceePrimeAirEau({ department: "67", surface: 80, etas: 105, category: "TMO" });
  assert.equal(sousEtas.eligible, false);
  assert.equal(sousEtas.amount, null);
  assert.match(sousEtas.reason, /ETAS/);
  const sousScop = ceePrimeAirAir({ department: "67", surface: 80, scop: 3.8, category: "TMO" });
  assert.equal(sousScop.eligible, false);
  assert.match(sousScop.reason, /SCOP/);
  assert.equal(ceePrimeAirEau({ department: "2A", surface: 80, etas: 150, category: "TMO" }).eligible, false);
  assert.equal(ceePrimeAirEau({ department: "67", surface: 0, etas: 150, category: "TMO" }).eligible, false);
  assert.equal(ceePrimeAirEau({ department: "67", surface: 80, etas: 150 }).eligible, false);
  assert.equal(ceePrime({ type: "eau-eau", department: "67" }).eligible, false);
});

test("la grille complete reprend chaque tranche de surface", () => {
  assert.equal(ceeSurfaceBands("air-eau", "maison").length, 3);
  assert.equal(ceeSurfaceBands("air-eau", "appartement")[0], "moins de 35 m²");
  assert.equal(ceeSurfaceBands("air-air").length, 7);

  const grid = ceePrimeGrid({
    type: "air-eau", department: "67", housing: "maison", etas: 145, coupDePouce: true, surface: 110,
  });
  assert.equal(grid.eligible, true);
  assert.equal(grid.fiche, "BAR-TH-171");
  assert.equal(grid.zone, "H1");
  assert.equal(grid.rows.length, 3);
  assert.equal(grid.activeIndex, 2, "110 m2 tombe dans la tranche 90 m2 et plus");
  assert.deepEqual(grid.rows[0].amounts, [8912.8, 7209.28, 7123.2, 2555.28]);
  assert.deepEqual(grid.rows[2].amounts, [10400, 9764.56, 9416.4, 5110.56]);

  // Chaque cellule de la grille doit valoir le calcul direct de la meme tranche.
  const direct = ceePrime({
    type: "air-eau", department: "67", housing: "maison", etas: 145, coupDePouce: true, surface: 110, category: "MO",
  });
  assert.equal(direct.amount, grid.rows[grid.activeIndex].amounts[1]);

  const refuse = ceePrimeGrid({ type: "air-eau", department: "2A", housing: "maison", etas: 145, surface: 110 });
  assert.equal(refuse.eligible, false);
});

test("le simulateur de prime est accessible a qui a les etudes thermiques", () => {
  assert.equal(moduleForNav("Simulateur de prime CEE"), "Études thermiques");
  assert.equal(canAccessNav(["Études thermiques"], "Simulateur de prime CEE"), true);
  assert.equal(canAccessNav(["Devis", "Clients"], "Simulateur de prime CEE"), false);

  // L'ecran doit etre declare partout : registre des applications, menu et routage.
  const page = readFileSync(new URL("../app/page.js", import.meta.url), "utf8");
  assert.match(page, /\["Simulateur de prime CEE", BadgeEuro\]/);
  assert.match(page, /\["Simulateur de prime CEE",BadgeEuro,/);
  assert.match(page, /active==="Simulateur de prime CEE" \? <CeePrimeSimulator clients=\{clients\}[^>]*toast=\{showToast\}\/>/);
  assert.match(page, /import CeePrimeSimulator from "\.\/components\/cee-prime-simulator"/);
});

test("le simulateur fait choisir un bareme avant toute saisie", () => {
  assert.equal(CEE_BAREMES.length, 3);
  assert.deepEqual(CEE_BAREMES.map(item => item.partner), ["synerciel", "synerciel", "effy"]);

  // Les periodes se suivent sans trou ni chevauchement : Effy reprend au 1er mars.
  assert.deepEqual(CEE_BAREMES.map(item => item.from), ["2026-12-11", "2027-01-01", "2027-03-01"]);

  // Un seul bareme porte des montants : les suivants attendent leur livret.
  const prets = CEE_BAREMES.filter(item => item.ready);
  assert.equal(prets.length, 1);
  assert.equal(prets[0].id, CURRENT_CEE_BAREME);
  assert.equal(prets[0].to, "2026-12-31");
  CEE_BAREMES.filter(item => !item.ready).forEach(item => {
    assert.match(item.detail, /non encore transmis/);
  });

  assert.equal(ceeBaremePartner(ceeBareme("synerciel-2026")).logo, "/brands/synerciel.png");
  assert.equal(ceeBaremePartner(ceeBareme("effy-2027")).name, "Effy");
  assert.equal(ceeBareme("inconnu"), null);
  assert.equal(ceeBaremePartner(null), null);

  // L'ecran s'ouvre sur la fenetre de choix, et aucun bareme n'est presume.
  const source = readFileSync(new URL("../app/components/cee-prime-simulator.js", import.meta.url), "utf8");
  assert.match(source, /const \[baremeId, setBaremeId\] = useState\(""\)/);
  assert.match(source, /<CeeBaremePicker onPick=\{setBaremeId\}/);
  assert.match(source, /disabled=\{!item\.ready\}/);
  assert.ok(!source.includes("CEE_BAREME,"), "le libelle doit venir du bareme choisi");
});

test("le simulateur demande aussi au nom de qui il simule", () => {
  const source = readFileSync(new URL("../app/components/cee-prime-simulator.js", import.meta.url), "utf8");

  // Rien n'est presume : la question suit le choix du bareme, avant toute saisie.
  assert.match(source, /const \[target, setTarget\] = useState\(""\)/);
  assert.match(source, /: !target && <CeeTargetPicker onPick=\{setTarget\} onBack=/);
  assert.match(source, /Pour qui est cette simulation \?<\/h2>/);
  assert.match(source, /onPick\("anonyme"\)/);
  assert.match(source, /onPick\("client"\)/);

  // Le formulaire garde la question sous les yeux pour pouvoir en changer.
  assert.match(source, /const named = target === "client";/);
  assert.match(source, /<span className="cee-sim-label">Pour qui est cette simulation \?<\/span>/);
});

test("un formulaire vide invite a le remplir au lieu de refuser", () => {
  const source = readFileSync(new URL("../app/components/cee-prime-simulator.js", import.meta.url), "utf8");
  assert.match(source, /missing\.length \? `Renseignez \$\{frenchList\(missing\)\} pour voir le montant de la prime\.` : result\.reason/);

  // La meme enumeration que l'ecran, pour verifier l'accord du dernier element.
  const frenchList = items =>
    items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} et ${items[items.length - 1]}`;
  assert.equal(frenchList([]), "");
  assert.equal(frenchList(["le code postal"]), "le code postal");
  assert.equal(frenchList(["le code postal", "l’ETAS"]), "le code postal et l’ETAS");
  assert.equal(
    frenchList(["le code postal", "la surface chauffée", "l’ETAS"]),
    "le code postal, la surface chauffée et l’ETAS"
  );

  // Le sélecteur de client n'herite d'aucun style hors d'une fenetre : il faut l'habiller ici.
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(css, /\.cee-sim-client label\{display:flex;flex-direction:column/);
  assert.match(css, /\.cee-sim-client input\{width:100%/);
  assert.match(css, /\.cee-sim-client \.form-section-title\{display:none\}/);
});
