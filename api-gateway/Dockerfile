FROM node:18-alpine

WORKDIR /app

COPY api-gateway/package*.json ./
RUN npm install

COPY api-gateway/ ./
COPY proto/ /proto/

ENV PROTO_DIR=/proto
ENV HTTP_PORT=3000
ENV VOYAGES_SERVICE_URL=service-voyages:50051
ENV RESERVATIONS_SERVICE_URL=service-reservations:50052

EXPOSE 3000

CMD ["node", "index.js"]
