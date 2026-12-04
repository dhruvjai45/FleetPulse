CREATE TABLE IF NOT EXISTS vehicles (
 id text PRIMARY KEY, name text NOT NULL, region text NOT NULL, type text NOT NULL
);
CREATE TABLE IF NOT EXISTS app_users (
 id text PRIMARY KEY, email text UNIQUE NOT NULL, password_hash text NOT NULL, role text NOT NULL CHECK(role IN ('viewer','operator'))
);
CREATE TABLE IF NOT EXISTS alert_ack (
 alert_id text PRIMARY KEY, user_id text NOT NULL REFERENCES app_users(id), acknowledged_at timestamptz NOT NULL DEFAULT now()
);
