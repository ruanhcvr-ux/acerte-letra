import { createClient } from "@supabase/supabase-js";
export const admin = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
// Preços definidos só no servidor
export const PACOTES: Record<string, { creditos: number; centavos: number }> = {
  p10: { creditos: 10, centavos: 500 }, p30: { creditos: 30, centavos: 1200 }, p80: { creditos: 80, centavos: 2500 },
};
export const mp = (path: string, init: RequestInit = {}) =>
  fetch("https://api.mercadopago.com" + path, { ...init, cache: "no-store",
    headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`, "Content-Type": "application/json", ...init.headers } });
