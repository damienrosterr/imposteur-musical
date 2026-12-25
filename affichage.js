// Petits outils d'affichage, partagés par tous les écrans.

// Empêche un « : », un « ! » ou un « ? » de se retrouver seul en début de ligne.
export function typo(texte) {
  return texte.replace(/ ([:;?!»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
}

// Fabrique un élément de page. Exemple : creer("p", { class: "aide" }, "Bonjour")
// Le contenu est toujours du texte simple : un pseudo bizarre ne peut pas casser la page.
export function creer(balise, attributs = {}, ...contenu) {
  const element = document.createElement(balise);
  for (const [nom, valeur] of Object.entries(attributs)) element.setAttribute(nom, valeur);
  element.append(...contenu);
  return element;
}

// Le pseudo d'un joueur, écrit au feutre sur un ruban de sa couleur.
export function ruban(joueur) {
  return creer("span", { class: "ruban", "data-couleur": joueur.couleur }, joueur.pseudo);
}

// Un code de salle dans ses quatre vitrines lumineuses.
export function vitrines(code) {
  return Array.from({ length: 4 }, (_, i) => creer("span", { class: "vitrine", "aria-hidden": "true" }, code[i] ?? ""));
}

// Pour les gestes qu'on pourrait regretter : le premier appui pose la question, le deuxième agit.
export function confirmer(bouton, question, action) {
  const texte = bouton.textContent;
  let questionPosee = 0;
  let minuteur;

  function reposer() {
    clearTimeout(minuteur);
    questionPosee = 0;
    bouton.textContent = texte;
    bouton.classList.remove("a-confirmer");
  }

  bouton.addEventListener("click", () => {
    if (questionPosee === 0) {
      questionPosee = Date.now();
      bouton.textContent = typo(question);
      bouton.classList.add("a-confirmer");
      minuteur = setTimeout(reposer, 4000);
    } else if (Date.now() - questionPosee > 350) { // un double appui nerveux ne compte pas pour un oui
      reposer();
      action();
    }
  });
}
