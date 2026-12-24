# QualaLetra
## Publicar (testes)
1. Supabase: rode `schema.sql` no SQL Editor. Em Auth > URL Configuration, informe a URL do site.
2. Preencha `config.js` (URL e chave anon).
3. Vercel: importe a pasta e cadastre as variáveis de `.env.example`.
4. Mercado Pago: use credenciais de teste; cadastre o webhook `https://SEU-SITE/api/webhook` (evento Pagamentos) e copie o segredo.
5. Admin: após entrar uma vez, rode `insert into admins select id from auth.users where email='voce@exemplo.com';`

## Situação
- Escrito, mas NÃO testado com Supabase, Vercel ou Mercado Pago (só conferência de sintaxe).
- Depende de credenciais: login, partidas, ranking, Pix, webhook, reembolso, painel.
- Não feito: anúncios, patrocínios, edição/exclusão de conteúdo, configurações gerais, limite de requisições (antifraude além de assinatura, valor e idempotência).
- Resultados das partidas ficam na tabela `matches`.
- Revisar com advogado: termos de uso, privacidade (LGPD), reembolso, identificação do vendedor, uso por menores.
