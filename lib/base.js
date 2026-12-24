import {createClient} from '@supabase/supabase-js';
export const db=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY);
export const ok=r=>{if(r.error)throw r.error;return r.data};
export async function user(req){const t=(req.headers.authorization||'').slice(7);const {data}=await db.auth.getUser(t);return data?.user}
export async function mp(path,opt={}){const r=await fetch('https://api.mercadopago.com'+path,{...opt,headers:{Authorization:'Bearer '+process.env.MP_ACCESS_TOKEN,'Content-Type':'application/json',...opt.headers}});const j=await r.json();if(!r.ok)throw new Error(j.message||'Erro no Mercado Pago');return j}
