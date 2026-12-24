import {db,ok,user,mp} from '../lib/base.js';
export default async function(req,res){try{
 const u=await user(req);if(!u)return res.status(401).json({erro:'Entre na sua conta.'});
 const prod=ok(await db.from('products').select().eq('id',req.body?.produto).single());
 let p=ok(await db.from('payments').select().eq('user_id',u.id).eq('product_id',prod.id).eq('status','pending').gte('criado',new Date(Date.now()-25*6e4).toISOString()).limit(1))[0];
 if(!p)p=ok(await db.from('payments').insert({user_id:u.id,product_id:prod.id,valor:prod.preco}).select().single());
 if(!p.qr){
  const r=await mp('/v1/payments',{method:'POST',headers:{'X-Idempotency-Key':p.id},body:JSON.stringify({transaction_amount:Number(p.valor),description:prod.nome,payment_method_id:'pix',payer:{email:u.email},external_reference:p.id,notification_url:process.env.SITE_URL+'/api/webhook'})});
  const t=r.point_of_interaction.transaction_data;
  p=ok(await db.from('payments').update({mp_id:String(r.id),qr:t.qr_code,qr_img:t.qr_code_base64}).eq('id',p.id).select().single())}
 res.json({qr:p.qr,img:p.qr_img,valor:p.valor})
}catch(e){console.error(e);res.status(500).json({erro:'Não foi possível gerar o Pix.'})}}
