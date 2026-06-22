const fs = require('fs');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'voyages.json');
let memoryStore = null;

function load() {
  if (memoryStore) return memoryStore;
  if (fs.existsSync(DB_PATH)) {
    memoryStore = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  } else {
    memoryStore = [];
  }
  return memoryStore;
}

function save(voyages) {
  memoryStore = voyages;
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(voyages, null, 2));
  } catch (err) {
    console.warn('[service-voyages] Persistance fichier impossible, donnees en memoire');
  }
}

function initDb() {
  console.log('[service-voyages] Mode local JSON (better-sqlite3 indisponible)');

  return {
    prepare(sql) {
      return {
        get(...args) {
          const voyages = load();
          if (sql.includes('COUNT(*)')) return { count: voyages.length };
          if (sql.includes('WHERE id = ?')) return voyages.find((v) => v.id === args[0]) || undefined;
          return undefined;
        },
        all() {
          return [...load()].sort((a, b) => a.date_depart.localeCompare(b.date_depart));
        },
        run(...args) {
          const voyages = load();
          const normalized = sql.replace(/\s+/g, ' ').trim().toUpperCase();
          if (normalized.startsWith('INSERT')) {
            const [id, destination, type, prix, date_depart, date_retour, places_disponibles, description] = args;
            voyages.push({ id, destination, type, prix, date_depart, date_retour, places_disponibles, description });
            save(voyages);
            return { changes: 1 };
          }
          if (normalized.startsWith('UPDATE')) {
            const id = args[args.length - 1];
            const idx = voyages.findIndex((v) => v.id === id);
            if (idx === -1) return { changes: 0 };
            const [destination, type, prix, date_depart, date_retour, places_disponibles, description] = args;
            voyages[idx] = { id, destination, type, prix, date_depart, date_retour, places_disponibles, description };
            save(voyages);
            return { changes: 1 };
          }
          if (normalized.startsWith('DELETE')) {
            const id = args[0];
            const filtered = voyages.filter((v) => v.id !== id);
            const changes = voyages.length - filtered.length;
            save(filtered);
            return { changes };
          }
          return { changes: 0 };
        }
      };
    },
    transaction(fn) {
      return (items) => fn(items);
    }
  };
}

module.exports = { initDb };
