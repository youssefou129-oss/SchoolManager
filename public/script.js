
function afficherMessage(section) {
    alert(section + ' sera développé dans une prochaine étape.');
}

// Navigation entre l'accueil, les élèves et les enseignants

function ouvrirSection(section) {
    document.getElementById('accueil').hidden = true;
    document.getElementById('eleves').hidden = section !== 'eleves';
    document.getElementById('enseignants').hidden = section !== 'enseignants';
    document.getElementById('classes').hidden = section !== 'classes';

    if (section === 'eleves') {
        chargerEleves();
    } else if (section === 'enseignants') {
        chargerEnseignants();
    } else if (section === 'classes') {
        chargerClasses();
    }
}

function retourAccueil() {
    document.getElementById('eleves').hidden = true;
    document.getElementById('enseignants').hidden = true;
    document.getElementById('classes').hidden = true;
    document.getElementById('accueil').hidden = false;
}


// ==================================================
// GESTION DES ELEVES
// ==================================================

let eleveEnModification = null;

async function chargerEleves() {
    const liste = document.getElementById('listeEleves');
    const message = document.getElementById('messageEleve');

    liste.replaceChildren();

    try {
       const recherche = document.getElementById('rechercheEleve').value.trim();

const response = await fetch(
    '/api/eleves?recherche=' + encodeURIComponent(recherche)
);
        if (!response.ok) {
            throw new Error('Erreur de chargement des élèves.');
        }

        const eleves = await response.json();

        eleves.forEach(eleve => {
            const ligne = document.createElement('tr');

            [
                eleve.id,
                eleve.nom,
                eleve.prenom,
                String(eleve.date_naissance).slice(0, 10),
                eleve.classe
            ].forEach(valeur => {
                const cellule = document.createElement('td');
                cellule.textContent = valeur ?? '';
                ligne.appendChild(cellule);
            });

            const celluleAction = document.createElement('td');

            const boutonModifier = document.createElement('button');
            boutonModifier.textContent = 'Modifier';
            boutonModifier.type = 'button';

            boutonModifier.addEventListener('click', async () => {
    eleveEnModification = eleve.id;

    document.getElementById('nom').value = eleve.nom;
    document.getElementById('prenom').value = eleve.prenom;
    document.getElementById('dateNaissance').value =
        String(eleve.date_naissance).slice(0, 10);

    // Charger les classes avant de sélectionner celle de l'élève
    await chargerClassesDansFormulaireEleve();

    const selectClasse = document.getElementById('classeEleve');

    if (eleve.classe_id) {
        selectClasse.value = String(eleve.classe_id);
    } else {
        // Pour les anciens élèves qui n'ont pas encore de classe_id
        const optionExistante = Array.from(selectClasse.options).find(
            option => option.textContent === eleve.classe
        );

        selectClasse.value = optionExistante ? optionExistante.value : '';
    }

    document.querySelector('#formEleve button[type="submit"]')
        .textContent = 'Enregistrer les modifications';

    document.getElementById('messageEleve').textContent =
        'Modification de ' + eleve.nom;
});

            const boutonSupprimer = document.createElement('button');
            boutonSupprimer.textContent = 'Supprimer';
            boutonSupprimer.type = 'button';

            boutonSupprimer.addEventListener('click', async () => {
                if (!confirm('Voulez-vous supprimer cet élève ?')) return;

                try {
                    const resultat = await fetch(
                        `/api/eleves/${eleve.id}`,
                        { method: 'DELETE' }
                    );

                    const data = await resultat.json();

                    if (!resultat.ok) {
                        throw new Error(data.message || 'Erreur de suppression.');
                    }

                    if (eleveEnModification === eleve.id) {
                        reinitialiserFormulaireEleve();
                    }

                    message.textContent = data.message;
                    await chargerEleves();
                } catch (error) {
                    message.textContent = error.message;
                }
            });

            celluleAction.append(
                boutonModifier,
                document.createTextNode(' '),
                boutonSupprimer
            );

            ligne.appendChild(celluleAction);
            liste.appendChild(ligne);
        });

        if (eleves.length === 0) {
            message.textContent = 'Aucun élève enregistré.';
        }
    } catch (error) {
        message.textContent = error.message;
    }
}

function reinitialiserFormulaireEleve() {
    document.getElementById('formEleve').reset();
    eleveEnModification = null;

    document.querySelector('#formEleve button[type="submit"]')
        .textContent = "Ajouter l'élève";
}

