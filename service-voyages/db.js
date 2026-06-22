const path = require('path');

const SEED_DATA = [
  ['v1', 'Paris', 'vol', 299.99, '2026-07-01', '2026-07-08', 50, 'Vol direct Paris - découverte de la ville lumière'],
  ['v2', 'Tokyo', 'vol', 899.99, '2026-08-15', '2026-08-25', 30, 'Vol aller-retour Tokyo avec escale'],
  ['v3', 'Barcelone', 'hôtel', 450.00, '2026-06-20', '2026-06-27', 20, 'Hôtel 4 étoiles centre-ville Barcelone'],
  ['v4', 'New York', 'vol', 749.99, '2026-09-10', '2026-09-20', 40, 'Vol New York - Big Apple experience'],
  ['v5', 'Marrakech', 'hôtel', 320.00, '2026-07-15', '2026-07-22', 25, 'Riad traditionnel avec piscine à Marrakech'],
  ['v6', 'Londres', 'vol', 189.99, '2026-08-01', '2026-08-05', 60, 'Vol low-cost Londres week-end'],
  ['v7', 'Bali', 'hôtel', 680.00, '2026-10-01', '2026-10-14', 15, 'Resort balinais face à la mer'],
  ['v8', 'Rome', 'vol', 249.99, '2026-07-20', '2026-07-27', 35, 'Vol Rome - art et gastronomie italienne']
];

function initDb() {
  if (process.env.USE_JSON_DB === 'true') {
    return require('./db-json').initDb();
  }
  try {
    require.resolve('better-sqlite3');
    return require('./db-sqlite').initDb();
  } catch {
    return require('./db-json').initDb();
  }
}

function seedDb(db) {
  const count = db.prepare('SELECT COUNT(*) as count FROM voyages').get();
  if (count.count > 0) return;

  const insert = db.prepare(`
    INSERT INTO voyages (id, destination, type, prix, date_depart, date_retour, places_disponibles, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertMany = db.transaction((items) => {
    for (const v of items) insert.run(...v);
  });
  insertMany(SEED_DATA);
  console.log(`[service-voyages] Seeded ${SEED_DATA.length} voyages`);
}

function rowToVoyage(row) {
  if (!row) return null;
  return {
    id: row.id,
    destination: row.destination,
    type: row.type,
    prix: row.prix,
    date_depart: row.date_depart,
    date_retour: row.date_retour,
    places_disponibles: row.places_disponibles,
    description: row.description || ''
  };
}

module.exports = { initDb, seedDb, rowToVoyage };
