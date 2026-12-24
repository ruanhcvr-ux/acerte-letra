import {db,ok,user,mp} from '../lib/base.js';
export default async function(req,res){try{
 const u=await user(req);
 if(!u||!ok(await db.from('admins').select().eq('user_id',u.id).maybeSingle()))return res.status(403).json({erro:'Acesso negado.'});
 const b=req.body||{},log=a=>db.from('admin_log').insert({admin_id:u.id,acao:a});
 if(b.acao==='palavra'){ok(await db.from('words').insert({palavra:String(b.palavra).toUpperCase(),dica:b.dica,pack:b.pack||null}));await log('palavra '+b.palavra)}
 if(b.acao==='reembolso'){const p=ok(await db.from('payments').select().eq('id',b.id).eq('status','approved').single());
  await mp(`/v1/payments/${p.mp_id}/refunds`,{method:'POST',headers:{'X-Idempotency-Key':'r-'+p.id},body:'{}'});
  ok(await db.from('payments').update({status:'refunded'}).eq('id',p.id));ok(await db.from('subscriptions').update({ativa:false}).eq('payment_id',p.id));await log('reembolso '+p.id)}
 const n=async t=>(await db.from(t).select('*',{count:'exact',head:true})).count;
 const pg=ok(await db.from('payments').select('id,product_id,valor,status,criado').order('criado',{ascending:false}).limit(1000));
 res.json({usuarios:await n('profiles'),partidas:await n('matches'),assinaturas:await n('subscriptions'),faturamento:pg.filter(x=>x.status==='approved').reduce((s,x)=>s+Number(x.valor),0),pagamentos:pg.slice(0,30)})
}catch(e){console.error(e);res.status(500).json({erro:'Falha na operação.'})}}
