import { createHmac, timingSafeEqual } from "crypto";
import { admin, mp } from "@/lib/server";
export async function POST(req: Request) {
  const id = new URL(req.url).searchParams.get("data.id") ?? "";
  const sig = Object.fromEntries((req.headers.get("x-signature") ?? "").split(",").map(x => x.trim().split("=")));
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (!secret || !/^\d+$/.test(id)) return new Response(null, { status: 400 });
  const esperado = createHmac("sha256", secret).update(`id:${id};request-id:${req.headers.get("x-request-id")};ts:${sig.ts};`).digest("hex");
  const a = Buffer.from(esperado), b = Buffer.from(sig.v1 ?? "");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return new Response(null, { status: 401 });
  // Nunca confia no corpo: consulta o provedor
  const r = await mp(`/v1/payments/${id}`);
  if (!r.ok) return new Response(null, { status: 502 });
  const d = await r.json();
  const { error } = await admin().rpc("atualizar_compra", { p_id: d.external_reference, p_provedor: id,
    p_centavos: Math.round(d.transaction_amount * 100), p_status: d.status });
  return new Response(null, { status: error ? 500 : 200 });
}
