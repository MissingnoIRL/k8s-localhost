import express from 'express';
import cors from 'cors'; // Pour autoriser ton front à parler avec ton back
import pkg from 'pg'; // Le module PostgreSQL moderne
import { cache } from './cache.js';

const { Pool } = pkg;
const app = express();
const PORT = 8888;

// Connexion à PostgreSQL
const pool = new Pool({
  host: "postgres",
  user: "admin",
  password: "secret",
  database: "exampledb",
  port: 5432
});

// Middleware
app.use(cors());
app.use(express.static('public'));
app.use(express.json());

// Enregistrer un ticket
app.post('/save-ticket', async (req, res) => {
  const { title, comment } = req.body;

  try {
    const result = await pool.query(
      `INSERT INTO ma_table (titre, description)
       VALUES ($1, $2)
       RETURNING id, titre, description`,
      [title, comment]
    );

    const ticket = result.rows[0];

    // 🧹 On invalide le cache des tickets
    try {
      await cache.del('tickets');
      console.log('🧹 Cache "tickets" invalidé après création');
    } catch (err) {
      console.error('Erreur lors de la suppression du cache "tickets" :', err.message);
    }

    return res.status(201).json({
      message: 'Ticket créé avec succès',
      ticket
    });
  } catch (err) {
    console.error('Erreur /save-ticket :', err);
    return res
      .status(500)
      .json({ error: 'Erreur serveur lors de la création du ticket' });
  }
});


// Récupérer TOUS les tickets
app.get('/tickets', async (req, res) => {
  try {
    // 1️⃣ Tentative de lecture dans le cache
    let cached = null;
    try {
      cached = await cache.get('tickets');
    } catch (err) {
      console.error('Erreur Memcached (get):', err.message);
      // On ne renvoie pas d'erreur au client, on retombera sur la DB
    }

    if (cached) {
      console.log('⚡ Tickets trouvés dans le cache Memcached');

      // cached peut être une string (JSON) ou un objet selon ce qu'on a stocké
      let tickets;
      try {
        tickets = typeof cached === 'string' ? JSON.parse(cached) : cached;
      } catch (err) {
        console.error('Erreur JSON.parse sur le cache "tickets":', err.message);
        tickets = []; // on évite de crash, on retombera sur la DB au prochain appel
      }

      return res.json(tickets);
    }

    console.log('🐢 Cache vide, lecture des tickets en base PostgreSQL...');

    // 2️⃣ Lecture DB
    const result = await pool.query(
      'SELECT id, titre, description FROM ma_table ORDER BY id'
    );
    const tickets = result.rows;

    // 3️⃣ Écriture dans le cache
    try {
      await cache.set('tickets', JSON.stringify(tickets));
      console.log('💾 Tickets enregistrés dans le cache Memcached');
    } catch (err) {
      console.error('Erreur Memcached (set):', err.message);
      // pareil, on n'empêche pas la réponse au client
    }

    return res.json(tickets);
  } catch (err) {
    console.error('Erreur /tickets :', err);
    return res
      .status(500)
      .json({ error: 'Erreur serveur lors de la récupération des tickets' });
  }
});


// Supprimer un ticket par son ID
app.delete('/delete-ticket/:id', async (req, res) => {
  const { id } = req.params;

  try {
    // Suppression en base
    const result = await pool.query('DELETE FROM ma_table WHERE id = $1', [id]);

    if (result.rowCount === 0) {
      console.warn(`⚠️ Aucun ticket trouvé avec l'id ${id}`);
      return res.status(404).json({ error: 'Ticket non trouvé' });
    }

    // Invalidation du cache
    try {
      await cache.del('tickets');
      console.log(`🧹 Cache "tickets" invalidé après suppression du ticket ${id}`);
    } catch (err) {
      console.error('Erreur lors de la suppression du cache "tickets" :', err.message);
      // On ne bloque pas la suppression pour un problème de cache
    }

    return res.status(200).json({ message: 'Ticket supprimé avec succès' });
  } catch (err) {
    console.error('Erreur lors de la suppression du ticket :', err);
    return res.status(500).json({
      error: 'Erreur serveur lors de la suppression du ticket'
    });
  }
});

// Démarrage du serveur
app.listen(PORT, () => console.log(`🚀 Serveur actif sur http://localhost:${PORT}`));