import {DurableObject} from 'cloudflare:workers'
import {draw} from './render.mjs'
import start from './inicio.json' with {type:'json'}
export class Visits extends DurableObject {
 constructor(ctx,env){
  super(ctx,env)
  this.sql=ctx.storage.sql
  this.sql.exec("CREATE TABLE IF NOT EXISTS countries (code TEXT PRIMARY KEY, n INTEGER NOT NULL)")
  if(!this.sql.exec("SELECT 1 FROM countries LIMIT 1").toArray().length){
   ctx.storage.transactionSync(()=>{
    for(const [cc,n] of Object.entries(start)) this.sql.exec("INSERT INTO countries VALUES (?,?)",cc,n)
   })
  }
 }
 count(cc){
  if(cc) this.sql.exec("INSERT INTO countries VALUES (?,1) ON CONFLICT(code) DO UPDATE SET n=n+1",cc)
  return Object.fromEntries(this.sql.exec("SELECT code,n FROM countries ORDER BY n DESC,rowid").toArray().map(r=>[r.code,r.n]))
 }
}
export default {
 async fetch(req,env){
  const path=new URL(req.url).pathname
  if(!['/','/visitas.png','/preview.png'].includes(path)) return new Response(null,{status:404})
  const headers={'Content-Type':'image/png','Cache-Control':'no-store, max-age=0','Access-Control-Allow-Origin':'*'}
  if(req.method==='HEAD')return new Response(null,{headers})
  if(req.method!=='GET')return new Response(null,{status:405})
  const country=req.cf?.country||'XX'
  const add=path==='/visitas.png'&&!/bot|crawler|spider|preview/i.test(req.headers.get('User-Agent')||'')
  const counts=await env.COUNTER.getByName('arloxt').count(add?(/^[A-Z]{2}$/.test(country)?country:'XX'):null)
  return new Response(draw(counts),{headers})
 }
}
