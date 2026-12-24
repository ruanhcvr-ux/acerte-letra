create table influenciadores(codigo text primary key, nome text not null, comissao_pct numeric not null check(comissao_pct between 0 and 100), acessos int not null default 0);
create table perfis(id uuid primary key references auth.users on delete cascade, nome text not null, telefone text not null,
  saldo int not null default 0 check(saldo>=0), bloqueado boolean not null default false, admin boolean not null default false,
  indicado_por text references influenciadores, criado_em timestamptz not null default now());
create table niveis(id text primary key, nome text, custo int check(custo>0), pontos int, ordem int);
create table palavras(id serial primary key, nivel text references niveis, mascara text not null, dica text not null,
  opcoes text[] not null check(cardinality(opcoes)=4), correta text not null check(correta=any(opcoes)), ativa boolean default true);
create table partidas(id uuid primary key default gen_random_uuid(), user_id uuid not null references perfis, palavra_id int references palavras,
  custo int, sal text, hash text, escolha text, acertou boolean, pontos int default 0, criado_em timestamptz default now(), fim timestamptz);
create unique index uma_aberta on partidas(user_id) where fim is null;
create table compras(id uuid primary key default gen_random_uuid(), user_id uuid not null references perfis, creditos int, valor_centavos int,
  provedor_id text unique, status text not null default 'pendente', criado_em timestamptz default now(), pago_em timestamptz);

-- Segurança: o navegador nunca escreve nas tabelas, só chama funções.
alter table influenciadores enable row level security; alter table perfis enable row level security;
alter table niveis enable row level security; alter table palavras enable row level security;
alter table partidas enable row level security; alter table compras enable row level security;
create policy p1 on perfis for select using(id=auth.uid());
create policy p2 on niveis for select using(true);
create policy p3 on compras for select using(user_id=auth.uid());

create function novo_usuario() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into perfis(id,nome,telefone,indicado_por) values(new.id,
  coalesce(new.raw_user_meta_data->>'nome',''), coalesce(new.raw_user_meta_data->>'telefone',''),
  (select codigo from influenciadores where codigo=new.raw_user_meta_data->>'ref'));
return new; end $$;
create trigger ao_cadastrar after insert on auth.users for each row execute function novo_usuario();

create function iniciar(p_nivel text) returns json language plpgsql security definer set search_path=public as $$
declare u perfis; n niveis; w palavras; p partidas; s text:=gen_random_uuid()::text;
begin
  select * into u from perfis where id=auth.uid() for update;
  if u.id is null or u.bloqueado then raise exception 'Conta indisponível'; end if;
  select * into p from partidas where user_id=u.id and fim is null;  -- retoma sem cobrar de novo
  if p.id is null then
    select * into n from niveis where id=p_nivel;
    select * into w from palavras where nivel=p_nivel and ativa order by random() limit 1;
    if w.id is null then raise exception 'Nível sem palavras'; end if;
    if u.saldo<n.custo then raise exception 'Créditos insuficientes'; end if;
    update perfis set saldo=saldo-n.custo where id=u.id;
    insert into partidas(user_id,palavra_id,custo,sal,hash) values(u.id,w.id,n.custo,s,
      encode(sha256(convert_to(s||':'||w.correta,'UTF8')),'hex')) returning * into p;
  else select * into w from palavras where id=p.palavra_id; end if;
  return json_build_object('id',p.id,'mascara',w.mascara,'dica',w.dica,'opcoes',w.opcoes,'hash',p.hash);
end $$;

create function responder(p_partida uuid, p_letra text) returns json language plpgsql security definer set search_path=public as $$
declare p partidas; w palavras; ok boolean; pts int;
begin
  select * into p from partidas where id=p_partida and user_id=auth.uid() and fim is null for update;
  if p.id is null then raise exception 'Partida inválida'; end if;
  select * into w from palavras where id=p.palavra_id;
  if not p_letra=any(w.opcoes) then raise exception 'Letra inválida'; end if;
  ok := p_letra=w.correta;
  select case when ok then pontos else 0 end into pts from niveis where id=w.nivel;
  update partidas set escolha=p_letra, acertou=ok, pontos=pts, fim=now() where id=p.id;
  return json_build_object('acertou',ok,'correta',w.correta,'sal',p.sal,'pontos',pts);