document.getElementById('formEleve').addEventListener(
    'submit',
    async function(event) {
        event.preventDefault();

        const message = document.getElementById('messageEleve');

        const eleve = {
    nom: document.getElementById('nom').value.trim(),
    prenom: document.getElementById('prenom').value.trim(),
    dateNaissance: document.getElementById('dateNaissance').value,
    classe_id: document.getElementById('classeEleve').value
};

        const modeModification = eleveEnModification !== null;

        try {
            const response = await fetch(
                modeModification
                    ? `/api/eleves/${eleveEnModification}`
                    : '/api/eleves',
                {
                    method: modeModification ? 'PUT' : 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(eleve)
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Erreur lors de l’opération.');
            }

            reinitialiserFormulaireEleve();
            message.textContent = data.message || 'Opération réussie.';
            await chargerEleves();
        } catch (error) {
            message.textContent = error.message;
        }
    }
);

// ==================================================
// GESTION DES ENSEIGNANTS
// ==================================================

let enseignantEnModification = null;

async function chargerEnseignants() {
    const liste = document.getElementById('listeEnseignants');
    const message = document.getElementById('messageEnseignant');

    liste.replaceChildren();

    try {
        const response = await fetch('/api/enseignants');

        if (!response.ok) {
            throw new Error('Erreur de chargement des enseignants.');
        }

        const enseignants = await response.json();

        enseignants.forEach(enseignant => {
            const ligne = document.createElement('tr');

            [
                enseignant.id,
                enseignant.nom,
                enseignant.prenom,
                enseignant.email,
                enseignant.telephone,
                enseignant.specialite
            ].forEach(valeur => {
                const cellule = document.createElement('td');
                cellule.textContent = valeur ?? '';
                ligne.appendChild(cellule);
            });

            const celluleAction = document.createElement('td');

            // Bouton Modifier
            const boutonModifier = document.createElement('button');
            boutonModifier.type = 'button';
            boutonModifier.textContent = 'Modifier';

            boutonModifier.addEventListener('click', () => {
                enseignantEnModification = enseignant.id;

                document.getElementById('nomEnseignant').value =
                    enseignant.nom;
                document.getElementById('prenomEnseignant').value =
                    enseignant.prenom;
                document.getElementById('emailEnseignant').value =
                    enseignant.email || '';
                document.getElementById('telephoneEnseignant').value =
                    enseignant.telephone || '';
                document.getElementById('specialiteEnseignant').value =
                    enseignant.specialite || '';

                document.querySelector(
                    '#formEnseignant button[type="submit"]'
                ).textContent = 'Enregistrer les modifications';

                message.textContent =
                    'Modification de ' + enseignant.nom + ' ' + enseignant.prenom;
            });

            // Bouton Supprimer
            const boutonSupprimer = document.createElement('button');
            boutonSupprimer.type = 'button';
            boutonSupprimer.textContent = 'Supprimer';

            boutonSupprimer.addEventListener('click', async () => {
                if (!confirm('Voulez-vous supprimer cet enseignant ?')) return;

                try {
                    const resultat = await fetch(
                        `/api/enseignants/${enseignant.id}`,
                        { method: 'DELETE' }
                    );

                    const data = await resultat.json();

                    if (!resultat.ok) {
                        throw new Error(data.message || 'Erreur de suppression.');
                    }

                    if (enseignantEnModification === enseignant.id) {
                        reinitialiserFormulaireEnseignant();
                    }

                    message.textContent = data.message;
                    await chargerEnseignants();
                } catch (error) {
                    message.textContent = error.message;
                }
            });

            celluleAction.append(
                boutonModifier,
                document.createTextNode(' '),
                boutonSupprimer
            );

            ligne.appendChild(celluleAction);
            liste.appendChild(ligne);
        });

        if (enseignants.length === 0) {
            message.textContent = 'Aucun enseignant enregistré.';
        }
    } catch (error) {
        message.textContent = error.message;
    }
}

function reinitialiserFormulaireEnseignant() {
    document.getElementById('formEnseignant').reset();
    enseignantEnModification = null;

    document.querySelector(
        '#formEnseignant button[type="submit"]'
    ).textContent = "Ajouter l'enseignant";
}

document.getElementById('formEnseignant').addEventListener(
    'submit',
    async function(event) {
        event.preventDefault();

        const message = document.getElementById('messageEnseignant');

       const enseignant = {
    nom: document.getElementById('nomEnseignant').value.trim(),
    prenom: document.getElementById('prenomEnseignant').value.trim(),
    email: document.getElementById('emailEnseignant').value.trim(),
    telephone: document.getElementById('telephoneEnseignant').value.trim(),
    specialite: document.getElementById('specialiteEnseignant').value.trim(),
    classe_id: document.getElementById('classeEnseignant').value
};

        const modeModification = enseignantEnModification !== null;

        try {
            const response = await fetch(
                modeModification
                    ? `/api/enseignants/${enseignantEnModification}`
                    : '/api/enseignants',
                {
                    method: modeModification ? 'PUT' : 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(enseignant)
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Erreur lors de l’opération.');
            }

            reinitialiserFormulaireEnseignant();
            message.textContent = data.message || 'Opération réussie.';
            await chargerEnseignants();
        } catch (error) {
            message.textContent = error.message;
        }
    }
);

// Vérifier la connexion au serveur
fetch('/api/test')
    .then(response => response.json())
    .then(data => console.log(data.message))
    .catch(error => console.error('Erreur :', error.message));

/* Recherche des élèves */
const champRecherche = document.getElementById('rechercheEleve');
const boutonReinitialiser = document.getElementById('btnReinitialiserRecherche');

if (champRecherche && boutonReinitialiser) {
    champRecherche.addEventListener('input', () => {
        chargerEleves();
    });

    boutonReinitialiser.addEventListener('click', () => {
        champRecherche.value = '';
        chargerEleves();
    });
}

/* ==================================================
   GESTION DES CLASSES
   ================================================== */

let classeEnModification = null;

// Afficher les classes
async function chargerClasses() {
    const liste = document.getElementById('listeClasses');
    const message = document.getElementById('messageClasse');

    liste.replaceChildren();

    try {
        const response = await fetch('/api/classes');
        const classes = await response.json();

        if (!response.ok) {
            throw new Error(
                classes.message || 'Erreur de chargement des classes.'
            );
        }

        classes.forEach(classe => {
            const ligne = document.createElement('tr');

            [
                classe.id,
                classe.nom,
                classe.niveau,
                classe.annee_scolaire
            ].forEach(valeur => {
                const cellule = document.createElement('td');
                cellule.textContent = valeur ?? '';
                ligne.appendChild(cellule);
            });

            const celluleAction = document.createElement('td');

            // Bouton Modifier
            const boutonModifier = document.createElement('button');
            boutonModifier.type = 'button';
            boutonModifier.textContent = 'Modifier';

            boutonModifier.addEventListener('click', () => {
                classeEnModification = classe.id;

                document.getElementById('nomClasse').value = classe.nom;
                document.getElementById('niveauClasse').value = classe.niveau;
                document.getElementById('anneeScolaire').value =
                    classe.annee_scolaire;

                document.querySelector(
                    '#formClasse button[type="submit"]'
                ).textContent = 'Enregistrer les modifications';

                message.textContent = 'Modification de ' + classe.nom;
            });

            // Bouton Supprimer
            const boutonSupprimer = document.createElement('button');
            boutonSupprimer.type = 'button';
            boutonSupprimer.textContent = 'Supprimer';

            boutonSupprimer.addEventListener('click', async () => {
                if (!confirm('Voulez-vous supprimer cette classe ?')) {
                    return;
                }

                try {
                    const response = await fetch(
                        `/api/classes/${classe.id}`,
                        { method: 'DELETE' }
                    );

                    const data = await response.json();

                    if (!response.ok) {
                        throw new Error(
                            data.message || 'Erreur de suppression.'
                        );
                    }

                    if (classeEnModification === classe.id) {
                        reinitialiserFormulaireClasse();
                    }

                    message.textContent = data.message;
                    await chargerClasses();
                } catch (error) {
                    message.textContent = error.message;
                }
            });

            celluleAction.append(
                boutonModifier,
                document.createTextNode(' '),
                boutonSupprimer
            );

            ligne.appendChild(celluleAction);
            liste.appendChild(ligne);
        });

        if (classes.length === 0) {
            message.textContent = 'Aucune classe enregistrée.';
        } else {
            message.textContent = '';
        }
    } catch (error) {
        message.textContent = error.message;
    }
}

// Réinitialiser le formulaire
function reinitialiserFormulaireClasse() {
    document.getElementById('formClasse').reset();
    classeEnModification = null;

    document.querySelector(
        '#formClasse button[type="submit"]'
    ).textContent = 'Ajouter la classe';
}

// Ajouter ou modifier une classe
document.getElementById('formClasse').addEventListener(
    'submit',
    async function(event) {
        event.preventDefault();

        const message = document.getElementById('messageClasse');

        const classe = {
            nom: document.getElementById('nomClasse').value.trim(),
            niveau: document.getElementById('niveauClasse').value.trim(),
            annee_scolaire:
                document.getElementById('anneeScolaire').value.trim()
        };

        const modeModification = classeEnModification !== null;

        try {
            const response = await fetch(
                modeModification
                    ? `/api/classes/${classeEnModification}`
                    : '/api/classes',
                {
                    method: modeModification ? 'PUT' : 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(classe)
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || 'Erreur lors de l’opération.'
                );
            }

            reinitialiserFormulaireClasse();
            message.textContent =
                data.message || 'Opération réussie.';

            await chargerClasses();
        } catch (error) {
            message.textContent = error.message;
        }
    }
);
/* Charger les classes dans le formulaire des élèves */
async function chargerClassesDansFormulaireEleve() {
    const selectClasse = document.getElementById('classeEleve');

    try {
        const response = await fetch('/api/classes');
        const classes = await response.json();

        if (!response.ok) {
            throw new Error('Impossible de charger les classes.');
        }

        selectClasse.replaceChildren();

        const optionInitiale = document.createElement('option');
        optionInitiale.value = '';
        optionInitiale.textContent = 'Choisir une classe';
        selectClasse.appendChild(optionInitiale);

        classes.forEach(classe => {
            const option = document.createElement('option');
            option.value = classe.id;
            option.textContent = classe.nom;
            selectClasse.appendChild(option);
        });
    } catch (error) {
        console.error('Erreur de chargement des classes :', error);
    }
}
/* Charger les classes dans le formulaire des enseignants */
async function chargerClassesDansFormulaireEnseignant() {
    const selectClasse = document.getElementById('classeEnseignant');

    try {
        const response = await fetch('/api/classes');
        const classes = await response.json();

        if (!response.ok) {
            throw new Error('Impossible de charger les classes.');
        }

        selectClasse.replaceChildren();

        const optionInitiale = document.createElement('option');
        optionInitiale.value = '';
        optionInitiale.textContent = 'Choisir une classe';
        selectClasse.appendChild(optionInitiale);

        classes.forEach(classe => {
            const option = document.createElement('option');
            option.value = classe.id;
            option.textContent = classe.nom;
            selectClasse.appendChild(option);
        });
    } catch (error) {
        console.error('Erreur de chargement des classes des enseignants :', error);
    }
}
/* Charger les classes au démarrage de la page */
document.addEventListener('DOMContentLoaded', () => {
    chargerClassesDansFormulaireEleve();
    chargerClassesDansFormulaireEnseignant();
});

/* ===== GESTION DE L'AJOUT DES CLASSES ===== */

const formulaireClasse = document.getElementById('formClasse');

if (formulaireClasse) {
    formulaireClasse.addEventListener('submit', async function (event) {
        event.preventDefault();

        const nom = document.getElementById('nomClasse').value.trim();
        const niveau = document.getElementById('niveauClasse').value;
        const anneeScolaire = document
            .getElementById('anneeScolaireClasse')
            .value.trim();

        const message = document.getElementById('messageClasse');

        try {
            const reponse = await fetch('/api/classes', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    nom,
                    niveau,
                    anneeScolaire
                })
            });

            const resultat = await reponse.json();

            if (!reponse.ok) {
                throw new Error(
                    resultat.message || "Impossible d'ajouter la classe."
                );
            }

            message.textContent = 'Classe ajoutée avec succès !';
            message.style.color = 'green';

            formulaireClasse.reset();

            // Actualiser la liste des classes
            if (typeof chargerClasses === 'function') {
                await chargerClasses();
            }

        } catch (erreur) {
            console.error('Erreur ajout classe :', erreur);
            message.textContent = erreur.message;
            message.style.color = 'red';
        }
    });
}
/* ===== STATISTIQUES DU TABLEAU DE BORD ===== */

async function chargerStatistiques() {
    try {
        const reponse = await fetch('/api/statistiques');

        if (!reponse.ok) {
            throw new Error('Impossible de charger les statistiques.');
        }

        const stats = await reponse.json();

        document.getElementById('statTotalEleves').textContent =
            stats.totalEleves;

        document.getElementById('statTotalEnseignants').textContent =
            stats.totalEnseignants;

        document.getElementById('statTotalClasses').textContent =
            stats.totalClasses;

    } catch (erreur) {
        console.error('Erreur statistiques :', erreur);
    }
}

chargerStatistiques();