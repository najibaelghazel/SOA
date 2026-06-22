# Travel Booking Platform

Plateforme de réservation de voyages basée sur une architecture **microservices** en Node.js. L'application permet de gérer des voyages (vols et hôtels), des réservations clients, et des notifications par email simulées via Kafka.

## Architecture

```
                    ┌─────────────────────────────────────────────────────────┐
                    │                     Client (Browser/curl)               │
                    └───────────────────────────┬─────────────────────────────┘
                                                │
                          HTTP REST (3000)      │      GraphQL (3000/graphql)
                                                │
                    ┌───────────────────────────▼─────────────────────────────┐
                    │                      API Gateway                         │
                    │              Express + Apollo Server v4                  │
                    └──────────────┬─────────────────────────┬──────────────────┘
                                   │ gRPC                    │ gRPC
                          :50051   │                         │   :50052
                    ┌──────────────▼──────────┐   ┌──────────▼──────────────────┐
                    │    service-voyages      │   │   service-reservations      │
                    │  gRPC + SQLite3         │   │  gRPC + RxDB + Kafka prod.  │
                    │  (voyages.db)           │   │  (mémoire)                  │
                    └─────────────────────────┘   └──────────────┬──────────────┘
                                                                 │
                                                    publish      │
                                              reservation.confirmed
                                              reservation.cancelled
                                                                 │
                                                    ┌────────────▼──────────────┐
                                                    │         Kafka             │
                                                    │    (broker :9092)         │
                                                    └────────────┬──────────────┘
                                                                 │ subscribe
                                                    ┌────────────▼──────────────┐
                                                    │  service-notifications    │
                                                    │  Kafka consumer + RxDB    │
                                                    │  REST GET /notifications  │
                                                    │  (port 3003)              │
                                                    └───────────────────────────┘

                    ┌─────────────────────────────────────────────────────────┐
                    │                    Zookeeper (:2181)                     │
                    └─────────────────────────────────────────────────────────┘
```

## Structure du projet

```
travel-booking/
├── api-gateway/           # REST + GraphQL, clients gRPC
├── service-voyages/       # CRUD voyages (SQLite3)
├── service-reservations/  # CRUD réservations (RxDB) + Kafka producer
├── service-notifications/ # Kafka consumer + notifications (RxDB)
├── proto/                 # Fichiers Protobuf partagés
│   ├── voyages.proto
│   └── reservations.proto
└── docker-compose.yml
```

## Prérequis

