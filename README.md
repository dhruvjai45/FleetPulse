# FleetPulse — Connected Vehicle Analytics & AI Assistant

A local-first portfolio application for connected-vehicle fleet operations. Monitor synthetic vehicle telemetry, explore historical trends, acknowledge threshold alerts and ask a conversational assistant about the fleet. Built for a full-stack application engineering portfolio; independent of Motorq and not affiliated with any fleet provider.

## Features

- React dashboard with six screens: Overview, Vehicles, Analytics, Alerts, AI Assistant, Operations.
- Express REST API, JWT login, bcrypt password hashes, operator-only acknowledgement and operations endpoints, Zod validation, rate-limited login and assistant, structured request logs.
- PostgreSQL stores users, vehicle metadata and acknowledgement records. ClickHouse stores timestamped telemetry in a MergeTree table with monthly partitions, `(vehicle_id, ts)` ordering and a 30-day TTL.
- Seeded historical simulation; live telemetry batches every 5 seconds; authenticated Socket.IO invalidation with 15-second polling fallback.
- Server-side vehicle filtering and pagination (after fetching the latest fleet snapshot), debounced search, responsive layout, charts, vehicle history and explicit loading/error/empty states.
- Assistant uses optional local Ollama for intent classification; allowlisted read-only query handlers and deterministic, evidence-grounded answers. No API key or paid service needed. Rules mode works without Ollama.
- Batch generator for up to 5 million synthetic rows per invocation, controlled comparison benchmark, tests, CI workflow, API documentation and interview notes.

## Quick start — Windows / PowerShell

Install Node.js 22 LTS (20+ supported by this project). Extract the ZIP, open a PowerShell terminal in the folder containing this README.

```powershell
Copy-Item server/.env.example server/.env
npm install
npm run dev
```

Open **http://127.0.0.1:5173**. Login: `demo@fleetpulse.local` / `FleetDemo123!` (prefilled). The default is in-memory demo mode: no Docker, model download, database or API key necessary. Initial simulation: 60 vehicles, approximately 48 hours of samples at five-minute intervals; new samples every five seconds. Memory history resets on restart and is bounded. Change `.env` then restart to modify settings. Keep the API terminal open.

If PowerShell blocks npm.ps1, use `npm.cmd install` and `npm.cmd run dev`, or use Command Prompt. For macOS/Linux use `cp server/.env.example server/.env`.

## Full database mode — important for resume

Install Docker Desktop with WSL2 on Windows, start Docker Desktop. Then:

```powershell
docker compose up -d --wait
```

Edit `server/.env`, setting `DATA_MODE=database`. Keep the example connection settings. Stop the demo server with Ctrl+C, then restart `npm run dev`. The API initializes schema, catalog, user and historical samples on a fresh empty database. The `Operations` page should report both databases up. PostgreSQL is bound to port 5434; ClickHouse HTTP is bound to 8123. The host port is 5434 because 5433 is occupied on this development machine. If ports clash, edit both Compose and env values. Data persists in Docker volumes. On a fresh installation, do not run seed concurrently with first startup. Catalog additions persist; decreasing VEHICLE_COUNT does not remove existing rows.

```powershell
# Inspect database tables
 docker compose exec postgres psql -U fleetpulse -d fleetpulse -c "SELECT count(*) FROM vehicles;"
 docker compose exec clickhouse clickhouse-client --user fleetpulse --password fleetpulse_local --query "SELECT count() FROM fleetpulse.telemetry"
# Stop without deleting data
 docker compose stop
# Delete demo databases and volumes ONLY if you want a clean reset
# docker compose down -v
```

## Optional local AI — Ollama

Install from https://ollama.com/download. Run in a terminal:

```powershell
ollama pull qwen2.5:3b
ollama list
```

Ollama normally runs a local service on port 11434; if it isn't running, use `ollama serve` in another terminal. Set `OLLAMA_ENABLED=true` in `server/.env` and restart FleetPulse. `OLLAMA_MODEL=qwen2.5:3b` is a suggested small model; use `qwen2.5:1.5b` if memory is limited (lower accuracy), or another installed model by changing the setting. Model weights must be downloaded separately and are not included in the ZIP. Local inference can be slow on CPU. On failure or timeout the assistant falls back to deterministic intent matching. Its mode is displayed next to each response. The assistant supports six fixed query types, not general-purpose SQL or arbitrary time windows. Inference is local by default, but a changed OLLAMA_URL can send questions elsewhere.

## Generate and benchmark data

Use database mode. Stop the running API first for a reproducible benchmark, leave Docker running. From project root:

```powershell
npm run seed -- 1000000
npm run benchmark -- 100000
```

The seed inserts additional records, not a reset. It uses batches of 10,000 and historical timestamps. Benchmark copies up to the requested number of telemetry records into separate tables in both engines, warms each query, runs the same GROUP BY vehicle_id / AVG(speed) / COUNT(*) five times and writes actual timings to `benchmark-results.json`. No fabricated performance numbers. Results depend on hardware, storage, database tuning and cache state. PostgreSQL benchmark uses an unindexed table and ClickHouse uses MergeTree; this is a local demonstration, not proof one database is universally faster.

## Tests and build

```powershell
npm test
npm run test:api
npm run build
npm start
```

After `npm run build`, Express serves the built React app at http://127.0.0.1:4000. Tests include pure Node test runner tests and Supertest API tests against memory mode. GitHub Actions installs dependencies, runs tests and builds the UI. A lockfile is not included because the generation environment could not reach npm; commit the generated package-lock.json after a successful install and switch CI to `npm ci` for reproducibility.

See [Architecture](docs/ARCHITECTURE.md), [API](docs/API.md), [Interview guide](docs/INTERVIEW.md), and [Validation checklist](docs/VALIDATION.md).

## Security and scope

Synthetic data only. Local development credentials are public examples, not production secrets. The server binds to loopback and the demo token is kept in React memory; page refresh requires sign-in. For production, replace credentials, use HTTPS, add proper identity management, tenant-level authorization, external metrics and backups. The simulator generates independent readings, not realistic trajectories or physical fuel consumption. The project does not command vehicles, connect to real OEM APIs, or guarantee production-grade safety. Demo deployment is local; no cloud deployment claimed.
