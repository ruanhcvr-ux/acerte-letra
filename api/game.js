import {randomInt,randomBytes,createHash} from 'node:crypto';
import {db,ok,user} from '../lib/base.js';
// [final da palavra, letras possíveis, pacote]: as 3 letras formam palavras reais
const R=[['ATO','GPR'],['ALA','BMS'],['OLA','BCM'],['ELA','TVS'],['ALO','GRT'],['ATA','LLDM'.slice(1)],['ARRO','BCJ'],['OTA','BNR'],['ICO','BMP'],
 ['ACA','FVP','animais'],['ATO','PRG','animais'],['ALO','GRT','animais']];
const view=m=>({id:m.id,opcoes:m.dica.split(','),hash:m.hash,tentativas:m.tentativas,acertou:m.acertou,pontos:m.pontos,
 mascara:[...m.palavra].map((c,i)=>i===m.pos&&m.acertou===null?'_':c),
 ...(m.acertou!==null&&{palavra:m.palavra,pos:m.pos,salt:m.salt})});
export default async function(req,res){try{
 const u=await user(req);if(!u)return res.status(401).json({erro:'Entre na sua conta.'});
 const {acao,letra,id,desafio,pack}=req.body||{};
 if(acao==='iniciar'){
  const dia=desafio?new Date(Date.now()-3*36e5).toISOString().slice(0,10):null;
  if(dia){const a=ok(await db.from('matches').select().eq('user_id',u.id).eq('desafio',dia).maybeSingle());if(a)return res.json(view(a))}
  if(pack&&!dia){const s=ok(await db.from('subscriptions').select().eq('user_id',u.id).eq('ativa',true).in('product_id',[pack,'premium']));
   if(!s.some(x=>!x.expira||new Date(x.expira)>new Date()))return res.status(403).json({erro:'Pacote não liberado.'})}
  const lista=R.filter(r=>(r[2]||null)===(pack&&!dia?pack:null));
  const r=lista[dia?createHash('sha256').update(dia).digest().readUInt32BE(0)%lista.length:randomInt(lista.length)];
  const palavra=r[1][randomInt(3)]+r[0],salt=randomBytes(16).toString('hex'),pos=0;
  const m=ok(await db.from('matches').insert({user_id:u.id,palavra,dica:[...r[1]].join(','),pos,salt,desafio:dia,hash:createHash('sha256').update(`${palavra}:${pos}:${salt}`).digest('hex')}).select().single());
  return res.json(view(m))}
 if(acao==='letra'&&/^[A-Z]$/.test(letra)){
  const m=ok(await db.from('matches').select().eq('id',id).eq('user_id',u.id).single());
  if(m.acertou!==null||!m.dica.split(',').includes(letra))return res.json(view(m));
  const t=m.tentativas+letra,hit=m.palavra[m.pos]===letra;
  const n={tentativas:t,acertou:hit,pontos:hit?10:0};
  const r=ok(await db.from('matches').update(n).eq('id',id).eq('tentativas',m.tentativas).select().maybeSingle());
  return res.json(view(r||m))}
 if(acao==='painel'){
  const h=ok(await db.from('matches').select('acertou,pontos,criado').eq('user_id',u.id).not('acertou','is',null).order('criado',{ascending:false}).limit(1000));
  return res.json({historico:h.slice(0,10),partidas:h.length,acertos:h.filter(x=>x.acertou).length,pontos:h.reduce((s,x)=>s+x.pontos,0),ranking:ok(await db.from('ranking').select())})}
 res.status(400).json({erro:'Pedido inválido.'})
}catch(e){console.error(e);res.status(500).json({erro:'Não foi possível concluir. Tente de novo.'})}}
