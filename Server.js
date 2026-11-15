require('dotenv').config();

console.log('ADMIN_USERNAME chargé :', !!process.env.ADMIN_USERNAME);
console.log('ADMIN_PASSWORD_HASH chargé :', !!process.env.ADMIN_PASSWORD_HASH);
console.log('JWT_SECRET chargé :', !!process.env.JWT_SECRET);

const express = require('express');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');

const app = express();
const PORT = process.env.PORT || 3000;
console.log('Toutes les variables MYSQL :',
    Object.keys(process.env).filter(k => k.startsWith('MYSQL'))
);
app.use(cookieParser());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
// Connexion à MySQL
const db = mysql.createPool({
    host: process.env.MYSQLHOST,
    port: Number(process.env.MYSQLPORT || 3306),
    user: process.env.MYSQLUSER,
    password: process.env.MYSQLPASSWORD,
    database: process.env.MYSQLDATABASE,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
console.log('MYSQLHOST présent :', !!process.env.MYSQLHOST);
console.log('MYSQLPORT présent :', !!process.env.MYSQLPORT);
console.log('MYSQLUSER présent :', !!process.env.MYSQLUSER);
console.log('MYSQLPASSWORD présent :', !!process.env.MYSQLPASSWORD);
console.log('MYSQLDATABASE présent :', !!process.env.MYSQLDATABASE);

// ===== CONNEXION ADMINISTRATEUR =====

// Connexion
app.post('/api/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (
            username !== process.env.ADMIN_USERNAME ||
            typeof password !== 'string' ||
            !await bcrypt.compare(
                password,
                process.env.ADMIN_PASSWORD_HASH
            )
        ) {
            return res.status(401).json({
                message: 'Identifiant ou mot de passe incorrect.'
            });
        }

        const token = jwt.sign(
            { username },
            process.env.JWT_SECRET,
            { expiresIn: '8h' }
        );

        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 8 * 60 * 60 * 1000
        });

        res.json({ message: 'Connexion réussie.' });

    } catch (error) {
        console.error('Erreur de connexion :', error);
        res.status(500).json({
            message: 'Erreur lors de la connexion.'
        });
    }
});

// Déconnexion
app.post('/api/logout', (req, res) => {
    res.clearCookie('token', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict'
    });

    res.json({ message: 'Déconnexion réussie.' });
});

// Vérifier la connexion
function verifierConnexion(req, res, next) {
    const token = req.cookies.token;

    if (!token) {
        return res.status(401).json({
            message: 'Veuillez vous connecter.'
        });
    }

    try {
        req.admin = jwt.verify(token, process.env.JWT_SECRET);
        next();
    } catch (error) {
        return res.status(401).json({
            message: 'Session expirée. Veuillez vous reconnecter.'
        });
    }
}

// Vérifier la session actuelle
app.get('/api/session', verifierConnexion, (req, res) => {
    res.json({
        authenticated: true,
        username: req.admin.username
    });
});

// Protéger les routes API suivantes
app.use('/api', verifierConnexion);

// Vérifier la connexion à MySQL
app.get('/api/test', async (req, res) => {
    try {
        await db.query('SELECT 1');
        res.json({ message: 'Connexion MySQL réussie !' });
    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: 'Erreur de connexion à MySQL.'
        });
    }
});

// Afficher tous les élèves

/* Afficher et rechercher les élèves */

app.get('/api/eleves', async (req, res) => {
    try {
        const recherche = (req.query.recherche || '').trim();

        let sql = 'SELECT * FROM eleves';
        let valeurs = [];

        if (recherche !== '') {
            sql += ' WHERE nom LIKE ? OR prenom LIKE ?';
            valeurs = [`%${recherche}%`, `%${recherche}%`];
        }

        sql += ' ORDER BY id DESC';

        const [eleves] = await db.execute(sql, valeurs);

        res.json(eleves);
    } catch (error) {
        console.error('Erreur de récupération des élèves :', error);
        res.status(500).json({
            message: 'Impossible de récupérer les élèves.'
        });
    }
});



