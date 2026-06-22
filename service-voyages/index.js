const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { initDb, seedDb, rowToVoyage } = require('./db');

const PROTO_PATH = process.env.PROTO_PATH || path.join(__dirname, '..', 'proto', 'voyages.proto');
const GRPC_PORT = process.env.GRPC_PORT || '50051';

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true
});

const voyagesProto = grpc.loadPackageDefinition(packageDefinition).voyages;
const db = initDb();
seedDb(db);

function getVoyage(call, callback) {
  const { id } = call.request;
  if (!id) {
    return callback({ code: grpc.status.INVALID_ARGUMENT, message: 'id is required' });
  }
  const row = db.prepare('SELECT * FROM voyages WHERE id = ?').get(id);
  if (!row) {
    return callback({ code: grpc.status.NOT_FOUND, message: `Voyage ${id} not found` });
  }
  callback(null, rowToVoyage(row));
}

function listVoyages(call, callback) {
  const rows = db.prepare('SELECT * FROM voyages ORDER BY date_depart').all();
  callback(null, { voyages: rows.map(rowToVoyage) });
}

function createVoyage(call, callback) {
  const { destination, type, prix, date_depart, date_retour, places_disponibles, description } = call.request;
  if (!destination || !type || prix == null || !date_depart || !date_retour || places_disponibles == null) {
    return callback({ code: grpc.status.INVALID_ARGUMENT, message: 'Missing required fields' });
  }
  if (!['vol', 'hôtel', 'hotel'].includes(type)) {
    return callback({ code: grpc.status.INVALID_ARGUMENT, message: 'type must be vol or hôtel' });
  }
  const id = uuidv4();
  db.prepare(`
    INSERT INTO voyages (id, destination, type, prix, date_depart, date_retour, places_disponibles, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, destination, type, prix, date_depart, date_retour, places_disponibles, description || '');
  const row = db.prepare('SELECT * FROM voyages WHERE id = ?').get(id);
  callback(null, rowToVoyage(row));
}

function updateVoyage(call, callback) {
  const { id, destination, type, prix, date_depart, date_retour, places_disponibles, description } = call.request;
  if (!id) {
    return callback({ code: grpc.status.INVALID_ARGUMENT, message: 'id is required' });
  }
  const existing = db.prepare('SELECT * FROM voyages WHERE id = ?').get(id);
  if (!existing) {
    return callback({ code: grpc.status.NOT_FOUND, message: `Voyage ${id} not found` });
  }
  db.prepare(`
    UPDATE voyages SET
      destination = ?, type = ?, prix = ?, date_depart = ?,
      date_retour = ?, places_disponibles = ?, description = ?
    WHERE id = ?
  `).run(
    destination || existing.destination,
    type || existing.type,
    prix != null ? prix : existing.prix,
    date_depart || existing.date_depart,
    date_retour || existing.date_retour,
    places_disponibles != null ? places_disponibles : existing.places_disponibles,
    description != null ? description : existing.description,
    id
  );
  const row = db.prepare('SELECT * FROM voyages WHERE id = ?').get(id);
  callback(null, rowToVoyage(row));
}

function deleteVoyage(call, callback) {
  const { id } = call.request;
  if (!id) {
    return callback({ code: grpc.status.INVALID_ARGUMENT, message: 'id is required' });
  }
  const result = db.prepare('DELETE FROM voyages WHERE id = ?').run(id);
  if (result.changes === 0) {
    return callback({ code: grpc.status.NOT_FOUND, message: `Voyage ${id} not found` });
  }
  callback(null, { success: true, message: `Voyage ${id} deleted` });
}

function main() {
  const server = new grpc.Server();
  server.addService(voyagesProto.VoyagesService.service, {
    GetVoyage: getVoyage,
    ListVoyages: listVoyages,
    CreateVoyage: createVoyage,
    UpdateVoyage: updateVoyage,
    DeleteVoyage: deleteVoyage
  });
  server.bindAsync(`0.0.0.0:${GRPC_PORT}`, grpc.ServerCredentials.createInsecure(), (err, port) => {
    if (err) {
      console.error('[service-voyages] Failed to start:', err);
      process.exit(1);
    }
    server.start();
    console.log(`[service-voyages] gRPC server running on port ${port}`);
  });
}

main();
