FROM node:18-alpine

RUN apk add --no-cache python3 make g++

WORKDIR /app

COPY service-voyages/package*.json ./
RUN npm install

COPY service-voyages/ ./
COPY proto/ /proto/

ENV PROTO_PATH=/proto/voyages.proto
ENV GRPC_PORT=50051

EXPOSE 50051

CMD ["node", "index.js"]
