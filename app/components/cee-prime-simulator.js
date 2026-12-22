"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, BadgeEuro, FileDown, PhoneCall, UserRound } from "lucide-react";
import DirectorySearch from "./directory-search";
import { downloadCeePrimePdf } from "../lib/cee-prime-pdf";
import { useCompany } from "../lib/use-company";
import { CEE_BAREMES, ceeBareme, ceeBaremePartner } from "../lib/cee-baremes";
import {
  CEE_HOUSEHOLD_CATEGORIES,
  anahIncomeCaps,
  ceePrime,
  ceePrimeGrid,
  departmentCode,
  householdCategory,
  isIleDeFrance,
} from "../lib/cee-primes";

const euro = value =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 2 }).format(Number(value || 0));

const plain = value => new Intl.NumberFormat("fr-FR").format(Number(value || 0));

const frenchList = items =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} et ${items[items.length - 1]}`;

const REPLACEMENTS = [
  { id: "gaz", label: "Chaudière gaz" },
  { id: "fioul", label: "Chaudière fioul" },
  { id: "charbon", label: "Chaudière charbon" },
  { id: "aucun", label: "Autre équipement ou pas de remplacement" },
];

export default function CeePrimeSimulator({
  toast,
  clients = [],
  commercials = [],
  canAssignCommercial = false,
  onClientCreated,
}) {
  const { company } = useCompany();
  const [baremeId, setBaremeId] = useState("");
  const [target, setTarget] = useState("");
  const [client, setClient] = useState(null);
  const [type, setType] = useState("air-eau");
  const [housing, setHousing] = useState("maison");
  const [postal, setPostal] = useState("");
  const [surface, setSurface] = useState("");
  const [performance, setPerformance] = useState("");
  const [replacement, setReplacement] = useState("gaz");
  const [people, setPeople] = useState("1");
  const [income, setIncome] = useState("");

  const simulation = useMemo(() => {
    const department = departmentCode(postal);
    const peopleCount = Math.max(1, Math.round(Number(people) || 1));
    const incomeValue = Number(String(income).replace(",", "."));
    const category = income === "" ? "" : householdCategory({ people: peopleCount, income: incomeValue, department });
    const coupDePouce = type === "air-eau" && replacement !== "aucun";
    const common = {
      type,
      department,
      housing,
      surface: Number(String(surface).replace(",", ".")),
      coupDePouce,
      category,
      [type === "air-eau" ? "etas" : "scop"]: Number(String(performance).replace(",", ".")),
    };
    return {
      department,
      category,
      coupDePouce,
      caps: anahIncomeCaps({ people: peopleCount, idf: isIleDeFrance(department) }),
      idf: isIleDeFrance(department),
      result: ceePrime(common),
      withBonus: type === "air-eau" ? ceePrime({ ...common, coupDePouce: true }) : null,
      without: type === "air-eau" ? ceePrime({ ...common, coupDePouce: false }) : null,
      grid: ceePrimeGrid(common),
    };
  }, [type, housing, postal, surface, performance, replacement, people, income]);

  const { result, grid } = simulation;
  const bareme = ceeBareme(baremeId);
  const named = target === "client";

  /** Choisir une fiche client reprend son code postal : c’est lui qui donne la zone. */
  function pickClient(item) {
    setClient(item);
    const code = String(item?.postalCode || "").trim();
    if (code) setPostal(code);
  }

  const performanceLabel = type === "air-eau" ? "ETAS de la pompe à chaleur (%)" : "SCOP de la pompe à chaleur";
  const performanceHint = type === "air-eau" ? "Éligible à partir de 111 %" : "Éligible à partir de 3,9";

  /** Un formulaire vide n'est pas un refus : il reste a le remplir. */
  const missing = [
    [postal, "le code postal"],
    [surface, "la surface chauffée"],
    [performance, type === "air-eau" ? "l’ETAS" : "le SCOP"],
    [income, "le revenu fiscal du foyer"],
  ].filter(([value]) => !String(value).trim()).map(([, label]) => label);

  return (
    <div className="module-content">
      <div className="module-top">
        <div>
          <p>SERVICE COMMERCIAL</p>
          <h1>Simulateur de prime CEE</h1>
          <span>
            Pompes à chaleur air-eau et air-air, fiches BAR-TH-171 et BAR-TH-129.{" "}
            {bareme ? `${bareme.detail}.` : "Choisissez le barème à appliquer."}{" "}
            {bareme && (
              <button type="button" className="cee-bareme-switch" onClick={() => setBaremeId("")}>
                Changer de barème
              </button>
            )}
          </span>
        </div>
        <button
          type="button"
          className="primary"
          disabled={!bareme || !simulation.result.eligible}
          onClick={() => downloadCeePrimePdf({
            result: simulation.result,
            grid: simulation.grid,
            client: named ? client : null,
            department: simulation.department,
            company,
            toast,
          })}
        >
          <FileDown size={14}/> Éditer la simulation
        </button>
      </div>

      <div className="cee-sim">
        <div className="panel cee-sim-form">
          <div className="panel-head">
            <div>
              <h2>Le chantier</h2>
              <p>Les montants se recalculent à chaque saisie.</p>
            </div>
          </div>
          <div className="cee-sim-client">
            <span className="cee-sim-label">Pour qui est cette simulation ?</span>
            <div className="cee-sim-choice">
              <button
                type="button"
                className={named ? "" : "active"}
                onClick={() => { setTarget("anonyme"); setClient(null); }}
              >
                Sans client
              </button>
              <button type="button" className={named ? "active" : ""} onClick={() => setTarget("client")}>
                Pour un client
              </button>
            </div>
            {named ? (
              <DirectorySearch
                items={clients}
                kind="client"
                value={client?.id ? String(client.id) : ""}
                onChange={pickClient}
                commercials={commercials}
                canAssignCommercial={canAssignCommercial}
                onClientCreated={onClientCreated}
              />
            ) : (
              <p className="cee-sim-anon">
                Simulation anonyme : le PDF ne portera aucun nom. Le code postal reste à saisir à la main.
              </p>
            )}
          </div>
          <div className="cee-sim-fields">
            <div className="cee-sim-choice">
              <button type="button" className={type === "air-eau" ? "active" : ""} onClick={() => setType("air-eau")}>Air-eau</button>
              <button type="button" className={type === "air-air" ? "active" : ""} onClick={() => setType("air-air")}>Air-air</button>
            </div>
            <div className="cee-sim-choice">
              <button type="button" className={housing === "maison" ? "active" : ""} onClick={() => setHousing("maison")}>Maison individuelle</button>
              <button type="button" className={housing === "appartement" ? "active" : ""} onClick={() => setHousing("appartement")}>Appartement</button>
            </div>
            <div className="form-row">
              <label>
                Code postal
                <input value={postal} onChange={e => setPostal(e.target.value)} inputMode="numeric" placeholder="67000" />
              </label>
              <label>
                Surface chauffée (m²)
                <input value={surface} onChange={e => setSurface(e.target.value)} inputMode="decimal" placeholder="110" />
              </label>
            </div>
            <div className="form-row">
              <label>
                {performanceLabel}
                <input value={performance} onChange={e => setPerformance(e.target.value)} inputMode="decimal" placeholder={type === "air-eau" ? "145" : "4,2"} />
                <small>{performanceHint}</small>
              </label>
              <label>
                Personnes au foyer
                <select value={people} onChange={e => setPeople(e.target.value)}>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
            </div>
            <label>
              Revenu fiscal de référence du foyer (€)
              <input value={income} onChange={e => setIncome(e.target.value)} inputMode="numeric" placeholder="38000" />
              <small>
                {simulation.idf ? "Plafonds Île-de-France" : "Plafonds hors Île-de-France"} : très modeste jusqu’à{" "}
                {plain(simulation.caps.tmo)} €, modeste jusqu’à {plain(simulation.caps.mo)} €, intermédiaire jusqu’à{" "}
                {plain(simulation.caps.int)} €.
              </small>
            </label>
            {type === "air-eau" && (
              <label>
                Équipement remplacé
                <select value={replacement} onChange={e => setReplacement(e.target.value)}>
                  {REPLACEMENTS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
                <small>
                  Le Coup de pouce Chauffage ne s’applique qu’au remplacement d’une chaudière charbon, fioul ou gaz.
                </small>
              </label>
            )}
          </div>
        </div>

        <div className="cee-sim-result">
          {result.eligible ? (
            <>
              <div className="panel cee-sim-amount">
                <span>Prime CEE EDF déduite de la facture</span>
                <strong>{euro(result.amount)}</strong>
                <div className="cee-sim-tags">
                  <em>{result.fiche}</em>
                  <em>Zone {result.zone}</em>
                  <em>{CEE_HOUSEHOLD_CATEGORIES.find(item => item.id === result.category)?.label}</em>
                  <em>{result.surfaceBand}</em>
                  <em>{result.performanceLabel}</em>
                  {result.coupDePouce && <em className="bonus">Coup de pouce Chauffage</em>}
                </div>
              </div>
              {simulation.withBonus?.eligible && simulation.without?.eligible && (
                <p className="cee-sim-compare">
                  Avec Coup de pouce <b>{euro(simulation.withBonus.amount)}</b>, sans <b>{euro(simulation.without.amount)}</b>.
                  Remplacer une chaudière charbon, fioul ou gaz multiplie la prime par{" "}
                  {(simulation.withBonus.amount / simulation.without.amount).toFixed(1).replace(".", ",")}.
                </p>
              )}
            </>
          ) : (
            <div className="panel cee-sim-empty">
              <AlertTriangle size={18} />
              <p>{missing.length ? `Renseignez ${frenchList(missing)} pour voir le montant de la prime.` : result.reason}</p>
            </div>
          )}

          {grid.eligible && (
            <div className="panel cee-sim-table">
              <div className="panel-head">
                <div>
                  <h2>Grille complète</h2>
                  <p>
                    {grid.fiche} · zone {grid.zone} ·{" "}
                    {housing === "maison" ? "maison individuelle" : "appartement avec chauffage individuel"} ·{" "}
                    {grid.performanceLabel}
                    {type === "air-eau" ? (simulation.coupDePouce ? " · avec Coup de pouce" : " · hors Coup de pouce") : ""}
                  </p>
                </div>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Surface chauffée</th>
                    {CEE_HOUSEHOLD_CATEGORIES.map(item => <th key={item.id}>{item.label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {grid.rows.map((row, index) => (
                    <tr key={row.label} className={index === grid.activeIndex ? "active" : undefined}>
                      <td>{row.label}</td>
                      {row.amounts.map((amount, i) => <td key={CEE_HOUSEHOLD_CATEGORIES[i].id}>{euro(amount)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <p className="cee-sim-legal">
        Montants indicatifs, sous réserve du respect des critères de la fiche standardisée et de l’admissibilité du
        dossier. Seule une simulation sur le portail MyCEE EDF fait foi. Barème valable jusqu’au 31 décembre 2026 ;
        la Corse et l’outre-mer n’y figurent pas.
      </p>

      {!bareme
        ? <CeeBaremePicker onPick={setBaremeId} />
        : !target && <CeeTargetPicker onPick={setTarget} onBack={() => setBaremeId("")} />}
    </div>
  );
}

/** Nommer la simulation se décide avant la saisie, pas au milieu du formulaire. */
function CeeTargetPicker({ onPick, onBack }) {
  return (
    <div className="backdrop">
      <div className="modal cee-bareme-modal">
        <div className="modal-icon"><UserRound /></div>
        <h2>Pour qui est cette simulation ?</h2>
        <p>Le choix se change ensuite à tout moment dans le formulaire.</p>
        <div className="cee-bareme-list">
          <button type="button" className="cee-bareme-card cee-target-card" onClick={() => onPick("anonyme")}>
            <span className="cee-bareme-logo"><PhoneCall size={20} /></span>
            <span className="cee-bareme-text">
              <b>Sans client</b>
              <small>Pour une simulation au téléphone. Le PDF ne portera aucun nom et le code postal se saisit à la main.</small>
            </span>
          </button>
          <button type="button" className="cee-bareme-card cee-target-card" onClick={() => onPick("client")}>
            <span className="cee-bareme-logo"><UserRound size={20} /></span>
            <span className="cee-bareme-text">
              <b>Pour un client du fichier</b>
              <small>Le PDF porte son nom, son adresse et son numéro de fiche. Le code postal vient de la fiche.</small>
            </span>
          </button>
        </div>
        <button type="button" className="cee-bareme-switch cee-bareme-back" onClick={onBack}>
          Revenir au choix du barème
        </button>
      </div>
    </div>
  );
}

/** Le choix du barème précède la saisie : la fenêtre ne se ferme qu'en choisissant. */
function CeeBaremePicker({ onPick }) {
  return (
    <div className="backdrop">
      <div className="modal cee-bareme-modal">
        <div className="modal-icon"><BadgeEuro /></div>
        <h2>Quel barème appliquer ?</h2>
        <p>
          Les montants sont republiés à chaque période. Choisissez celui qui sera en vigueur à la date du chantier.
        </p>
        <div className="cee-bareme-list">
          {CEE_BAREMES.map(item => {
            const partner = ceeBaremePartner(item);
            return (
              <button
                key={item.id}
                type="button"
                className="cee-bareme-card"
                disabled={!item.ready}
                onClick={() => onPick(item.id)}
              >
                <span className="cee-bareme-logo">
                  {partner?.logo
                    ? <img src={partner.logo} alt={partner.name} />
                    : <b>{partner?.name}</b>}
                </span>
                <span className="cee-bareme-text">
                  <b>{item.period}</b>
                  <small>{item.detail}</small>
                </span>
                <em className={item.ready ? "ready" : undefined}>{item.ready ? "En vigueur" : "À venir"}</em>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
