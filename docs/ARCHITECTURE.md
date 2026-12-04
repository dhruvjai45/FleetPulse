# Architecture and engineering decisions

```mermaid
flowchart LR
  S[Synthetic telemetry simulator] -->|batch writes| C[(ClickHouse telemetry)]
  P[(PostgreSQL metadata / users / acknowledgements)] --> E[Express API]
  C --> E
  E -->|JWT REST JSON| R[React dashboard]
  E -->|authenticated Socket.IO invalidation| R
  R -->|question| A[Allowlisted assistant]
  A -->|optional intent classification| O[Local Ollama]
  A -->|read-only query functions| E
  A -->|evidence and answer| R
```

## Data model

PostgreSQL: `vehicles(id,name,region,type)`, `app_users(id,email,password_hash,role)`, `alert_ack(alert_id,user_id,acknowledged_at)`. Acknowledgement is persistent in database mode, idempotent and distinct from resolution. The simulator does not write a separate alert table; events are derived from telemetry threshold violations. The event ID combines vehicle, ISO timestamp and rule code. The latest 100 events within 24 hours are shown; acknowledgements of older events remain in PostgreSQL but are not visible in that capped view.

ClickHouse: `telemetry(vehicle_id,ts,speed,fuel,engine_temp,latitude,longitude,ignition)`. MergeTree monthly partitions allow retention by time, sorting by vehicle and timestamp supports history queries, and `argMax` retrieves latest readings. Hourly aggregations return counts, mean speeds/fuel and number of rule violations. Each rule counts independently. UTC time bins include the current partial hour; UI labels timestamps in browser local time.

### Why two databases?

PostgreSQL provides constraints, transactions and indexed entity lookup. ClickHouse uses column-oriented storage for analytical scans and aggregations. Avoid forcing OLAP workloads onto the transactional database. The API composes data from both stores; no distributed transaction or cross-database join is assumed. In-memory mode implements the same store interface to support easy demo/testing but does not demonstrate real database performance.

### Request flow

1. Client signs in, receives an 8-hour signed JWT. Express verifies signature/expiry; operations and alert acknowledgement require operator role. Socket handshake verifies the same token and disconnects at expiry.
2. Simulator generates batches, stores them, emits a lightweight notification only after a successful insert. Clients fetch fresh data; periodic polling recovers from missed messages. No overlapping simulator ticks.
3. Dashboard queries latest state, filters on the API, paginates response and loads history on demand. This is appropriate for hundreds of vehicles; a larger deployment would push filters/paging to a materialized current-state table.
4. Assistant classifies intent via local LLM or keyword fallback. Only six read-only functions may run. SQL uses fixed templates and parameter binding. Deterministic answers are composed from evidence; the model does not generate arbitrary SQL or numerical prose. Unsupported/ambiguous requests should be narrowed. Keyword fallback is approximate and does not parse arbitrary filters; response scope is visible.

### Reliability and limitations

- Data mode explicit; database failure does not silently substitute fake data.
- Structured request IDs and logs; health endpoint checks DB access; operations exposes in-process metrics.
- Memory mode discards old rows above a cap; ClickHouse TTL removes data asynchronously. Live simulator is not a queue; a failed write is logged and the next batch continues, not replayed.
- No durable message broker, multi-tenant isolation, autoscaling, end-to-end tracing or OEM integration. Multiple instances would each run a simulator; use one local process only.
- Production design extensions: ingestion via Kafka, consumer idempotency keys, materialized hourly views/current snapshots, tenant ACLs, Redis cache, OpenTelemetry, managed identities, audit logs, rate limit shared store, CI deployment.