- [Docker](https://www.docker.com/) et Docker Compose
- (Optionnel) Node.js 18+ pour exécution locale hors Docker

## Démarrage rapide

```bash
cd travel-booking
docker-compose up --build
```

Services disponibles après le démarrage :

| Service                | Port  | Description                    |
|------------------------|-------|--------------------------------|
| API Gateway (REST)     | 3000  | Endpoints REST + GraphQL       |
| API Gateway (GraphQL)  | 3000/graphql | Apollo Server           |
| service-notifications  | 3003  | GET /notifications             |
| service-voyages        | 50051 | gRPC (interne)                 |
| service-reservations   | 50052 | gRPC (interne)                 |
| Kafka                  | 9092  | Broker de messages             |
| Zookeeper              | 2181  | Coordination Kafka             |

## Exemples REST (curl)

### Voyages

```bash
# Lister tous les voyages
curl http://localhost:3000/voyages

# Obtenir un voyage par ID
curl http://localhost:3000/voyages/v1

# Créer un voyage
curl -X POST http://localhost:3000/voyages \
  -H "Content-Type: application/json" \
  -d '{
    "destination": "Lisbonne",
    "type": "vol",
    "prix": 199.99,
    "date_depart": "2026-11-01",
    "date_retour": "2026-11-08",
    "places_disponibles": 40,
    "description": "Vol Lisbonne - découverte portugaise"
  }'

# Modifier un voyage
curl -X PUT http://localhost:3000/voyages/v1 \
  -H "Content-Type: application/json" \
  -d '{"prix": 279.99, "places_disponibles": 45}'

# Supprimer un voyage
curl -X DELETE http://localhost:3000/voyages/v1
```

### Réservations

```bash
# Lister toutes les réservations
curl http://localhost:3000/reservations

# Créer une réservation (statut PENDING par défaut)
curl -X POST http://localhost:3000/reservations \
  -H "Content-Type: application/json" \
  -d '{
    "voyage_id": "v1",
    "client_nom": "Jean Dupont",
    "client_email": "jean.dupont@email.com",
    "nb_personnes": 2,
    "statut": "CONFIRMED"
  }'

# Confirmer une réservation (déclenche Kafka → notification)
curl -X PATCH http://localhost:3000/reservations/<id>/status \
  -H "Content-Type: application/json" \
  -d '{"statut": "CONFIRMED"}'

# Annuler une réservation (déclenche Kafka → notification)
curl -X DELETE http://localhost:3000/reservations/<id>

# Vérifier les notifications générées
curl http://localhost:3003/notifications
```

## Exemples GraphQL

Accédez à `http://localhost:3000/graphql` dans un navigateur ou utilisez curl :

### Lister les voyages

```bash
curl -X POST http://localhost:3000/graphql \
  -H "Content-Type: application/json" \
  -d '{"query": "{ voyages { id destination type prix places_disponibles } }"}'
```

### Réservation avec voyage imbriqué (resolver gRPC)

```bash
curl -X POST http://localhost:3000/graphql \
  -H "Content-Type: application/json" \
  -d '{"query": "{ reservations { id client_nom statut voyage { destination prix description } } }"}'
```

### Créer une réservation

```bash
curl -X POST http://localhost:3000/graphql \
  -H "Content-Type: application/json" \
  -d '{"query": "mutation { createReservation(voyage_id: \"v1\", client_nom: \"Marie Martin\", client_email: \"marie@email.com\", nb_personnes: 3) { id statut voyage { destination } } }"}'
```

### Annuler une réservation

```bash
curl -X POST http://localhost:3000/graphql \
  -H "Content-Type: application/json" \
  -d '{"query": "mutation { cancelReservation(id: \"<reservation-id>\") { success message } }"}'
```

## Topics Kafka

| Topic                    | Producteur            | Consommateur           | Payload                                                                 |
|--------------------------|-----------------------|------------------------|-------------------------------------------------------------------------|
| `reservation.confirmed`  | service-reservations  | service-notifications  | `{ reservationId, voyageId, clientNom, clientEmail, nbPersonnes, dateReservation }` |
| `reservation.cancelled`  | service-reservations  | service-notifications  | `{ reservationId, clientEmail, voyageId }`                              |

**Déclencheurs :**
- `reservation.confirmed` : création d'une réservation avec statut `CONFIRMED`, ou mise à jour du statut vers `CONFIRMED`
- `reservation.cancelled` : appel à `CancelReservation`

## Bases de données

### SQLite3 — service-voyages

Fichier `voyages.db`, table `voyages` :

| Colonne            | Type    | Description              |
|--------------------|---------|--------------------------|
| id                 | TEXT    | Identifiant unique       |
| destination        | TEXT    | Destination du voyage    |
| type               | TEXT    | `vol` ou `hôtel`         |
| prix               | REAL    | Prix en euros            |
| date_depart        | TEXT    | Date de départ (ISO)     |
| date_retour        | TEXT    | Date de retour (ISO)     |
| places_disponibles | INTEGER | Places restantes         |
| description        | TEXT    | Description du voyage    |

8 voyages exemples sont insérés au premier démarrage si la table est vide.

### RxDB — service-reservations

Collection `reservations` (stockage mémoire) :

| Champ            | Type   | Description                          |
|------------------|--------|--------------------------------------|
| id               | string | Identifiant unique                   |
| voyage_id        | string | Référence au voyage                  |
| client_nom       | string | Nom du client                        |
| client_email     | string | Email du client                      |
| nb_personnes     | number | Nombre de personnes                  |
| statut           | string | `PENDING`, `CONFIRMED`, `CANCELLED`  |
| date_reservation | string | Date de création (ISO)               |

### RxDB — service-notifications

Collection `notifications` (stockage mémoire) :

| Champ     | Type    | Description                                    |
|-----------|---------|------------------------------------------------|
| id        | string  | Identifiant unique                             |
| type      | string  | `EMAIL_CONFIRMATION` ou `EMAIL_ANNULATION`     |
| to        | string  | Destinataire (email client)                    |
| sujet     | string  | Objet de l'email                               |
| corps     | string  | Corps du message                               |
| lu        | boolean | Lu ou non                                      |
| createdAt | string  | Date de création (ISO)                         |

## Variables d'environnement

| Variable                  | Défaut (Docker)              | Description                |
|---------------------------|------------------------------|----------------------------|
| `KAFKA_BROKER`            | `kafka:9092`                 | Adresse du broker Kafka    |
| `VOYAGES_SERVICE_URL`     | `service-voyages:50051`      | URL gRPC service voyages   |
| `RESERVATIONS_SERVICE_URL`| `service-reservations:50052` | URL gRPC service réservations |
| `HTTP_PORT`               | `3000` / `3003`              | Port HTTP du service       |
| `GRPC_PORT`               | `50051` / `50052`            | Port gRPC du service       |

## Communication inter-services

```
Client → API Gateway (HTTP/GraphQL)
              ↓ gRPC
         service-voyages / service-reservations
              ↓ Kafka (événements)
         service-notifications → RxDB + REST /notifications
```

Le resolver GraphQL `Reservation.voyage` effectue un appel gRPC imbriqué à `GetVoyage`, permettant d'obtenir les détails du voyage en une seule requête GraphQL sans appels REST multiples.

## Technologies

- **Node.js 18** — Runtime
- **gRPC** — Communication synchrone entre microservices
- **Protocol Buffers** — Contrats de service
- **Express** — API REST (gateway + notifications)
- **Apollo Server v4** — API GraphQL
- **SQLite3** (better-sqlite3) — Persistance voyages
- **RxDB** — Base NoSQL réactive (réservations + notifications)
- **Kafka** (KafkaJS) — Messagerie asynchrone événementielle
- **Docker Compose** — Orchestration
