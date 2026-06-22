FROM node:18-alpine

WORKDIR /app

COPY service-notifications/package*.json ./
RUN npm install

COPY service-notifications/ ./

ENV KAFKA_BROKER=kafka:9092
ENV HTTP_PORT=3003

EXPOSE 3003

CMD ["node", "index.js"]
