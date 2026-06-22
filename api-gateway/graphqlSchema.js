const { voyages, reservations } = require('./grpcClients');

const typeDefs = `#graphql
  type Voyage {
    id: String
    destination: String
    type: String
    prix: Float
    date_depart: String
    date_retour: String
    places_disponibles: Int
    description: String
  }

  type Reservation {
    id: ID
    voyage_id: String
    client_nom: String
    client_email: String
    nb_personnes: Int
    statut: String
    date_reservation: String
    voyage: Voyage
  }

  type StatusResponse {
    success: Boolean
    message: String
  }

  type Query {
    voyages: [Voyage]
    voyage(id: String!): Voyage
    reservations: [Reservation]
    reservation(id: String!): Reservation
  }

  type Mutation {
    createReservation(
      voyage_id: String!
      client_nom: String!
      client_email: String!
      nb_personnes: Int!
    ): Reservation
    cancelReservation(id: String!): StatusResponse
  }
`;

const resolvers = {
  Query: {
    voyages: async () => {
      const result = await voyages.listVoyages({});
      return result.voyages;
    },
    voyage: async (_, { id }) => {
      return voyages.getVoyage({ id });
    },
    reservations: async () => {
      const result = await reservations.listReservations({});
      return result.reservations;
    },
    reservation: async (_, { id }) => {
      return reservations.getReservation({ id });
    }
  },
  Mutation: {
    createReservation: async (_, { voyage_id, client_nom, client_email, nb_personnes }) => {
      return reservations.createReservation({
        voyage_id,
        client_nom,
        client_email,
        nb_personnes,
        statut: 'PENDING'
      });
    },
    cancelReservation: async (_, { id }) => {
      return reservations.cancelReservation({ id });
    }
  },
  Reservation: {
    voyage: async (parent) => {
      try {
        return await voyages.getVoyage({ id: parent.voyage_id });
      } catch {
        return null;
      }
    }
  }
};

module.exports = { typeDefs, resolvers };
