/**
 * Catalogue des barèmes CEE proposés par le simulateur.
 *
 * Les montants sont republiés à chaque période, et le partenaire signataire
 * change au 1er mars 2027 : Synerciel jusque-là, Effy ensuite. Le simulateur
 * demande donc sur quel barème il travaille avant toute saisie, pour qu'une
 * simulation ne soit jamais éditée sous une période qui n'est pas la sienne.
 *
 * Un barème dont le livret n'est pas encore transmis reste visible mais ne
 * peut pas être choisi : il annonce la période à venir sans rien calculer.
 */

import { CEE_BAREME } from "./cee-primes.js";

/** Le logo vide fait replier l'affichage sur le nom du partenaire. */
export const CEE_PARTNERS = {
  synerciel: { name: "Synerciel", logo: "/brands/synerciel.png" },
  effy: { name: "Effy", logo: "" },
};

export const CEE_BAREMES = [
  {
    id: "synerciel-2026",
    partner: "synerciel",
    period: "Jusqu’au 31 décembre 2026",
    detail: CEE_BAREME.label,
    from: CEE_BAREME.from,
    to: CEE_BAREME.to,
    ready: true,
  },
  {
    id: "synerciel-2027",
    partner: "synerciel",
    period: "Du 1er janvier au 28 février 2027",
    detail: "Barème non encore transmis",
    from: "2027-01-01",
    to: "2027-02-28",
    ready: false,
  },
  {
    id: "effy-2027",
    partner: "effy",
    period: "À partir du 1er mars 2027",
    detail: "Barème non encore transmis",
    from: "2027-03-01",
    to: "",
    ready: false,
  },
];

export function ceeBareme(id) {
  return CEE_BAREMES.find(item => item.id === id) || null;
}

export function ceeBaremePartner(bareme) {
  return CEE_PARTNERS[bareme?.partner] || null;
}

/** Seul un barème dont les montants sont connus peut ouvrir le simulateur. */
export const CURRENT_CEE_BAREME = CEE_BAREMES.find(item => item.ready)?.id || "";
