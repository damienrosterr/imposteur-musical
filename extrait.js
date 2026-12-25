// Joue l'extrait d'une chanson, un seul à la fois, pour choisir la sienne. L'écoute tous ensemble (étape 5)
// aura son propre lecteur. L'extrait n'est jamais enregistré : Apple autorise seulement à l'écouter.

const son = new Audio();
son.preload = "none";
son.volume = 0.5; // les voisins ne doivent rien entendre. Sans effet sur iPhone, où seuls les boutons règlent le son

let adresse = "";
let etat = "arret"; // « arret », « charge », « joue » ou « panne »
let prevenir = () => {};

// « suite » reçoit l'état et la part déjà jouée (de 0 à 1), à chaque changement.
export function suivreExtrait(suite) {
  prevenir = suite;
}

function changer(nouvelEtat = etat) {
  etat = nouvelEtat;
  prevenir(etat, son.duration > 0 ? son.currentTime / son.duration : 0);
}

export function jouer(nouvelleAdresse) {
  if (nouvelleAdresse !== adresse) {
    adresse = nouvelleAdresse;
    son.src = adresse;
  }
  changer("charge");
  son.play().catch((erreur) => {
    if (erreur.name !== "AbortError") changer("panne"); // AbortError : arrêté avant d'avoir commencé
  });
}

export function arreter() {
  son.pause();
}

son.addEventListener("playing", () => changer("joue"));
son.addEventListener("waiting", () => changer("charge"));
son.addEventListener("pause", () => changer("arret")); // arrivé au bout, l'extrait se met aussi en pause
son.addEventListener("timeupdate", () => changer());
son.addEventListener("error", () => {
  adresse = ""; // pour repartir de zéro au prochain essai
  changer("panne");
});

// Téléphone verrouillé, ou passage sur Apple Music : on se tait.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) arreter();
});
