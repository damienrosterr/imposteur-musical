// Petits outils d'affichage, partagés par tous les écrans.

// Empêche un « : », un « ! » ou un « ? » de se retrouver seul en début de ligne.
export function typo(texte) {
  return texte.replace(/ ([:;?!»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
}

// « Max », « Max et Zoé », « Max, Zoé et Léa ».
export function enumerer(joueurs) {
  const noms = joueurs.map((joueur) => joueur.pseudo);
  const dernier = noms.pop();
  return noms.length > 0 ? `${noms.join(", ")} et ${dernier}` : dernier;
}

// Fabrique un élément de page. Exemple : creer("p", { class: "aide" }, "Bonjour")
// Le contenu est toujours du texte simple : un pseudo bizarre ne peut pas casser la page.
export function creer(balise, attributs = {}, ...contenu) {
  const element = document.createElement(balise);
  for (const [nom, valeur] of Object.entries(attributs)) element.setAttribute(nom, valeur);
  element.append(...contenu);
  return element;
}

// Une adresse venue d'ailleurs (iTunes, un autre joueur) ne passe que si c'est une vraie adresse de page ou d'image.
export function adresseSure(adresse) {
  return /^https:\/\//.test(adresse) ? adresse : "";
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
