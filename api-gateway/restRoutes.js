const express = require('express');
const { voyages, reservations, grpcErrorToHttp } = require('./grpcClients');

function createRestRouter() {
  const router = express.Router();

  router.get('/voyages', async (req, res) => {
    try {
      const result = await voyages.listVoyages({});
      res.json(result.voyages);
    } catch (err) {
      const { status, message } = grpcErrorToHttp(err);
      res.status(status).json({ error: message });
    }
  });

  router.get('/voyages/:id', async (req, res) => {
    try {
      const voyage = await voyages.getVoyage({ id: req.params.id });
      res.json(voyage);
    } catch (err) {
      const { status, message } = grpcErrorToHttp(err);
      res.status(status).json({ error: message });
    }
  });

  router.post('/voyages', async (req, res) => {
    try {
      const voyage = await voyages.createVoyage(req.body);
      res.status(201).json(voyage);
    } catch (err) {
      const { status, message } = grpcErrorToHttp(err);
      res.status(status).json({ error: message });
    }
  });

  router.put('/voyages/:id', async (req, res) => {
    try {
      const voyage = await voyages.updateVoyage({ id: req.params.id, ...req.body });
      res.json(voyage);
    } catch (err) {
      const { status, message } = grpcErrorToHttp(err);
      res.status(status).json({ error: message });
    }
  });

  router.delete('/voyages/:id', async (req, res) => {
    try {
      const result = await voyages.deleteVoyage({ id: req.params.id });
      res.json(result);
    } catch (err) {
      const { status, message } = grpcErrorToHttp(err);
      res.status(status).json({ error: message });
    }
  });

  router.get('/reservations', async (req, res) => {
    try {
      const result = await reservations.listReservations({});
      res.json(result.reservations);
    } catch (err) {
      const { status, message } = grpcErrorToHttp(err);
      res.status(status).json({ error: message });
    }
  });

  router.get('/reservations/:id', async (req, res) => {
    try {
      const reservation = await reservations.getReservation({ id: req.params.id });
      res.json(reservation);
    } catch (err) {
      const { status, message } = grpcErrorToHttp(err);
      res.status(status).json({ error: message });
    }
  });

  router.post('/reservations', async (req, res) => {
    try {
      const reservation = await reservations.createReservation(req.body);
      res.status(201).json(reservation);
    } catch (err) {
      const { status, message } = grpcErrorToHttp(err);
      res.status(status).json({ error: message });
    }
  });

  router.patch('/reservations/:id/status', async (req, res) => {
    try {
      const reservation = await reservations.updateReservationStatus({
        id: req.params.id,
        statut: req.body.statut
      });
      res.json(reservation);
    } catch (err) {
      const { status, message } = grpcErrorToHttp(err);
      res.status(status).json({ error: message });
    }
  });

  router.delete('/reservations/:id', async (req, res) => {
    try {
      const result = await reservations.cancelReservation({ id: req.params.id });
      res.json(result);
    } catch (err) {
      const { status, message } = grpcErrorToHttp(err);
      res.status(status).json({ error: message });
    }
  });

  return router;
}

module.exports = { createRestRouter };
