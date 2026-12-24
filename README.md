# Acerte a Letra

## Configurar
1. Crie um projeto no Supabase e rode `supabase/schema.sql` no SQL Editor.
2. Em Authentication > URL Configuration, informe a URL do site.
3. Copie `.env.example` para `.env.local` e preencha.
4. No Mercado Pago, crie uma aplicação, ative Pix (exige chave Pix na conta), configure o webhook de pagamentos para `APP_URL/api/pix/webhook` e copie a assinatura secreta.
5. `npm install && npm run dev`. Para publicar: GitHub e Vercel, com as mesmas variáveis.

## Administrador, palavras e influenciadores
- Após se cadastrar: `update perfis set admin=true where id=(select id from auth.users where email='SEU_EMAIL');` Painel em `/admin`.
- Palavras, bloqueio (`perfis.bloqueado`) e influenciadores são editados no Table Editor do Supabase.

## Cancelamento e reembolso (rascunho, revisar com advogado)
Cobrança Pix não paga não gera créditos. Compras não usadas podem ser reembolsadas em até 7 dias; o estorno é feito no Mercado Pago e o webhook retira os créditos.

## Pendente
Telas de edição de palavras/usuários/campanhas, despesas e resultado operacional, relatórios por período, log administrativo, sons, política de privacidade e testes automatizados.
Se o estorno ocorrer após o uso, o saldo vai a zero.

## Roteiro de testes (com credenciais)
Cadastro, login, recuperação; Pix e webhook (saldo sobe uma única vez); partida e histórico; `/admin` com conta comum deve negar; `/?ref=CODIGO`; celular e computador.
