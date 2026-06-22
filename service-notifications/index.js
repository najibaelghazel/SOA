const express = require('express');
const { Kafka } = require('kafkajs');
const { v4: uuidv4 } = require('uuid');
const { initDb } = require('./db');

const KAFKA_BROKER = process.env.KAFKA_BROKER || 'localhost:9092';
const HTTP_PORT = process.env.HTTP_PORT || '3003';
const SKIP_KAFKA = process.env.SKIP_KAFKA === 'true';

const kafka = SKIP_KAFKA ? null : new Kafka({
  clientId: 'service-notifications',
  brokers: [KAFKA_BROKER]
});

const consumer = kafka ? kafka.consumer({ groupId: 'notifications-group' }) : null;

async function connectWithRetry(retries = 10, delay = 3000) {
  for (let i = 0; i < retries; i++) {
    try {
      await consumer.connect();
      return;
    } catch (err) {
      console.log(`[service-notifications] Kafka not ready, retry ${i + 1}/${retries}...`);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw new Error('Could not connect to Kafka');
}

async function startConsumer(db) {
  await connectWithRetry();
  await consumer.subscribe({ topics: ['reservation.confirmed', 'reservation.cancelled'], fromBeginning: true });
  console.log('[service-notifications] Kafka consumer subscribed');

  await consumer.run({
    eachMessage: async ({ topic, message }) => {
      const payload = JSON.parse(message.value.toString());
      const createdAt = new Date().toISOString();

      if (topic === 'reservation.confirmed') {
        await db.notifications.insert({
          id: uuidv4(),
          type: 'EMAIL_CONFIRMATION',
          to: payload.clientEmail,
          sujet: 'Réservation confirmée',
          corps: `Votre réservation pour le voyage ${payload.voyageId} est confirmée.`,
          lu: false,
          createdAt
        });
        console.log(`[service-notifications] EMAIL_CONFIRMATION for ${payload.clientEmail}`);
      } else if (topic === 'reservation.cancelled') {
        await db.notifications.insert({
          id: uuidv4(),
          type: 'EMAIL_ANNULATION',
          to: payload.clientEmail,
          sujet: 'Réservation annulée',
          corps: `Votre réservation ${payload.reservationId} pour le voyage ${payload.voyageId} a été annulée.`,
          lu: false,
          createdAt
        });
        console.log(`[service-notifications] EMAIL_ANNULATION for ${payload.clientEmail}`);
      }
    }
  });
}

function startRestApi(db) {
  const app = express();
  app.use(express.json());

  app.get('/notifications', async (req, res) => {
    try {
      const docs = await db.notifications.find().exec();
      const notifications = docs.map((doc) => doc.toJSON());
      res.json(notifications);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.listen(HTTP_PORT, () => {
    console.log(`[service-notifications] REST API running on port ${HTTP_PORT}`);
  });
}

async function main() {
  const db = await initDb();
  startRestApi(db);
  if (SKIP_KAFKA) {
    console.log('[service-notifications] Kafka desactive (mode local)');
    return;
  }
  await startConsumer(db);
}

main().catch((err) => {
  console.error('[service-notifications] Startup error:', err);
  process.exit(1);
});
