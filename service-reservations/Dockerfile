FROM node:18-alpine

WORKDIR /app

COPY service-reservations/package*.json ./
RUN npm install

COPY service-reservations/ ./
COPY proto/ /proto/

ENV PROTO_PATH=/proto/reservations.proto
ENV GRPC_PORT=50052
ENV KAFKA_BROKER=kafka:9092

EXPOSE 50052

CMD ["node", "index.js"]
