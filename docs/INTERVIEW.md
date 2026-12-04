# Portfolio walkthrough and interview preparation

## 60-second pitch (after you run and verify)

FleetPulse is a connected-vehicle analytics application built using React, Express, PostgreSQL and ClickHouse. I separated transactional vehicle metadata and user workflows from high-volume telemetry analytics. A simulator generates synthetic readings and sends real-time updates through Socket.IO. The dashboard offers monitoring, vehicle search, historical charts and alert acknowledgement. An optional local Ollama model routes natural-language questions to fixed read-only analytics handlers, so users see actual evidence without allowing the model to execute arbitrary SQL. I added automated tests, input validation, structured logs, a health endpoint and a reproducible benchmarking script.

## Demo flow

1. Log in and show the current fleet overview; explain offline/moving/idle/parked states.
2. Filter the vehicles page by region and click a vehicle ID for historical telemetry.
3. Open analytics and change the time range. Explain hour aggregation in ClickHouse.
4. Acknowledge an alert, refresh, and verify persistence in DB mode.
5. Ask "Which vehicles have low fuel?" then expand the evidence. Explain Ollama vs fallback and fixed thresholds.
6. Show operations and database status, then tests and benchmark results (actual timings only).

## Questions to practice

- Why ClickHouse and PostgreSQL? OLAP scans/aggregations vs transactions/constraints.
- How does MergeTree work? Sorted parts, background merges, sparse index; partition key is not the same as sorting key.
- Why batch insert? Reduce per-insert overhead and tiny data parts.
- How do you retrieve latest reading? argMax(value, ts) grouped by vehicle; ties are unspecified if timestamps identical.
- What if a WebSocket event is missed? Periodic REST polling reconciles UI.
- How does the assistant prevent SQL injection? Fixed allowlisted handlers and bound SQL parameters; no model-authored SQL.
- How do you handle low-resource laptops? Memory demo, optional local small LLM, rules fallback.
- Why JWT? Stateless signed credentials; expiration, operator RBAC; tradeoffs around revocation.
- Why debounce and paginate? Fewer API calls while typing, bounded payloads; current server still retrieves fleet snapshot, future query-level pagination for scale.
- What causes high latency? Inspect request IDs, backend timings, DB queries, result size; use benchmark not assumptions.
- How would you productionize? See architecture limitations. Avoid claiming production features that are not implemented.

## Resume wording (only after personally verifying and understanding)

- Developed a connected-vehicle analytics dashboard using React, Node.js and Express, with authenticated real-time telemetry updates, vehicle search and alert monitoring.
- Designed a dual-database architecture with PostgreSQL for transactional metadata and ClickHouse MergeTree for time-series telemetry, implementing batched ingestion and hourly analytics.
- Integrated a local Ollama-powered conversational assistant with allowlisted read-only query handlers, evidence-backed responses and deterministic fallback.
- Added automated tests, request logging, API health monitoring and a reproducible PostgreSQL/ClickHouse query benchmark; cite actual row count, test counts and latency only after running them.

If AI tools helped generate this code, be transparent in interviews; explain your own verification, modifications and design understanding.
