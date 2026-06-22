const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { ApolloServer } = require('@apollo/server');
const { expressMiddleware } = require('@apollo/server/express4');
const { createRestRouter } = require('./restRoutes');
const { typeDefs, resolvers } = require('./graphqlSchema');

const HTTP_PORT = process.env.HTTP_PORT || '3000';

async function main() {
  const app = express();
  app.use(cors());
  app.use(bodyParser.json());

  app.use('/', createRestRouter());

  const apolloServer = new ApolloServer({ typeDefs, resolvers });
  await apolloServer.start();
  app.use('/graphql', expressMiddleware(apolloServer));

  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.listen(HTTP_PORT, () => {
    console.log(`[api-gateway] REST API running on port ${HTTP_PORT}`);
    console.log(`[api-gateway] GraphQL available at http://localhost:${HTTP_PORT}/graphql`);
  });
}

main().catch((err) => {
  console.error('[api-gateway] Startup error:', err);
  process.exit(1);
});