end $$;

create function historico() returns table(quando timestamptz, mascara text, escolha text, acertou boolean, custo int, pontos int)
language sql security definer set search_path=public as $$
  select p.fim,w.mascara,p.escolha,p.acertou,p.custo,p.pontos from partidas p join palavras w on w.id=p.palavra_id
  where p.user_id=auth.uid() and p.fim is not null order by p.fim desc limit 20 $$;

create function registrar_acesso(p_codigo text) returns void language sql security definer set search_path=public as
$$ update influenciadores set acessos=acessos+1 where codigo=p_codigo $$;

-- Só o webhook (service_role). Idempotente.
create function atualizar_compra(p_id uuid, p_provedor text, p_centavos int, p_status text) returns void
language plpgsql security definer set search_path=public as $$
declare c compras;
begin
  select * into c from compras where id=p_id and provedor_id=p_provedor for update;
  if c.id is null then raise exception 'Compra não encontrada'; end if;
  if p_status='approved' and c.status='pendente' and c.valor_centavos=p_centavos then
    update compras set status='pago', pago_em=now() where id=c.id;
    update perfis set saldo=saldo+c.creditos where id=c.user_id;
  elsif p_status in('refunded','charged_back') and c.status='pago' then
    update compras set status='estornado' where id=c.id;
    update perfis set saldo=greatest(saldo-c.creditos,0) where id=c.user_id;
  end if;
end $$;
revoke execute on function atualizar_compra from public, anon, authenticated;
grant execute on function atualizar_compra to service_role;

create function admin_resumo() returns json language plpgsql security definer set search_path=public as $$
begin
  if not exists(select 1 from perfis where id=auth.uid() and admin) then raise exception 'Acesso negado'; end if;
  return json_build_object(
   'Usuários',(select count(*) from perfis),
   'Novos (7 dias)',(select count(*) from perfis where criado_em>now()-interval '7 days'),
   'Ativos (7 dias)',(select count(distinct user_id) from partidas where criado_em>now()-interval '7 days'),
   'Partidas',(select count(*) from partidas),
   'Créditos vendidos',(select coalesce(sum(creditos),0) from compras where status='pago'),
   'Faturamento (R$)',(select coalesce(sum(valor_centavos),0)/100.0 from compras where status='pago'),
   'Influenciadores',(select coalesce(json_agg(t),'[]') from (select i.codigo,i.acessos,count(distinct u.id) cadastros,
      count(c.id) compras, round(coalesce(sum(c.valor_centavos),0)*i.comissao_pct/10000,2) comissao
      from influenciadores i left join perfis u on u.indicado_por=i.codigo
      left join compras c on c.user_id=u.id and c.status='pago' group by i.codigo) t));
end $$;

insert into niveis values('facil','Fácil',1,10,1),('medio','Médio',2,25,2),('dificil','Difícil',3,50,3),('especialista','Especialista',5,100,4);
-- A dica deve deixar só UMA alternativa correta.
insert into palavras(nivel,mascara,dica,opcoes,correta) values
('facil','CA_A','Lugar onde se mora','{S,R,M,T}','S'),
('facil','BO_A','Brinquedo redondo','{L,T,C,I}','L'),
('medio','JA_ELA','Abertura na parede para entrar luz','{N,V,M,R}','N'),
('medio','CA_ELO','Animal com corcovas','{M,B,T,N}','M'),
('dificil','EXCE_ÃO','O que foge à regra','{Ç,S,C,X}','Ç'),
('dificil','PRIVILÉ_IO','Vantagem concedida a poucos','{G,J,Z,H}','G'),
('especialista','IDIOSSINCRA_IA','Maneira própria de reagir de cada pessoa','{S,Z,C,Ç}','S'),
('especialista','E_CEÇÃO','Aquilo que se excetua','{X,S,Z,C}','X');
