const express = require("express");
const { MongoClient } = require("mongodb");
const axios = require("axios");

const app = express();
app.use(express.json());

const MONGO_URL = process.env.MONGO_URL || 'mongodb://127.0.0.1:27017';
const LIVRE_SERVICE = process.env.LIVRE_SERVICE || 'http://localhost:3001';
const MEMBRE_SERVICE = process.env.MEMBRE_SERVICE || 'http://localhost:3002';
let db;

async function startServer() {
    try {
        const client = new MongoClient(MONGO_URL);
        await client.connect();
        db = client.db("bibliotheque_emprunts");
        console.log("Emprunt Service connecté à MongoDB [Port 3003]");
        app.get("/emprunts", async (req, res) => {
            try {
                const emprunts = await db.collection("emprunts").find({}).toArray();
                res.status(200).json(emprunts);
            } catch (err) { res.status(500).json(err); }
        });
        app.get("/emprunts/en-cours", async (req, res) => {
            try {
                const emprunts = await db.collection("emprunts").find({ retourne: false }).toArray();
                res.status(200).json(emprunts);
            } catch (err) { res.status(500).json(err); }
        });

       
        app.get("/emprunts/membre/:idMembre", async (req, res) => {
            try {
                const idMembre = parseInt(req.params.idMembre);
                const emprunts = await db.collection("emprunts").find({ idMembre }).toArray();
                res.status(200).json(emprunts);
            } catch (err) { res.status(500).json(err); }
        });
        app.post("/emprunts", async (req, res) => {
            const { idMembre, idLivre } = req.body;
            try {
                let membre;
                try {
                    const responseMembre = await axios.get(`${MEMBRE_SERVICE}/membres/${idMembre}`);
                    membre = responseMembre.data;
                } catch (e) {
                    return res.status(404).json({ message: "Membre inexistant" });
                }
                if (!membre.actif) return res.status(400).json({ message: "Membre inactif" });

                let livre;
                try {
                    const responseLivre = await axios.get(`${LIVRE_SERVICE}/livres/${idLivre}`);
                    livre = responseLivre.data;
                } catch (e) {
                    return res.status(404).json({ message: "Livre inexistant" });
                }
                if (!livre.disponible) return res.status(400).json({ message: "Livre non disponible" });

                const emprunts = await db.collection("emprunts").find({}).toArray();
                const nouvelEmprunt = {
                    id: emprunts.length > 0 ? Math.max(...emprunts.map((e) => e.id)) + 1 : 1,
                    idMembre,
                    idLivre,
                    nomMembre: membre.nom,
                    titreLivre: livre.titre,
                    dateEmprunt: new Date().toISOString(),
                    dateRetour: null,
                    retourne: false
                };

                await db.collection("emprunts").insertOne(nouvelEmprunt);
                await axios.patch(`${LIVRE_SERVICE}/livres/${idLivre}/disponibilite`, { disponible: false });

                res.status(201).json(nouvelEmprunt);
            } catch (err) { res.status(500).json({ error: err.message }); }
        });
        app.patch("/emprunts/:id/retour", async (req, res) => {
            try {
                const id = parseInt(req.params.id);
                const emprunt = await db.collection("emprunts").findOne({ id });

                if (!emprunt) return res.status(404).json({ message: "Emprunt introuvable" });
                if (emprunt.retourne) return res.status(400).json({ message: "Livre déjà retourné" });

                await db.collection("emprunts").updateOne(
                    { id },
                    { $set: { retourne: true, dateRetour: new Date().toISOString() } }
                );

                await axios.patch(`${LIVRE_SERVICE}/livres/${emprunt.idLivre}/disponibilite`, { disponible: true });

                res.status(200).json({ message: "Livre retourné avec succès" });
            } catch (err) { res.status(500).json({ error: err.message }); }
        });
        app.delete("/emprunts/:id", async (req, res) => {
            try {
                const id = parseInt(req.params.id);
                const result = await db.collection("emprunts").deleteOne({ id });
                if (result.deletedCount === 0) return res.status(404).json({ message: "Emprunt introuvable" });
                res.status(200).json({ message: "Emprunt supprimé" });
            } catch (err) { res.status(500).json(err); }
        });

        app.listen(3003, () => console.log("Emprunt Service démarré sur le port 3003"));
    } catch (err) { console.error("Erreur :", err); }
}
startServer();