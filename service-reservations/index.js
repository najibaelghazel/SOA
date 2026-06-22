const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { initDb, docToReservation } = require('./db');
const { connectProducer, publishConfirmed, publishCancelled } = require('./kafka');

const PROTO_PATH = process.env.PROTO_PATH || path.join(__dirname, '..', 'proto', 'reservations.proto');
const GRPC_PORT = process.env.GRPC_PORT || '50052';

const VALID_STATUSES = ['PENDING', 'CONFIRMED', 'CANCELLED'];

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true
});

const reservationsProto = grpc.loadPackageDefinition(packageDefinition).reservations;

let db;

async function createReservation(call, callback) {
  try {
    const { voyage_id, client_nom, client_email, nb_personnes, statut } = call.request;
    if (!voyage_id || !client_nom || !client_email || !nb_personnes) {
      return callback({ code: grpc.status.INVALID_ARGUMENT, message: 'Missing required fields' });
    }
    const status = statut || 'PENDING';
    if (!VALID_STATUSES.includes(status)) {
      return callback({ code: grpc.status.INVALID_ARGUMENT, message: 'Invalid statut' });
    }
    const id = uuidv4();
    const date_reservation = new Date().toISOString();
    const doc = await db.reservations.insert({
      id,
      voyage_id,
      client_nom,
      client_email,
      nb_personnes,
      statut: status,
      date_reservation
    });
    const reservation = docToReservation(doc);
    if (status === 'CONFIRMED') {
      await publishConfirmed(reservation);
    }
    callback(null, reservation);
  } catch (err) {
    callback({ code: grpc.status.INTERNAL, message: err.message });
  }
}

async function getReservation(call, callback) {
  try {
    const { id } = call.request;
    if (!id) {
      return callback({ code: grpc.status.INVALID_ARGUMENT, message: 'id is required' });
    }
    const doc = await db.reservations.findOne(id).exec();
    if (!doc) {
      return callback({ code: grpc.status.NOT_FOUND, message: `Reservation ${id} not found` });
    }
    callback(null, docToReservation(doc));
  } catch (err) {
    callback({ code: grpc.status.INTERNAL, message: err.message });
  }
}

async function listReservations(call, callback) {
  try {
    const docs = await db.reservations.find().exec();
    callback(null, { reservations: docs.map(docToReservation) });
  } catch (err) {
    callback({ code: grpc.status.INTERNAL, message: err.message });
  }
}

async function updateReservationStatus(call, callback) {
  try {
    const { id, statut } = call.request;
    if (!id || !statut) {
      return callback({ code: grpc.status.INVALID_ARGUMENT, message: 'id and statut are required' });
    }
    if (!VALID_STATUSES.includes(statut)) {
      return callback({ code: grpc.status.INVALID_ARGUMENT, message: 'Invalid statut' });
    }
    const doc = await db.reservations.findOne(id).exec();
    if (!doc) {
      return callback({ code: grpc.status.NOT_FOUND, message: `Reservation ${id} not found` });
    }
    await doc.patch({ statut });
    const updated = await db.reservations.findOne(id).exec();
    const reservation = docToReservation(updated);
    if (statut === 'CONFIRMED') {
      await publishConfirmed(reservation);
    }
    callback(null, reservation);
  } catch (err) {
    callback({ code: grpc.status.INTERNAL, message: err.message });
  }
}

async function cancelReservation(call, callback) {
  try {
    const { id } = call.request;
    if (!id) {
      return callback({ code: grpc.status.INVALID_ARGUMENT, message: 'id is required' });
    }
    const doc = await db.reservations.findOne(id).exec();
    if (!doc) {
      return callback({ code: grpc.status.NOT_FOUND, message: `Reservation ${id} not found` });
    }
    if (doc.statut === 'CANCELLED') {
      return callback({ code: grpc.status.FAILED_PRECONDITION, message: 'Reservation already cancelled' });
    }
    await doc.patch({ statut: 'CANCELLED' });
    const reservation = docToReservation(await db.reservations.findOne(id).exec());
    await publishCancelled(reservation);
    callback(null, { success: true, message: `Reservation ${id} cancelled` });
  } catch (err) {
    callback({ code: grpc.status.INTERNAL, message: err.message });
  }
}

async function main() {
  db = await initDb();
  await connectProducer();

  const server = new grpc.Server();
  server.addService(reservationsProto.ReservationsService.service, {
    CreateReservation: createReservation,
    GetReservation: getReservation,
    ListReservations: listReservations,
    UpdateReservationStatus: updateReservationStatus,
    CancelReservation: cancelReservation
  });

  server.bindAsync(`0.0.0.0:${GRPC_PORT}`, grpc.ServerCredentials.createInsecure(), (err, port) => {
    if (err) {
      console.error('[service-reservations] Failed to start:', err);
      process.exit(1);
    }
    server.start();
    console.log(`[service-reservations] gRPC server running on port ${port}`);
  });
}

main().catch((err) => {
  console.error('[service-reservations] Startup error:', err);
  process.exit(1);
});
