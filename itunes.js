// Les recherches dans le catalogue d'iTunes, version France. Ce fichier ne dessine rien.
//
// Quatre choses à savoir avant d'y toucher :
//   - iTunes accepte une vingtaine de demandes par minute, pour tous les téléphones d'un même Wi-Fi réunis ;
//   - la réponse arrive sous forme de script (« JSONP »), la méthode prévue par Apple pour les sites :
//     la lecture directe est bloquée par le navigateur pour certaines chansons ;
//   - ne pas ajouter media=music : un iPhone ouvrirait l'app Musique au lieu de recevoir la réponse ;
//   - la recherche par titre cache les chansons aux paroles explicites, la liste d'un artiste les donne.
//
// Une chanson, dans tout le jeu : { numero, titre, artiste, idArtiste, pochette, extrait, lien, censuree }

import { simplifier } from "./chansons.js";
import { creer } from "./affichage.js";

const PATIENCE = 12000; // après ces 12 secondes, on n'attend plus la réponse

// ---------- Les trois demandes ----------

export async function chercherChansons(texte) {
  return lireChansons(await demander("search", { term: nettoyer(texte), entity: "song", limit: 50 }));
}

// Renvoie des artistes : { id, nom, genre }
export async function chercherArtistes(texte) {
  const trouves = await demander("search", { term: nettoyer(texte), entity: "musicArtist", limit: 8 });
  return trouves
    .filter((artiste) => artiste.artistId && artiste.artistName)
    .map((artiste) => ({ id: artiste.artistId, nom: artiste.artistName, genre: artiste.primaryGenreName ?? "" }));
}

// Les chansons les plus connues d'un artiste, 200 au plus.
export async function chansonsDe(artiste) {
  return lireChansons(await demander("lookup", { id: artiste.id, entity: "song", limit: 200 }));
}

// L'adresse de la pochette, à la taille voulue (en pixels).
export function pochette(chanson, cote) {
  return chanson.pochette.replace(/\/\d+x\d+bb/, `/${cote}x${cote}bb`);
}

// L'apostrophe courbe des iPhone et les espaces en trop gênent la recherche.
const nettoyer = (texte) => texte.replace(/[’ʼ`]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();

// ---------- Lire la réponse ----------

const REPRISES = /karaok|tribute|made famous|in the style of|originally performed/i;

// Garde les chansons qu'on peut écouter, sans répéter celles qui sont sur plusieurs albums.
function lireChansons(resultats) {
  const uniques = new Map();
  for (const r of resultats) {
    if (r.kind !== "song" || !r.trackName || !r.artistName || !r.previewUrl) continue;
    const chanson = {
      numero: r.trackId, titre: r.trackName, artiste: r.artistName, idArtiste: r.artistId ?? 0,
      pochette: r.artworkUrl100 ?? "", extrait: r.previewUrl, lien: r.trackViewUrl ?? "",
      censuree: r.trackExplicitness === "cleaned",
    };
    const cle = `${simplifier(chanson.titre)}|${simplifier(chanson.artiste)}`;
    // La version originale passe devant la version censurée.
    if (!uniques.has(cle) || (uniques.get(cle).censuree && !chanson.censuree)) uniques.set(cle, chanson);
  }
  const reprise = (chanson) => REPRISES.test(`${chanson.titre} ${chanson.artiste}`);
  return [...uniques.values()].sort((a, b) => reprise(a) - reprise(b)); // les karaokés à la fin
}

// ---------- Parler à iTunes ----------

const reponses = new Map(); // adresse demandée → sa réponse, pour ne jamais redemander la même chose

function demander(service, parametres) {
  const adresse = `https://itunes.apple.com/${service}?${new URLSearchParams({ ...parametres, country: "FR" })}`;
  if (!reponses.has(adresse)) {
    const reponse = appeler(adresse);
    reponses.set(adresse, reponse);
    reponse.catch(() => reponses.delete(adresse)); // un échec, lui, pourra être réessayé
  }
  return reponses.get(adresse);
}

// iTunes répond par un script qui appelle la fonction dont on lui donne le nom. Ce nom dépend seulement de la
// demande : deux amis qui cherchent la même chose ouvrent la même adresse, qu'Apple garde en mémoire.
function appeler(adresse) {
  return new Promise((suite, echec) => {
    const nom = `itunes${[...adresse].reduce((total, lettre) => (total * 31 + lettre.codePointAt(0)) % 1e9, 7)}`;
    const script = creer("script", { src: `${adresse}&callback=${nom}` });
    const finir = () => {
      clearTimeout(minuteur);
      script.remove();
      window[nom] = () => {}; // une réponse en retard ne doit rien casser
    };
    const rater = () => {
      finir();
      echec(new Error("iTunes n'a pas répondu"));
    };
    const minuteur = setTimeout(rater, PATIENCE);
    window[nom] = (reponse) => {
      if (!Array.isArray(reponse?.results)) return rater();
      finir();
      suite(reponse.results);
    };
    script.onerror = rater;
    script.onload = rater; // sans effet si la fonction a été appelée, ce qui arrive juste avant
    document.head.append(script);
  });
}