// Ajouter un élève
app.post('/api/eleves', async (req, res) => {
    try {
        const { nom, prenom, dateNaissance, classe_id } = req.body;
        console.log('Données reçues :', req.body);
console.log('classe_id reçu :', classe_id);

        if (
            typeof nom !== 'string' || !nom.trim() ||
            typeof prenom !== 'string' || !prenom.trim() ||
            typeof dateNaissance !== 'string' ||
            !/^\d{4}-\d{2}-\d{2}$/.test(dateNaissance) ||
            !Number.isInteger(Number(classe_id)) ||
Number(classe_id) <= 0
        ) {
            return res.status(400).json({
                message: 'Veuillez remplir correctement tous les champs.'
            });
        }

        const [classes] = await db.execute(
            'SELECT id, nom FROM classes WHERE id = ?',
            [Number(classe_id)]
        );

        if (classes.length === 0) {
            return res.status(400).json({
                message: 'La classe sélectionnée n’existe pas.'
            });
        }

        const nomClasse = classes[0].nom;

        const [result] = await db.execute(
            `INSERT INTO eleves
            (nom, prenom, date_naissance, classe, classe_id)
            VALUES (?, ?, ?, ?, ?)`,
            [
                nom.trim(),
                prenom.trim(),
                dateNaissance,
                nomClasse,
                Number(classe_id)
            ]
        );

        res.status(201).json({
            message: 'Élève ajouté avec succès.',
            id: result.insertId,
            nom: nom.trim(),
            prenom: prenom.trim(),
            date_naissance: dateNaissance,
            classe: nomClasse,
            classe_id: Number(classe_id)
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Erreur lors de l'ajout de l'élève."
        });
    }
});

// Supprimer un élève
app.delete('/api/eleves/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: 'Identifiant invalide.'
            });
        }

        const [result] = await db.execute(
            'DELETE FROM eleves WHERE id = ?',
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Élève introuvable.'
            });
        }

        res.json({ message: 'Élève supprimé avec succès.' });
    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: 'Erreur lors de la suppression.'
        });
    }
});

// Démarrer le serveur après vérification de MySQL
async function demarrerServeur() {
    try {
        await db.query('SELECT 1');

        app.listen(PORT, '0.0.0.0', () => {
    console.log(`SchoolManager disponible sur le port ${PORT}`);
    console.log('Connexion MySQL réussie.');
});
    } catch (error) {
        console.error('Impossible de se connecter à MySQL :', error.message);
        process.exit(1);
    }
}
app.put('/api/eleves/:id', async (req, res) => {
    try {
        const { nom, prenom, dateNaissance, classe_id } = req.body;
        const id = Number(req.params.id);
        const idClasse = Number(classe_id);
        console.log('Données de modification :', req.body);
console.log('classe_id reçu :', classe_id);

        if (
            !Number.isInteger(id) || id <= 0 ||
            typeof nom !== 'string' || !nom.trim() ||
            typeof prenom !== 'string' || !prenom.trim() ||
            typeof dateNaissance !== 'string' ||
            !/^\d{4}-\d{2}-\d{2}$/.test(dateNaissance) ||
            !Number.isInteger(idClasse) || idClasse <= 0
        ) {
            return res.status(400).json({
                message: 'Veuillez remplir correctement tous les champs.'
            });
        }

        const [classes] = await db.execute(
            'SELECT id, nom FROM classes WHERE id = ?',
            [idClasse]
        );

        if (classes.length === 0) {
            return res.status(400).json({
                message: 'La classe sélectionnée n’existe pas.'
            });
        }

        const [result] = await db.execute(
            `UPDATE eleves
             SET nom = ?, prenom = ?, date_naissance = ?,
                 classe = ?, classe_id = ?
             WHERE id = ?`,
            [
                nom.trim(),
                prenom.trim(),
                dateNaissance,
                classes[0].nom,
                idClasse,
                id
            ]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Élève introuvable.'
            });
        }

        res.json({
            message: 'Élève modifié avec succès.',
            id,
            nom: nom.trim(),
            prenom: prenom.trim(),
            date_naissance: dateNaissance,
            classe: classes[0].nom,
            classe_id: idClasse
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Erreur lors de la modification de l'élève."
        });
    }
});

