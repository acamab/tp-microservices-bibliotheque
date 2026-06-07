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
        db = client.db("bibliotheque_livres");
        console.log("Livre Service connecté à MongoDB [Port 3001]");

      
        app.get("/livres", async (req, res) => {
            try {
                const livres = await db.collection("livres").find({}).toArray();
                res.status(200).json(livres);
            } catch (err) { res.status(500).json(err); }
        });

        
        app.get("/livres/disponibles", async (req, res) => {
            try {
                const livres = await db.collection("livres").find({ disponible: true }).toArray();
                res.status(200).json(livres);
            } catch (err) { res.status(500).json(err); }
        });

        app.get("/livres/:id", async (req, res) => {
            try {
                const id = parseInt(req.params.id);
                const livre = await db.collection("livres").findOne({ id });
                if (!livre) return res.status(404).json({ message: "Livre introuvable" });
                res.status(200).json(livre);
            } catch (err) { res.status(500).json(err); }
        });

     
        app.post("/livres", async (req, res) => {
            try {
                const livres = await db.collection("livres").find({}).toArray();
                const nouveauLivre = {
                    id: livres.length > 0 ? Math.max(...livres.map((l) => l.id)) + 1 : 1,
                    ...req.body,
                    disponible: true,
                };
                await db.collection("livres").insertOne(nouveauLivre);
                res.status(201).json(nouveauLivre);
            } catch (err) { res.status(500).json(err); }
        });


        app.put("/livres/:id", async (req, res) => {
            try {
                const id = parseInt(req.params.id);
                const result = await db.collection("livres").replaceOne({ id }, { id, ...req.body });
                if (result.matchedCount === 0) return res.status(404).json({ message: "Livre introuvable" });
                res.status(200).json({ message: "Livre modifié avec succès" });
            } catch (err) { res.status(500).json(err); }
        });
        app.patch("/livres/:id/disponibilite", async (req, res) => {
            try {
                const id = parseInt(req.params.id);
                const { disponible } = req.body;
                const result = await db.collection("livres").updateOne({ id }, { $set: { disponible } });
                if (result.matchedCount === 0) return res.status(404).json({ message: "Livre introuvable" });
                res.status(200).json({ message: "Disponibilité mise à jour" });
            } catch (err) { res.status(500).json(err); }
        });
        app.delete("/livres/:id", async (req, res) => {
            try {
                const id = parseInt(req.params.id);
                const result = await db.collection("livres").deleteOne({ id });
                if (result.deletedCount === 0) return res.status(404).json({ message: "Livre introuvable" });
                res.status(200).json({ message: "Livre supprimé" });
            } catch (err) { res.status(500).json(err); }
        });

        app.listen(3001, () => console.log("Livre Service démarré sur le port 3001"));
    } catch (err) { console.error("Erreur :", err); }
}
startServer();