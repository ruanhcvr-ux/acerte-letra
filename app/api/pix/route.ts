import { admin, mp, PACOTES } from "@/lib/server";
export async function POST(req: Request) {
  const db = admin();
  const token = req.headers.get("authorization")?.replace("Bearer ", "") ?? "";
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) return Response.json({ erro: "Entre na sua conta." }, { status: 401 });
  const { pacote } = await req.json().catch(() => ({}));
  const p = Object.hasOwn(PACOTES, pacote) ? PACOTES[pacote] : null;
  const { data: perfil } = await db.from("perfis").select("bloqueado").eq("id", user.id).single();
  if (!p || !perfil || perfil.bloqueado) return Response.json({ erro: "Compra não permitida." }, { status: 400 });
  const { data: c } = await db.from("compras").insert({ user_id: user.id, creditos: p.creditos, valor_centavos: p.centavos }).select().single();
  if (!c) return Response.json({ erro: "Não foi possível registrar a compra." }, { status: 500 });
  const r = await mp("/v1/payments", { method: "POST", headers: { "X-Idempotency-Key": c.id }, body: JSON.stringify({
    transaction_amount: p.centavos / 100, payment_method_id: "pix", description: `${p.creditos} créditos - Acerte a Letra`,
    payer: { email: user.email }, external_reference: c.id, notification_url: `${process.env.APP_URL}/api/pix/webhook` }) });
  const d = await r.json();
  if (!r.ok) return Response.json({ erro: "O provedor recusou a cobrança." }, { status: 502 });
  await db.from("compras").update({ provedor_id: String(d.id) }).eq("id", c.id);
  const t = d.point_of_interaction.transaction_data;
  return Response.json({ id: c.id, copia: t.qr_code, qr: t.qr_code_base64 });
}
