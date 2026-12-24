import {createHmac,timingSafeEqual} from 'node:crypto';
import {db,ok,mp} from '../lib/base.js';
export default async function(req,res){try{
 const id=String(req.query['data.id']||'').toLowerCase();
 const s=Object.fromEntries(String(req.headers['x-signature']||'').split(',').map(x=>x.trim().split('=')));
 const h=createHmac('sha256',process.env.MP_WEBHOOK_SECRET).update(`id:${id};request-id:${req.headers['x-request-id']};ts:${s.ts};`).digest('hex');
 if(!id||!s.v1||s.v1.length!==h.length||!timingSafeEqual(Buffer.from(h),Buffer.from(s.v1)))return res.status(401).end();
 const r=await mp('/v1/payments/'+encodeURIComponent(id));
 const p=ok(await db.from('payments').select().eq('id',r.external_reference).maybeSingle());
 if(p&&r.status==='approved'&&Number(r.transaction_amount)===Number(p.valor))ok(await db.rpc('aprovar',{p:p.id}));
 if(p&&['refunded','charged_back','cancelled'].includes(r.status)){
  ok(await db.from('payments').update({status:r.status}).eq('id',p.id));
  ok(await db.from('subscriptions').update({ativa:false}).eq('payment_id',p.id))}
 res.status(200).end()
}catch(e){console.error(e);res.status(500).end()}}