/* ===== GESTION DES ENSEIGNANTS ===== */

// Afficher tous les enseignants avec leur classe
app.get('/api/enseignants', async (req, res) => {
    try {
        const [enseignants] = await db.query(`
            SELECT 
                enseignants.*,
                classes.nom AS classe
            FROM enseignants
            LEFT JOIN classes
                ON enseignants.classe_id = classes.id
            ORDER BY enseignants.id DESC
        `);

        res.json(enseignants);
    } catch (error) {
        console.error('Erreur lors du chargement des enseignants :', error);
        res.status(500).json({
            message: 'Erreur lors du chargement des enseignants.'
        });
    }
});

// Ajouter un enseignant
app.post('/api/enseignants', async (req, res) => {
    try {
        const {
            nom,
            prenom,
            email,
            telephone,
            specialite,
            classe_id
        } = req.body;

        if (
            typeof nom !== 'string' || !nom.trim() ||
            typeof prenom !== 'string' || !prenom.trim()
        ) {
            return res.status(400).json({
                message: 'Le nom et le prénom sont obligatoires.'
            });
        }

        if (!classe_id) {
            return res.status(400).json({
                message: 'Veuillez choisir une classe.'
            });
        }

        const [classes] = await db.query(
            'SELECT id FROM classes WHERE id = ?',
            [classe_id]
        );

        if (classes.length === 0) {
            return res.status(400).json({
                message: 'La classe sélectionnée est introuvable.'
            });
        }

        const [result] = await db.query(
            `INSERT INTO enseignants
             (nom, prenom, email, telephone, specialite, classe_id)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
                nom.trim(),
                prenom.trim(),
                email?.trim() || null,
                telephone?.trim() || null,
                specialite?.trim() || null,
                classe_id
            ]
        );

        res.status(201).json({
            message: 'Enseignant ajouté avec succès.',
            id: result.insertId
        });
    } catch (error) {
        console.error("Erreur lors de l'ajout de l'enseignant :", error);
        res.status(500).json({
            message: "Erreur lors de l'ajout de l'enseignant."
        });
    }
});

// Modifier un enseignant
app.put('/api/enseignants/:id', async (req, res) => {
    try {
        const {
            nom,
            prenom,
            email,
            telephone,
            specialite,
            classe_id
        } = req.body;

        if (
            typeof nom !== 'string' || !nom.trim() ||
            typeof prenom !== 'string' || !prenom.trim()
        ) {
            return res.status(400).json({
                message: 'Le nom et le prénom sont obligatoires.'
            });
        }

        if (!classe_id) {
            return res.status(400).json({
                message: 'Veuillez choisir une classe.'
            });
        }

        const [classes] = await db.query(
            'SELECT id FROM classes WHERE id = ?',
            [classe_id]
        );

        if (classes.length === 0) {
            return res.status(400).json({
                message: 'La classe sélectionnée est introuvable.'
            });
        }

        const [result] = await db.query(
            `UPDATE enseignants
             SET nom = ?, prenom = ?, email = ?,
                 telephone = ?, specialite = ?, classe_id = ?
             WHERE id = ?`,
            [
                nom.trim(),
                prenom.trim(),
                email?.trim() || null,
                telephone?.trim() || null,
                specialite?.trim() || null,
                classe_id,
                req.params.id
            ]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Enseignant introuvable.'
            });
        }

        res.json({
            message: 'Enseignant modifié avec succès.'
        });
    } catch (error) {
        console.error('Erreur lors de la modification :', error);
        res.status(500).json({
            message: "Erreur lors de la modification de l'enseignant."
        });
    }
});

/* ===== GESTION DES ENSEIGNANTS ===== */


// Supprimer un enseignant
app.delete('/api/enseignants/:id', async (req, res) => {
    try {
        const [result] = await db.query(
            'DELETE FROM enseignants WHERE id = ?',
            [req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Enseignant introuvable.'
            });
        }

        res.json({
            message: 'Enseignant supprimé avec succès.'
        });
    } catch (error) {
        console.error('Erreur lors de la suppression :', error);
        res.status(500).json({
            message: "Erreur lors de la suppression de l'enseignant."
        });
    }
});


/* ===== GESTION DES CLASSES ===== */

// Afficher toutes les classes
app.get('/api/classes', async (req, res) => {
    try {
        const [classes] = await db.query(
            'SELECT * FROM classes ORDER BY id DESC'
        );
        res.json(classes);
    } catch (erreur) {
        console.error(erreur);
        res.status(500).json({
            message: 'Impossible de récupérer les classes.'
        });
    }
});

// Ajouter une classe
app.post('/api/classes', async (req, res) => {
    try {
        const { nom, niveau, anneeScolaire } = req.body;

        if (!nom || !niveau || !anneeScolaire) {
            return res.status(400).json({
                message: 'Tous les champs sont obligatoires.'
            });
        }

        const [resultat] = await db.query(
            `INSERT INTO classes (nom, niveau, annee_scolaire)
             VALUES (?, ?, ?)`,
            [nom, niveau, anneeScolaire]
        );

        res.status(201).json({
            message: 'Classe ajoutée avec succès.',
            id: resultat.insertId,
            nom,
            niveau,
            annee_scolaire: anneeScolaire
        });
    } catch (erreur) {
        console.error(erreur);
        res.status(500).json({
            message: "Impossible d'ajouter la classe."
        });
    }
});

// Modifier une classe
app.put('/api/classes/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { nom, niveau, anneeScolaire } = req.body;

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: 'Identifiant invalide.'
            });
        }

        if (!nom || !niveau || !anneeScolaire) {
            return res.status(400).json({
                message: 'Tous les champs sont obligatoires.'
            });
        }

        const [resultat] = await db.query(
            `UPDATE classes
             SET nom = ?, niveau = ?, annee_scolaire = ?
             WHERE id = ?`,
            [nom, niveau, anneeScolaire, id]
        );

        if (resultat.affectedRows === 0) {
            return res.status(404).json({
                message: 'Classe introuvable.'
            });
        }

        res.json({
            message: 'Classe modifiée avec succès.'
        });
    } catch (erreur) {
        console.error(erreur);
        res.status(500).json({
            message: 'Impossible de modifier la classe.'
        });
    }
});

// Supprimer une classe
app.delete('/api/classes/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: 'Identifiant invalide.'
            });
        }

        const [resultat] = await db.query(
            'DELETE FROM classes WHERE id = ?',
            [id]
        );

        if (resultat.affectedRows === 0) {
            return res.status(404).json({
                message: 'Classe introuvable.'
            });
        }

        res.json({
            message: 'Classe supprimée avec succès.'
        });
    } catch (erreur) {
        console.error(erreur);
        res.status(500).json({
            message: 'Impossible de supprimer la classe.'
        });
    }
});

/* ===== TABLEAU DE BORD : STATISTIQUES ===== */

app.get('/api/statistiques', async (req, res) => {
    try {
        const [eleves] = await db.query(
            'SELECT COUNT(*) AS total FROM eleves'
        );

        const [enseignants] = await db.query(
            'SELECT COUNT(*) AS total FROM enseignants'
        );

        const [classes] = await db.query(
            'SELECT COUNT(*) AS total FROM classes'
        );

        res.json({
            totalEleves: eleves[0].total,
            totalEnseignants: enseignants[0].total,
            totalClasses: classes[0].total
        });

    } catch (error) {
  console.error('Impossible de se connecter à MySQL :', {
    message: error.message,
    code: error.code,
    errno: error.errno,
    sqlState: error.sqlState
});
    process.exit(1);
}
});


demarrerServeur();

