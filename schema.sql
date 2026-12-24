create table profiles(id uuid primary key references auth.users on delete cascade, nome text not null default 'Jogador', criado timestamptz default now());
create table admins(user_id uuid primary key references auth.users);
create table words(id serial primary key, palavra text not null check(palavra ~ '^[A-Z]{3,12}$'), dica text not null, pack text);
create table matches(id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users, palavra text not null, dica text, pos int not null, salt text not null, hash text not null, tentativas text not null default '', acertou boolean, pontos int not null default 0, desafio date, criado timestamptz default now(), unique(user_id,desafio));
create table products(id text primary key, nome text not null, preco numeric(10,2) not null check(preco>0), dias int);
create table payments(id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users, product_id text not null references products, valor numeric(10,2) not null, mp_id text unique, qr text, qr_img text, status text not null default 'pending', criado timestamptz default now());
create table subscriptions(payment_id uuid primary key references payments, user_id uuid not null, product_id text not null, expira timestamptz, ativa boolean not null default true);
create table transactions(id bigserial primary key, payment_id uuid references payments, evento text not null, criado timestamptz default now());
create table admin_log(id bigserial primary key, admin_id uuid, acao text, criado timestamptz default now());

-- RLS em tudo: sem política, só o servidor (service role) acessa
do $$ declare t text; begin foreach t in array array['profiles','admins','words','matches','products','payments','subscriptions','transactions','admin_log'] loop execute format('alter table %I enable row level security',t); end loop; end $$;
create policy p_prod on products for select using(true);
create policy p_prof on profiles for select using(auth.uid()=id);
create policy p_pay on payments for select using(auth.uid()=user_id);
create policy p_sub on subscriptions for select using(auth.uid()=user_id);

create function novo_usuario() returns trigger language plpgsql security definer set search_path=public as $$ begin insert into profiles(id,nome) values(new.id,'Jogador '||left(new.id::text,4)); return new; end $$;
create trigger on_user after insert on auth.users for each row execute function novo_usuario();

-- aprovação atômica: webhook repetido não entrega duas vezes
create function aprovar(p uuid) returns void language plpgsql as $$ declare r payments; d int; begin
 update payments set status='approved' where id=p and status='pending' returning * into r;
 if r.id is null then return; end if;
 select dias into d from products where id=r.product_id;
 insert into subscriptions values(r.id,r.user_id,r.product_id,now()+make_interval(days=>d),true);
 insert into transactions(payment_id,evento) values(r.id,'aprovado'); end $$;
revoke execute on function aprovar(uuid) from public,anon,authenticated;
grant execute on function aprovar(uuid) to service_role;

create view ranking as select p.nome, sum(m.pontos) pontos from matches m join profiles p on p.id=m.user_id group by p.id,p.nome order by 2 desc limit 20;
revoke all on ranking from anon,authenticated;

insert into products values('premium','Premium por 30 dias',9.90,30),('animais','Pacote Animais',4.90,null);
insert into words(palavra,dica,pack) values('UVA','Fruta em cacho',null),('CASA','Lugar onde se mora',null),('LIVRO','Tem páginas',null),('PRAIA','Areia e mar',null),('NUVEM','Fica no céu',null),('GIRAFA','Pescoço longo','animais'),('TUCANO','Bico grande','animais');

-- Permissões exigidas pelo Supabase: só o servidor acessa as tabelas
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
