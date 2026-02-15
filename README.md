# Smart Parking — Backend

Backend system for a smart parking lot: vehicle entry/exit, automatic spot allocation by vehicle size, real-time availability, and fee calculation. Built with **Node.js**, **Express**, **MySQL**, and **Redis**.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Database Setup](#database-setup)
- [Running the Application](#running-the-application)
- [API Reference](#api-reference)
- [Design Overview](#design-overview)
- [Docker](#docker)
- [Scripts](#scripts)

---

## Features

| Feature | Description |
|--------|-------------|
| **Parking spot allocation** | Automatically assigns an available spot when a vehicle enters, based on size (motorcycle, car, bus). Prefers the smallest suitable spot to keep larger spots free. |
| **Check-in / Check-out** | Records entry and exit times and links them to a parking transaction. |
| **Fee calculation** | Computes fees from duration of stay and vehicle type (hourly rates, minimum 1 hour). |
| **Real-time availability** | Exposes current availability by spot size and status; optional Redis cache (30s TTL) with invalidation on check-in/check-out. |
| **Concurrency** | Check-in and check-out run in database transactions with row locking so multiple vehicles can enter/exit safely at the same time. |

---

## Tech Stack

- **Runtime:** Node.js (>= 18)
- **Framework:** Express
- **Database:** MySQL (schema in `src/database/schema.sql`)
- **Cache:** Redis (optional; used for availability cache and invalidation)
- **Config:** `dotenv` for environment variables

---

## Project Structure

```
SmartParking-BE/
├── src/
│   ├── config/                 # App and service configuration
│   │   ├── index.js            # Env, port, MySQL & Redis settings
│   │   ├── database.js        # MySQL pool creation
│   │   └── redis.js           # Redis client creation
│   │
│   ├── helpers/               # Reusable utilities
│   │   ├── feeCalculator.js   # Fee by duration + vehicle type
│   │   └── responseFormatter.js # success / error JSON responses
│   │
│   ├── middleware/
│   │   ├── attachServices.js  # Attaches app.db() and app.redis() to app
│   │   └── errorHandler.js   # Global error handler
│   │
│   ├── modules/               # Feature modules
│   │   └── parking/
│   │       ├── parking.controller.js  # HTTP handlers (uses req.app.db(), req.app.redis())
│   │       ├── parking.service.js      # Check-in, check-out, availability logic
│   │       ├── parking.repository.js   # MySQL queries (spots, vehicles, transactions)
│   │       └── parking.routes.js       # POST /check-in, /check-out, GET /availability
│   │
│   ├── routes/
│   │   └── index.js           # Mounts module routes + GET /health
│   │
│   ├── services/              # App-level services (initialized at startup)
│   │   ├── mysql.service.js   # MySQL pool: init(), getPool()
│   │   └── redis.service.js   # Redis client: init(), getClient()
│   │
│   ├── database/
│   │   └── schema.sql         # MySQL DDL (lots, floors, spots, vehicles, transactions)
│   │
│   ├── scripts/
│   │   ├── initDb.js          # Create DB + apply schema
│   │   └── seed.js            # Seed sample lot, floors, spots
│   │
│   ├── app.js                 # Express app, middleware, routes
│   ├── index.js               # Start server + init MySQL & Redis
│   └── constants.js           # Vehicle types, rates, spot eligibility
│
├── .env.example               # Example environment variables
├── .gitignore
├── package.json
└── README.md
```

---

## Prerequisites

- **Node.js** >= 18
- **MySQL** (e.g. 8.x) — running and accessible
- **Redis** (optional but recommended) — running for availability caching

---

## Installation

```bash
git clone <repository-url>
cd SmartParking-BE
npm install
```

---

## Configuration

1. Copy the example env file and edit as needed:

   ```bash
   cp .env.example .env
   ```

2. Set your MySQL and Redis values in `.env`:

   | Variable | Description | Default |
   |----------|-------------|---------|
   | `PORT` | HTTP server port | `3000` |
   | `NODE_ENV` | Environment | `development` |
   | `MYSQL_HOST` | MySQL host | `localhost` |
   | `MYSQL_PORT` | MySQL port | `3306` |
   | `MYSQL_USER` | MySQL user | `root` |
   | `MYSQL_PASSWORD` | MySQL password | _(empty)_ |
   | `MYSQL_DATABASE` | Database name | `smart_parking` |
   | `REDIS_HOST` | Redis host | `localhost` |
   | `REDIS_PORT` | Redis port | `6379` |
   | `REDIS_PASSWORD` | Redis password | _(empty)_ |
   | `REDIS_DB` | Redis DB index | `0` |
   | `REDIS_KEY_PREFIX` | Key prefix for parking keys | `parking:` |

The app starts even if Redis is unavailable; availability will skip cache in that case.

---

## Database Setup

1. **Create database and tables** (run once):

   ```bash
   npm run init-db
   ```

   This creates the `smart_parking` database (or the name in `MYSQL_DATABASE`) and applies `src/database/schema.sql`.

2. **Seed sample data** (optional):

   ```bash
   npm run seed
   ```

   Inserts one parking lot, two floors, and 14 spots (motorcycle, car, bus) so you can test the API immediately.

---

## Running the Application

```bash
npm start
```

For development with auto-restart on file changes:

```bash
npm run dev
```

On startup, the server:

1. Initializes the MySQL pool and Redis client.
2. Listens on the configured `PORT` (default `3000`).

Example:

```text
MySQL pool and Redis client initialized
Smart Parking API listening on port 3000
```

---

## API Reference

Base URL: `http://localhost:3000` (or your `PORT`).

### Health check

```http
GET /health
```

**Response:** `200 OK`

```json
{ "status": "ok" }
```

---

### Check-in (assign spot and record entry)

```http
POST /parking/check-in
Content-Type: application/json
```

**Body:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `licensePlate` | string | Yes | Vehicle license plate |
| `vehicleType` | string | Yes | `MOTORCYCLE` \| `CAR` \| `BUS` |
| `lotId` | number | No | Restrict allocation to this lot |

**Example:**

```bash
curl -X POST http://localhost:3000/parking/check-in \
  -H "Content-Type: application/json" \
  -d '{"licensePlate":"KA-01-AB-1234","vehicleType":"CAR"}'
```

**Success:** `201 Created`

```json
{
  "transactionId": 1,
  "spotId": 5,
  "spotNumber": "C1",
  "floorId": 1,
  "size": "CAR",
  "entryTime": "2025-02-15 10:30:00"
}
```

**Errors:**

| Status | Code | Meaning |
|--------|------|---------|
| 400 | `VALIDATION_ERROR` | Missing or invalid `licensePlate` / `vehicleType` |
| 409 | `ALREADY_PARKED` | This vehicle already has an active session |
| 503 | `NO_SPOT_AVAILABLE` | No free spot for the given vehicle type |

---

### Check-out (record exit and get fee)

```http
POST /parking/check-out
Content-Type: application/json
```

**Body:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `licensePlate` | string | Yes | Vehicle license plate |

**Example:**

```bash
curl -X POST http://localhost:3000/parking/check-out \
  -H "Content-Type: application/json" \
  -d '{"licensePlate":"KA-01-AB-1234"}'
```

**Success:** `200 OK`

```json
{
  "transactionId": 1,
  "exitTime": "2025-02-15 12:45:00",
  "fee": 60,
  "durationMinutes": 135
}
```

**Errors:**

| Status | Code | Meaning |
|--------|------|---------|
| 400 | `VALIDATION_ERROR` | Missing `licensePlate` |
| 404 | `NO_ACTIVE_SESSION` | No active parking session for this vehicle |

---

### Availability (real-time)

```http
GET /parking/availability?lotId=1
```

| Query | Type | Required | Description |
|-------|------|----------|-------------|
| `lotId` | number | No | Filter by parking lot ID |

**Example:**

```bash
curl "http://localhost:3000/parking/availability"
```

**Success:** `200 OK`

```json
{
  "summary": [
    { "size": "MOTORCYCLE", "status": "AVAILABLE", "count": 4 },
    { "size": "CAR", "status": "AVAILABLE", "count": 6 },
    { "size": "BUS", "status": "AVAILABLE", "count": 3 },
    { "size": "CAR", "status": "OCCUPIED", "count": 1 }
  ],
  "availableSpots": [
    {
      "id": 1,
      "floor_id": 1,
      "spot_number": "M1",
      "size": "MOTORCYCLE",
      "status": "AVAILABLE",
      "floor_level": 1,
      "lot_id": 1
    }
  ]
}
```

Availability can be cached in Redis (e.g. 30s); cache is invalidated on check-in and check-out.

---

## Design Overview

### Data model

- **parking_lot** — Parking lot (e.g. “Main Lot”).
- **floor** — Floors within a lot (`lot_id`, `level`).
- **parking_spot** — Spots per floor: `size` (`MOTORCYCLE` \| `CAR` \| `BUS`), `status` (`AVAILABLE` \| `OCCUPIED`).
- **vehicle** — `license_plate`, `vehicle_type`.
- **parking_transaction** — Links vehicle, spot, `entry_time`, `exit_time`, `fee_paid`, `status` (`ACTIVE` \| `COMPLETED`).

### Spot allocation

- **Eligibility:** Motorcycles can use any spot; cars use CAR or BUS; buses use only BUS.
- **Strategy:** Smallest suitable spot first (ORDER BY size, then floor/spot) so larger spots remain available for larger vehicles.
- **Concurrency:** Allocation runs inside a MySQL transaction with `SELECT ... FOR UPDATE` so the same spot cannot be assigned twice under concurrent check-ins.

### Fee calculation

- **Rates (per hour):** Motorcycle 10, Car 20, Bus 40 (configurable in `src/constants.js`).
- **Minimum:** 1 hour.
- **Billing:** Duration rounded up to the next full hour; fee = `max(1, ceil(hours)) × hourly_rate`.

### Accessing DB and Redis in routes

At startup, the app initializes MySQL and Redis and attaches them to the Express app:

- **`req.app.db()`** — Returns the MySQL pool (use for queries or `pool.getConnection()` for transactions).
- **`req.app.redis()`** — Returns the Redis client.

Controllers pass these into the parking service, which uses the pool/connection and optional Redis for caching.

---

## Docker

The project includes a **Docker Compose** setup that runs MySQL, Redis, and the Node.js app together.

### What runs

| Service | Image | Port (host) | Description |
|---------|--------|-------------|-------------|
| **mysql** | `mysql:8.0` | 3306 | Database with persistent volume |
| **redis** | `redis:7-alpine` | 6379 | Cache with persistent volume |
| **app** | build from `Dockerfile` | 3000 | Node.js API (waits for MySQL/Redis, runs init-db + seed, then starts) |

### Quick start

```bash
docker compose up --build
```

The app service will:

1. Wait for MySQL and Redis to be healthy.
2. Run `npm run init-db` (create database + schema).
3. Run `npm run seed` (sample lot, floors, spots).
4. Start the API on port 3000.

### Optional: env file

Create a `.env` in the project root to override defaults:

```env
MYSQL_ROOT_PASSWORD=rootpassword
MYSQL_DATABASE=smart_parking
PORT=3000
```

Then run:

```bash
docker compose up --build
```

### Useful commands

| Command | Description |
|---------|-------------|
| `docker compose up -d` | Start all services in the background |
| `docker compose down` | Stop and remove containers (volumes kept) |
| `docker compose down -v` | Stop and remove containers and volumes |
| `docker compose logs -f app` | Follow app logs |
| `docker compose exec app npm run seed` | Re-run seed inside the app container |

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm start` | Start the API server (after initializing MySQL and Redis). |
| `npm run dev` | Start with `--watch` for auto-restart on file changes. |
| `npm run init-db` | Create MySQL database and run `src/database/schema.sql`. |
| `npm run seed` | Insert sample parking lot, floors, and spots. |

---

## License

MIT (or your chosen license).
