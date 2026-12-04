import pg from 'pg';
import {createClient} from '@clickhouse/client';
import bcrypt from 'bcryptjs';
import {readFile} from 'node:fs/promises';
import {vehicles,telemetry,rng,aggregate,alertsFor,status} from './core.js';
const asIso=v=>new Date(String(v).replace(' ','T').replace(/(?<!Z)$/,'Z')).toISOString();
const norm=r=>({...r,ts:asIso(r.ts),speed:Number(r.speed),fuel:Number(r.fuel),engine_temp:Number(r.engine_temp),latitude:Number(r.latitude),longitude:Number(r.longitude),ignition:Number(r.ignition)});
const chTime=t=>new Date(t).toISOString().replace('T',' ').replace('Z','');
export async function makeStore(c){
 const user={id:'demo-operator',email:c.email,role:'operator',password_hash:await bcrypt.hash(c.password,10)};const catalog=vehicles(c.count);
 if(c.mode==='memory'){
  let rows=[],latest=new Map(),ack=new Set();
  const insert=async batch=>{for(const r of batch){rows.push(r);if(!latest.has(r.vehicle_id)||latest.get(r.vehicle_id).ts<=r.ts)latest.set(r.vehicle_id,r);} if(rows.length>400000)rows=rows.slice(-350000);};
  const now=Date.now(),random=rng(42);const seed=[];for(let t=now-c.history*3600000;t<=now;t+=300000)for(const v of catalog)seed.push(telemetry(v,t,random));await insert(seed);
  return {mode:c.mode,catalog,insert,user:async email=>email===user.email?user:null,latest:async()=>catalog.map(v=>({...latest.get(v.id),...v})),trend:async h=>aggregate(rows,h),history:async(id,h)=>rows.filter(r=>r.vehicle_id===id&&Date.parse(r.ts)>=Date.now()-h*3600000).sort((a,b)=>a.ts.localeCompare(b.ts)).slice(-1000),alerts:async()=>rows.filter(r=>Date.parse(r.ts)>Date.now()-86400000).flatMap(alertsFor).sort((a,b)=>b.ts.localeCompare(a.ts)).slice(0,100).map(a=>({...a,acknowledged:ack.has(a.id)})),ack:async id=>{ack.add(id);},health:async()=>({postgres:'not used',clickhouse:'not used'}),count:async()=>rows.length,close:async()=>{}};
 }
 const pool=new pg.Pool({connectionString:c.pg});const ch=createClient({url:c.chUrl,username:c.chUser,password:c.chPassword,database:c.chDb,request_timeout:30000});
 const query=async(sql,params={})=>(await ch.query({query:sql,query_params:params,format:'JSONEachRow'})).json();
 await pool.query(await readFile(new URL('../../db/postgres.sql',import.meta.url),'utf8'));
 // Schema also initialized by Compose; use configured database through the client.
 await ch.command({query:`CREATE TABLE IF NOT EXISTS telemetry (vehicle_id String, ts DateTime64(3,'UTC'), speed Float32, fuel Float32, engine_temp Float32, latitude Float64, longitude Float64, ignition UInt8) ENGINE=MergeTree PARTITION BY toYYYYMM(ts) ORDER BY (vehicle_id,ts) TTL toDateTime(ts)+INTERVAL 30 DAY`});
 for(const v of catalog)await pool.query('INSERT INTO vehicles(id,name,region,type) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO NOTHING',[v.id,v.name,v.region,v.type]);
 await pool.query('INSERT INTO app_users(id,email,password_hash,role) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO UPDATE SET email=EXCLUDED.email,password_hash=EXCLUDED.password_hash',[user.id,user.email,user.password_hash,user.role]);
 const all=(await pool.query('SELECT * FROM vehicles ORDER BY id')).rows;
 const insert=async batch=>{if(batch.length)await ch.insert({table:'telemetry',values:batch.map(r=>({...r,ts:chTime(r.ts)})),format:'JSONEachRow'});};
 const count=async()=>Number((await query('SELECT count() AS n FROM telemetry'))[0].n);
 if(!(await count())){const now=Date.now(),random=rng(42);let batch=[];for(let t=now-c.history*3600000;t<=now;t+=300000){for(const v of all)batch.push(telemetry(v,t,random));if(batch.length>=10000){await insert(batch);batch=[];}}await insert(batch);}
 return {mode:c.mode,catalog:all,insert,user:async email=>(await pool.query('SELECT * FROM app_users WHERE email=$1',[email])).rows[0],latest:async()=>{const rr=await query('SELECT t.vehicle_id AS vehicle_id, max(t.ts) AS latest_ts, argMax(t.speed,t.ts) AS speed, argMax(t.fuel,t.ts) AS fuel, argMax(t.engine_temp,t.ts) AS engine_temp, argMax(t.latitude,t.ts) AS latitude, argMax(t.longitude,t.ts) AS longitude, argMax(t.ignition,t.ts) AS ignition FROM telemetry AS t GROUP BY t.vehicle_id');const map=new Map(rr.map(({latest_ts,...r})=>[r.vehicle_id,norm({...r,ts:latest_ts})]));return all.map(v=>({...map.get(v.id),...v}));},trend:async h=>{const rr=await query(`SELECT toStartOfHour(t.ts) AS hour,count() AS samples,round(avg(speed),1) AS avgSpeed,round(avg(fuel),1) AS avgFuel,sum(toUInt32(speed>90)+toUInt32(fuel<20)+toUInt32(engine_temp>105)) AS alerts FROM telemetry AS t WHERE t.ts>=toStartOfHour(now())-toIntervalHour({hours:UInt32}-1) GROUP BY hour ORDER BY hour`,{hours:h});const map=new Map(rr.map(r=>[asIso(r.hour),r]));return aggregate([],h).map(b=>map.has(b.ts)?{...b,...Object.fromEntries(['samples','avgSpeed','avgFuel','alerts'].map(k=>[k,Number(map.get(b.ts)[k])]))}:b);},history:async(id,h)=>(await query('SELECT * FROM telemetry WHERE vehicle_id={id:String} AND ts>=now()-toIntervalHour({hours:UInt32}) ORDER BY ts DESC LIMIT 1000',{id,hours:h})).map(norm).reverse(),alerts:async()=>{const rr=(await query('SELECT * FROM telemetry WHERE ts>=now()-INTERVAL 24 HOUR AND (speed>90 OR fuel<20 OR engine_temp>105) ORDER BY ts DESC LIMIT 100')).map(norm).flatMap(alertsFor).slice(0,100);const ids=rr.map(r=>r.id);const a=new Set((await pool.query('SELECT alert_id FROM alert_ack WHERE alert_id=ANY($1::text[])',[ids])).rows.map(r=>r.alert_id));return rr.map(r=>({...r,acknowledged:a.has(r.id)}));},ack:async(id,uid)=>{await pool.query('INSERT INTO alert_ack(alert_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[id,uid]);},health:async()=>{await pool.query('SELECT 1');await query('SELECT 1');return {postgres:'up',clickhouse:'up'};},count,close:async()=>{await Promise.all([pool.end(),ch.close()]);}};
}
