"use client";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/client";

export default function Home() {
  const [logado, setLogado] = useState(false), [modo, setModo] = useState("entrar"), [msg, setMsg] = useState("");
  const [perfil, setPerfil] = useState<any>(), [niveis, setNiveis] = useState<any[]>([]), [jogo, setJogo] = useState<any>();
  const [res, setRes] = useState<any>(), [pix, setPix] = useState<any>(), [hist, setHist] = useState<any[]>([]);
  const [compras, setCompras] = useState<any[]>([]), [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    const [p, n, h, c] = await Promise.all([sb.from("perfis").select().maybeSingle(), sb.from("niveis").select().order("ordem"),
      sb.rpc("historico"), sb.from("compras").select().order("criado_em", { ascending: false })]);
    setPerfil(p.data); setNiveis(n.data ?? []); setHist(h.data ?? []); setCompras(c.data ?? []);
  }, []);
  useEffect(() => {
    const ref = new URLSearchParams(location.search).get("ref");
    if (ref) { localStorage.setItem("ref", ref); sb.rpc("registrar_acesso", { p_codigo: ref }).then(); }
    const { data } = sb.auth.onAuthStateChange((ev, s) => {
      setLogado(!!s); if (ev === "PASSWORD_RECOVERY") setModo("nova");
      if (s) setTimeout(carregar, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [carregar]);
  useEffect(() => { if (!pix) return; const t = setInterval(carregar, 5000); return () => clearInterval(t); }, [pix, carregar]);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setMsg("");
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const r = modo === "entrar" ? await sb.auth.signInWithPassword({ email: f.email, password: f.senha })
      : modo === "cadastrar" ? await sb.auth.signUp({ email: f.email, password: f.senha,
          options: { data: { nome: f.nome, telefone: f.telefone, ref: localStorage.getItem("ref") } } })
      : modo === "recuperar" ? await sb.auth.resetPasswordForEmail(f.email, { redirectTo: location.origin })
      : await sb.auth.updateUser({ password: f.senha });
    if (r.error) return setMsg("Não deu certo: " + r.error.message);
    if (modo === "cadastrar" || modo === "recuperar") setMsg("Confira seu e-mail para continuar.");
    if (modo === "nova") setModo("entrar");
  }
  async function chamar(fn: string, args: object, ok: (d: any) => void) {
    setOcupado(true); setMsg("");
    const { data, error } = await sb.rpc(fn, args);
    if (error) setMsg(error.message); else ok(data);
    await carregar(); setOcupado(false);
  }
  async function comprar(pacote: string) {
    setOcupado(true); setMsg("");
    const { data } = await sb.auth.getSession();
    const r = await fetch("/api/pix", { method: "POST", body: JSON.stringify({ pacote }), headers: { Authorization: `Bearer ${data.session?.access_token}` } });
    const d = await r.json().catch(() => ({ erro: "Falha no servidor." }));
    if (r.ok) setPix(d); else setMsg(d.erro);
    setOcupado(false);
  }
  const titulo = <h1 className="text-4xl text-center text-[#e2b443] my-6">Acerte a Letra</h1>;
  const aviso = <p role="status" className="text-center text-red-400 my-3">{msg}</p>;

  if (!logado || modo === "nova") return <>{titulo}
    <form onSubmit={enviar} className="grid gap-3">
      {modo === "cadastrar" && <><input name="nome" placeholder="Nome completo" required /><input name="telefone" type="tel" placeholder="Telefone" required /></>}
      {modo !== "nova" && <input name="email" type="email" placeholder="E-mail" required />}
      {modo !== "recuperar" && <input name="senha" type="password" placeholder={modo === "nova" ? "Nova senha" : "Senha"} minLength={8} required />}
      {modo === "cadastrar" && <label className="text-sm"><input type="checkbox" required className="!w-auto mr-2" />Autorizo o uso destes dados para criar e proteger minha conta (LGPD).</label>}
      <button className="ouro">{({ entrar: "Entrar", cadastrar: "Criar conta", recuperar: "Enviar link", nova: "Salvar senha" } as any)[modo]}</button>
    </form>{aviso}
    <div className="flex justify-center gap-3">{[["entrar", "Entrar"], ["cadastrar", "Criar conta"], ["recuperar", "Esqueci a senha"]].map(([m, t]) =>
      <button key={m} onClick={() => setModo(m)} className="underline">{t}</button>)}</div></>;

  return <>{titulo}
    <div className="flex justify-between items-center"><b>Saldo: {perfil?.saldo ?? "…"} créditos</b><button className="linha" onClick={() => sb.auth.signOut()}>Sair</button></div>{aviso}
    {jogo ? <section className="text-center">
      <div className="flex justify-center gap-1 my-6">{[...jogo.mascara].map((l: string, i: number) =>
        <span key={i} className={"peca " + (l === "_" ? "vazia" : "")}>{l === "_" ? res?.correta ?? "?" : l}</span>)}</div>
      <p className="mb-4">{jogo.dica}</p>
      <div className="grid grid-cols-4 gap-3">{jogo.opcoes.map((l: string) =>
        <button key={l} disabled={!!res || ocupado} className="ouro text-2xl" onClick={() => chamar("responder", { p_partida: jogo.id, p_letra: l }, setRes)}>{l}</button>)}</div>
      <p className="text-xs break-all mt-4 opacity-70">Código de verificação (SHA-256): {jogo.hash}</p>
      {res && <><h2 className="text-2xl my-3">{res.acertou ? `Acertou! +${res.pontos} pontos` : `Errou. Era ${res.correta}`}</h2>
        <p className="text-xs break-all mb-3">Para conferir, calcule o SHA-256 de {res.sal}:{res.correta}</p>
        <button className="linha w-full" onClick={() => { setJogo(null); setRes(null); }}>Voltar aos níveis</button></>}
    </section> : <section className="grid gap-3">{niveis.map(n =>
      <button key={n.id} disabled={ocupado} className="linha flex justify-between items-center" onClick={() => chamar("iniciar", { p_nivel: n.id }, setJogo)}>
        <span>{n.nome}</span><span className="text-sm">custa {n.custo}, vale {n.pontos} pontos</span></button>)}
      <p className="text-sm opacity-70">São 4 alternativas e só uma responde à dica. Ao chutar sem saber, a chance é de 25%.</p>
      <h2 className="text-xl mt-6">Comprar créditos</h2>
      <p className="text-sm">Créditos servem só para jogar. Não viram dinheiro, não há prêmios nem saque.</p>
      <div className="grid grid-cols-3 gap-2">{[["p10", "10 por R$ 5"], ["p30", "30 por R$ 12"], ["p80", "80 por R$ 25"]].map(([id, t]) =>
        <button key={id} disabled={ocupado} className="ouro" onClick={() => comprar(id)}>{t}</button>)}</div>
      {pix && (compras.find(c => c.id === pix.id)?.status === "pago" ? <p>Pagamento confirmado.</p> : <div className="grid gap-2 justify-items-center">
        <img alt="QR Code Pix" width={220} src={`data:image/png;base64,${pix.qr}`} />
        <button className="linha" onClick={() => navigator.clipboard.writeText(pix.copia)}>Copiar código Pix</button><p>Aguardando confirmação</p></div>)}
      <h2 className="text-xl mt-6">Compras</h2>{compras.map(c => <p key={c.id} className="text-sm">{new Date(c.criado_em).toLocaleString("pt-BR")}: {c.creditos} créditos, R$ {(c.valor_centavos / 100).toFixed(2)}, {c.status}<br /><span className="opacity-60">ID {c.id}</span></p>)}
      <h2 className="text-xl mt-6">Partidas</h2>{hist.map((h, i) => <p key={i} className="text-sm">{h.mascara}: {h.escolha}, {h.acertou ? "acerto" : "erro"}, {h.pontos} pontos</p>)}
    </section>}</>;
}
