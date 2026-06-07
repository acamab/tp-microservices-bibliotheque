const express = require("express");
const { MongoClient } = require("mongodb");

const app = express();
app.use(express.json());

const MONGO_URL = process.env.MONGO_URL || 'mongodb://127.0.0.1:27017';
let db;

async function startServer() {
    try {
        const client = new MongoClient(MONGO_URL);
        await client.connect();
        db = client.db("bibliotheque_membres");
        console.log("Membre Service connecté à MongoDB [Port 3002]");
        app.get("/membres", async (req, res) => {
            try {
                const membres = await db.collection("membres").find({}).toArray();
                res.status(200).json(membres);
            } catch (err) { res.status(500).json(err); }
        });

        app.get("/membres/:id", async (req, res) => {
            try {
                const id = parseInt(req.params.id);
                const membre = await db.collection("membres").findOne({ id });
                if (!membre) return res.status(404).json({ message: "Membre introuvable" });
                res.status(200).json(membre);
            } catch (err) { res.status(500).json(err); }
        });

      
        app.post("/membres", async (req, res) => {
            try {
                const { nom, email } = req.body;
                const emailExistant = await db.collection("membres").findOne({ email });
                if (emailExistant) return res.status(400).json({ message: "Email déjà utilisé" });

                const membres = await db.collection("membres").find({}).toArray();
                const nouveauMembre = {
                    id: membres.length > 0 ? Math.max(...membres.map((m) => m.id)) + 1 : 1,
                    nom,
                    email,
                    actif: true
                };
                await db.collection("membres").insertOne(nouveauMembre);
                res.status(201).json(nouveauMembre);
            } catch (err) { res.status(500).json(err); }
        });

    
        app.put("/membres/:id", async (req, res) => {
            try {
                const id = parseInt(req.params.id);
                const result = await db.collection("membres").replaceOne({ id }, { id, ...req.body });
                if (result.matchedCount === 0) return res.status(404).json({ message: "Membre introuvable" });
                res.status(200).json({ message: "Membre modifié" });
            } catch (err) { res.status(500).json(err); }
        });

        app.patch("/membres/:id/statut", async (req, res) => {
            try {
                const id = parseInt(req.params.id);
                const { actif } = req.body;
                const result = await db.collection("membres").updateOne({ id }, { $set: { actif } });
                if (result.matchedCount === 0) return res.status(404).json({ message: "Membre introuvable" });
                res.status(200).json({ message: "Statut modifié" });
            } catch (err) { res.status(500).json(err); }
        });

     
        app.delete("/membres/:id", async (req, res) => {
            try {
                const id = parseInt(req.params.id);
                const result = await db.collection("membres").deleteOne({ id });
                if (result.deletedCount === 0) return res.status(404).json({ message: "Membre introuvable" });
                res.status(200).json({ message: "Membre supprimé" });
            } catch (err) { res.status(500).json(err); }
        });

        app.listen(3002, () => console.log("Membre Service démarré sur le port 3002"));
    } catch (err) { console.error("Erreur :", err); }
}
startServer();