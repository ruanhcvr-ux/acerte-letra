"use client";
import { useEffect, useState } from "react";
import { sb } from "@/lib/client";
export default function Admin() {
  const [d, setD] = useState<any>(), [erro, setErro] = useState("");
  useEffect(() => { sb.rpc("admin_resumo").then(r => r.error ? setErro("Acesso restrito ao proprietário.") : setD(r.data)); }, []);
  if (!d) return <p>{erro || "Carregando…"}</p>;
  const { Influenciadores: inf, ...n } = d;
  return <><h1 className="text-3xl text-[#e2b443] my-4">Painel</h1>
    {Object.entries(n).map(([k, v]) => <p key={k} className="flex justify-between border-b border-[#6b5522] py-3"><span>{k}</span><b>{String(v)}</b></p>)}
    <h2 className="text-xl mt-6">Influenciadores</h2>
    {inf.map((i: any) => <p key={i.codigo} className="py-2">/?ref={i.codigo}: {i.acessos} acessos, {i.cadastros} cadastros, {i.compras} compras, comissão R$ {i.comissao}</p>)}</>;
}
