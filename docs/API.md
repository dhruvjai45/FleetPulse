# REST and Socket API

Base: `http://127.0.0.1:4000/api`. JSON responses. For protected endpoints set `Authorization: Bearer <token>`. Every HTTP response includes X-Request-ID. Errors use `{ "error": "message" }` except health/rate limiter responses. Login and assistant rate limited per IP.

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | /health | No | Health + mode; 503 on DB failure |
| POST | /auth/login | No | email, password -> token, user |
| GET | /summary | JWT | Fleet counts, average online speed, low fuel, overspeed |
| GET | /vehicles | JWT | q, region, status, page (1+), limit (1–100) |
| GET | /vehicles/:id/history | JWT | hours (1–168), latest 1000 samples chronological |
| GET | /analytics | JWT | hours (1–168), hourly counts, means, alerts |
| GET | /alerts | JWT | Recent threshold events, up to 100 |
| POST | /alerts/ack | Operator | JSON id; acknowledge event in visible window |
| POST | /assistant | JWT | question (1–500 chars), optional previousTool |
| GET | /operations | Operator | Requests, average latency, DB health, rows, uptime |

### PowerShell examples

```powershell
$base = 'http://127.0.0.1:4000/api'
$login = Invoke-RestMethod "$base/auth/login" -Method Post -ContentType 'application/json' -Body '{"email":"demo@fleetpulse.local","password":"FleetDemo123!"}'
$headers = @{Authorization = "Bearer $($login.token)"}
Invoke-RestMethod "$base/summary" -Headers $headers
Invoke-RestMethod "$base/vehicles?region=Jaipur&limit=5" -Headers $headers
Invoke-RestMethod "$base/assistant" -Method Post -Headers $headers -ContentType 'application/json' -Body '{"question":"Which vehicles have low fuel?"}'
```

### Socket.IO

Connect to the API origin (or Vite proxy), send `{auth:{token}}`. Listen for `telemetry:update`, payload `{at: ISO timestamp, count: batch size}`; then refresh active views. This is an invalidation message, not a raw telemetry stream.

### Thresholds

Overspeed >90 km/h, low fuel <20%, engine temp >105°C. Offline when no sample or latest is older than 120 seconds; otherwise ignition off = parked, ignition on with zero speed = idle, ignition on with positive speed = moving. Current fleet threshold counts exclude offline vehicles. Recent alerts include historical violations.
