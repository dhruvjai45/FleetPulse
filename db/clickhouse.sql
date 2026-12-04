CREATE TABLE IF NOT EXISTS fleetpulse.telemetry (
 vehicle_id String, ts DateTime64(3, 'UTC'), speed Float32, fuel Float32, engine_temp Float32, latitude Float64, longitude Float64, ignition UInt8
) ENGINE = MergeTree
PARTITION BY toYYYYMM(ts)
ORDER BY (vehicle_id, ts)
TTL toDateTime(ts) + INTERVAL 30 DAY;
