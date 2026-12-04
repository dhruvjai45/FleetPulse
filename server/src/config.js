import dotenv from 'dotenv';
import {fileURLToPath} from 'node:url';
dotenv.config({path:fileURLToPath(new URL('../.env',import.meta.url))});
const e=process.env; const int=(v,d,min,max)=>Math.min(max,Math.max(min,Number.parseInt(v,10)||d));
export const config={port:int(e.PORT,4000,1,65535),mode:e.DATA_MODE||'memory',secret:e.JWT_SECRET||'local-development-only-change-this-secret',email:e.DEMO_EMAIL||'demo@fleetpulse.local',password:e.DEMO_PASSWORD||'FleetDemo123!',pg:e.DATABASE_URL||'postgresql://fleetpulse:fleetpulse_local@127.0.0.1:5433/fleetpulse',chUrl:e.CLICKHOUSE_URL||'http://127.0.0.1:8123',chUser:e.CLICKHOUSE_USER||'fleetpulse',chPassword:e.CLICKHOUSE_PASSWORD||'fleetpulse_local',chDb:e.CLICKHOUSE_DATABASE||'fleetpulse',ollama:e.OLLAMA_ENABLED==='true',ollamaUrl:e.OLLAMA_URL||'http://127.0.0.1:11434',model:e.OLLAMA_MODEL||'qwen2.5:3b',simulate:e.SIMULATOR_ENABLED!=='false',interval:int(e.SIM_INTERVAL_MS,5000,1000,60000),count:int(e.VEHICLE_COUNT,60,1,500),history:int(e.HISTORY_HOURS,48,1,168)};
if (!['memory', 'database'].includes(config.mode)) {
  throw new Error('DATA_MODE must be memory or database');
}
if (process.env.NODE_ENV === 'production' && (config.secret.startsWith('local-development') || config.password === 'FleetDemo123!')) {
  throw new Error('Set a unique JWT_SECRET and DEMO_PASSWORD in production');
}
