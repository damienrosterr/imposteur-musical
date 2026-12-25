// Qui joue dans cet onglet : son numéro, son pseudo et la salle où il se trouve.
// C'est gardé par onglet (sessionStorage) : recharger la page retrouve le même joueur,
// ouvrir un nouvel onglet en crée un autre. Pratique pour tester seul à plusieurs onglets.

const TIROIR = "imposteur-musical";

export function nouveauNumero() {
  const hasard = crypto.getRandomValues(new Uint8Array(10));
  return "j" + Array.from(hasard, (n) => (n % 36).toString(36)).join("");
}

function lireFiche() {
  try {
    return JSON.parse(sessionStorage.getItem(TIROIR));
  } catch {
    return null;
  }
}

const ficheNeuve = () => ({ onglet: nouveauNumero(), id: nouveauNumero(), pseudo: "", salle: null });

// La fiche du joueur. Les autres fichiers la lisent, mais ne la changent que par « retenir ».
//   onglet   le numéro de cet onglet, à lui seul
//   id       le numéro du joueur dans la salle : il peut passer d'un onglet à un autre (voir reprendrePlace)
//   pseudo   le dernier pseudo écrit
//   salle    le code de la salle où il se trouve, ou null
export const moi = lireFiche() ?? ficheNeuve();

export function retenir(changements) {
  Object.assign(moi, changements);
  try {
    sessionStorage.setItem(TIROIR, JSON.stringify(moi));
  } catch {
    // Mémoire de l'onglet bloquée : on joue quand même, mais recharger la page fera perdre la place.
  }
}

// À appeler au démarrage. « Dupliquer l'onglet » recopie aussi la fiche, et les deux onglets seraient
// alors le même joueur. On demande donc aux autres onglets du navigateur si l'un d'eux porte déjà ce
// numéro : s'il répond, on repart ici avec une fiche neuve. Sans réponse, on garde la sienne.
export async function verifierIdentite() {
  if ("BroadcastChannel" in window) {
    const canal = new BroadcastChannel("imposteur-musical");
    const dejaPris = await new Promise((suite) => {
      canal.onmessage = ({ data }) => { if (data === `présent ${moi.onglet}`) suite(true); };
      canal.postMessage(`qui est ${moi.onglet} ?`);
      setTimeout(() => suite(false), 250);
    });
    if (dejaPris) Object.assign(moi, ficheNeuve());
    canal.onmessage = ({ data }) => {
      if (data === `qui est ${moi.onglet} ?`) canal.postMessage(`présent ${moi.onglet}`);
    };
  }
  retenir({}); // range la fiche, neuve ou non
}
