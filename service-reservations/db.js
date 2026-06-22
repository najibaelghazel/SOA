const { createRxDatabase } = require('rxdb');
const { getRxStorageMemory } = require('rxdb/plugins/storage-memory');

const reservationSchema = {
  version: 0,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id: { type: 'string', maxLength: 100 },
    voyage_id: { type: 'string', maxLength: 100 },
    client_nom: { type: 'string' },
    client_email: { type: 'string' },
    nb_personnes: { type: 'number' },
    statut: { type: 'string', maxLength: 20 },
    date_reservation: { type: 'string' }
  },
  required: ['id', 'voyage_id', 'client_nom', 'client_email', 'nb_personnes', 'statut', 'date_reservation']
};

async function initDb() {
  const db = await createRxDatabase({
    name: 'reservationsdb',
    storage: getRxStorageMemory(),
    ignoreDuplicate: true
  });
  await db.addCollections({ reservations: { schema: reservationSchema } });
  return db;
}

function docToReservation(doc) {
  const data = doc.toJSON();
  return {
    id: data.id,
    voyage_id: data.voyage_id,
    client_nom: data.client_nom,
    client_email: data.client_email,
    nb_personnes: data.nb_personnes,
    statut: data.statut,
    date_reservation: data.date_reservation
  };
}

module.exports = { initDb, docToReservation };
