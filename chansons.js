// Les règles du choix des chansons : valider la sienne, en changer, reconnaître deux fois le même morceau.
// Une fois l'écoute lancée, plus personne ne peut en changer.
// Ce fichier ne dessine rien. Les chansons validées sont dans la base, à l'adresse salles/CODE/manche/chansons :
//
//   numéro du joueur → titre, artiste, pochette, extrait, lien   (voir itunes.js)

import { transformer } from "./base.js";
import { moi } from "./joueur.js";

// ---------- Valider ----------

// Valide ma chanson. Renvoie false si un autre joueur a déjà ce morceau : on ne dit jamais lequel.
export async function validerChanson(code, numeroManche, { titre, artiste, pochette, extrait, lien }) {
  const mienne = { titre, artiste, pochette, extrait, lien };
  let prise = false;
  await transformer(`salles/${code}/manche`, (manche) => {
    prise = false;
    if (!manche) return null; // pas encore reçue, ou partie arrêtée à l'instant
    if (manche.numero !== numeroManche || manche.ecoute) return undefined; // l'hôte vient de passer à la suite
    prise = Object.entries(manche.chansons ?? {}).some(([id, autre]) => id !== moi.id && memeMorceau(autre, mienne));
    return prise ? undefined : { ...manche, chansons: { ...manche.chansons, [moi.id]: mienne } };
  });
  return !prise;
}

// Rend sa chanson pour en choisir une autre : on n'est plus « Prêt », et le morceau redevient libre.
export function rendreChanson(code) {
  return transformer(`salles/${code}/manche`, (manche) => {
    if (!manche) return null;
    return manche.ecoute ? undefined : { ...manche, chansons: { ...manche.chansons, [moi.id]: null } };
  });
}

// La chanson validée par un joueur, ou null s'il cherche encore.
export function chansonDe(salle, id) {
  return salle.manche.chansons?.[id] ?? null;
}

// ---------- Comparer ----------

// « L'Été indien (Live) » donne « l ete indien live » : ni accent, ni majuscule, ni ponctuation.
export function simplifier(texte) {
  const simple = texte.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/œ/g, "oe").replace(/æ/g, "ae")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return simple || texte.trim(); // un titre fait seulement de signes, comme « ??? »
}

// Vrai si tous les mots du texte sont dans le titre ou dans le nom de l'artiste.
export function correspond(chanson, texte) {
  const ou = simplifier(`${chanson.titre} ${chanson.artiste}`);
  return simplifier(texte).split(" ").every((mot) => ou.includes(mot));
}

// Le même morceau existe en plusieurs versions : « Get Lucky (feat. Pharrell Williams) », « Get Lucky - Radio Edit »…
// On compare donc le titre sans ses précisions, et il suffit d'un artiste en commun.
export function memeMorceau(a, b) {
  const artistes = artistesDe(b);
  return titreNu(a) === titreNu(b) && artistesDe(a).some((artiste) => artistes.includes(artiste));
}

function titreNu({ titre }) {
  const nu = titre.replace(/\([^)]*\)|\[[^\]]*\]/g, " ").replace(/\s[-–]\s.*$/, "");
  return simplifier(nu) || simplifier(titre); // un titre tout entier entre parenthèses
}

function artistesDe({ artiste }) {
  return artiste.split(/[,&/+]| (?:et|and|x|avec|with|feat\.?|featuring|vs\.?) /i).map(simplifier).filter(Boolean);
}
