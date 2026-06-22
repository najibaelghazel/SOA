const { createRxDatabase } = require('rxdb');
const { getRxStorageMemory } = require('rxdb/plugins/storage-memory');

const notificationSchema = {
  version: 0,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id: { type: 'string', maxLength: 100 },
    type: { type: 'string', maxLength: 50 },
    to: { type: 'string' },
    sujet: { type: 'string' },
    corps: { type: 'string' },
    lu: { type: 'boolean' },
    createdAt: { type: 'string' }
  },
  required: ['id', 'type', 'to', 'sujet', 'corps', 'lu', 'createdAt']
};

async function initDb() {
  const db = await createRxDatabase({
    name: 'notificationsdb',
    storage: getRxStorageMemory(),
    ignoreDuplicate: true
  });
  await db.addCollections({ notifications: { schema: notificationSchema } });
  return db;
}

module.exports = { initDb };
