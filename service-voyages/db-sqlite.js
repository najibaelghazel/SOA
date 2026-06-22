const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'voyages.db');

function initDb() {
  const db = new Database(DB_PATH);
  db.exec(`
    CREATE TABLE IF NOT EXISTS voyages (
      id TEXT PRIMARY KEY,
      destination TEXT NOT NULL,
      type TEXT NOT NULL,
      prix REAL NOT NULL,
      date_depart TEXT NOT NULL,
      date_retour TEXT NOT NULL,
      places_disponibles INTEGER NOT NULL,
      description TEXT
    )
  `);
  return db;
}

module.exports = { initDb };
