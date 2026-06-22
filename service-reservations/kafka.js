const { Kafka } = require('kafkajs');

const KAFKA_BROKER = process.env.KAFKA_BROKER || 'localhost:9092';
const SKIP_KAFKA = process.env.SKIP_KAFKA === 'true';

let producer = null;
let kafkaEnabled = false;

if (!SKIP_KAFKA) {
  const kafka = new Kafka({
    clientId: 'service-reservations',
    brokers: [KAFKA_BROKER]
  });
  producer = kafka.producer();
}

async function connectProducer(retries = 10, delay = 3000) {
  if (SKIP_KAFKA) {
    console.log('[service-reservations] Kafka desactive (mode local)');
    return;
  }
  for (let i = 0; i < retries; i++) {
    try {
      await producer.connect();
      kafkaEnabled = true;
      console.log('[service-reservations] Kafka producer connected');
      return;
    } catch (err) {
      console.log(`[service-reservations] Kafka not ready, retry ${i + 1}/${retries}...`);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  console.warn('[service-reservations] Kafka indisponible - reservations OK, notifications desactivees');
}

async function publishConfirmed(reservation) {
  if (!kafkaEnabled || !producer) return;
  await producer.send({
    topic: 'reservation.confirmed',
    messages: [{
      value: JSON.stringify({
        reservationId: reservation.id,
        voyageId: reservation.voyage_id,
        clientNom: reservation.client_nom,
        clientEmail: reservation.client_email,
        nbPersonnes: reservation.nb_personnes,
        dateReservation: reservation.date_reservation
      })
    }]
  });
  console.log(`[service-reservations] Published reservation.confirmed for ${reservation.id}`);
}

async function publishCancelled(reservation) {
  if (!kafkaEnabled || !producer) return;
  await producer.send({
    topic: 'reservation.cancelled',
    messages: [{
      value: JSON.stringify({
        reservationId: reservation.id,
        clientEmail: reservation.client_email,
        voyageId: reservation.voyage_id
      })
    }]
  });
  console.log(`[service-reservations] Published reservation.cancelled for ${reservation.id}`);
}

module.exports = { connectProducer, publishConfirmed, publishCancelled };
