const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const path = require('path');

const VOYAGES_SERVICE_URL = process.env.VOYAGES_SERVICE_URL || 'localhost:50051';
const RESERVATIONS_SERVICE_URL = process.env.RESERVATIONS_SERVICE_URL || 'localhost:50052';
const PROTO_DIR = process.env.PROTO_DIR || path.join(__dirname, '..', 'proto');

const loaderOptions = {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true
};

const voyagesPackage = grpc.loadPackageDefinition(
  protoLoader.loadSync(path.join(PROTO_DIR, 'voyages.proto'), loaderOptions)
).voyages;

const reservationsPackage = grpc.loadPackageDefinition(
  protoLoader.loadSync(path.join(PROTO_DIR, 'reservations.proto'), loaderOptions)
).reservations;

const voyagesClient = new voyagesPackage.VoyagesService(
  VOYAGES_SERVICE_URL,
  grpc.credentials.createInsecure()
);

const reservationsClient = new reservationsPackage.ReservationsService(
  RESERVATIONS_SERVICE_URL,
  grpc.credentials.createInsecure()
);

function promisify(client, method) {
  return (request) =>
    new Promise((resolve, reject) => {
      client[method](request, (err, response) => {
        if (err) reject(err);
        else resolve(response);
      });
    });
}

const voyages = {
  getVoyage: promisify(voyagesClient, 'GetVoyage'),
  listVoyages: promisify(voyagesClient, 'ListVoyages'),
  createVoyage: promisify(voyagesClient, 'CreateVoyage'),
  updateVoyage: promisify(voyagesClient, 'UpdateVoyage'),
  deleteVoyage: promisify(voyagesClient, 'DeleteVoyage')
};

const reservations = {
  createReservation: promisify(reservationsClient, 'CreateReservation'),
  getReservation: promisify(reservationsClient, 'GetReservation'),
  listReservations: promisify(reservationsClient, 'ListReservations'),
  updateReservationStatus: promisify(reservationsClient, 'UpdateReservationStatus'),
  cancelReservation: promisify(reservationsClient, 'CancelReservation')
};

function grpcErrorToHttp(err) {
  const code = err.code;
  if (code === 5) return { status: 404, message: err.details || err.message };
  if (code === 3) return { status: 400, message: err.details || err.message };
  if (code === 9) return { status: 409, message: err.details || err.message };
  return { status: 500, message: err.details || err.message };
}

module.exports = { voyages, reservations, grpcErrorToHttp };
