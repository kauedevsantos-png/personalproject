# E.V. em nuvem — configuração

1. Execute `database/ev-cloud.sql` no SQL Editor do Supabase. O script também cria `ev_usage`, protegida por RLS, para registrar chamadas e métricas retornadas pelo modelo.
2. Publique o Worker seguindo `cloudflare/ev-worker/README.md`.
3. Defina `EV_WORKER_URL` em `js/config.js` com a URL workers.dev.
4. Faça deploy do site na Vercel.
5. Teste chat e voz com uma conta autenticada.

A arquitetura usa Cloudflare Workers AI no plano gratuito, com cota diária limitada, e Supabase para autenticação/histórico/memórias. Não existe servidor no computador pessoal. A síntese de voz é feita pelo navegador para não gastar cota de IA; por isso a voz disponível varia por aparelho.

**Não foi possível fazer deploy nas contas do usuário nem testar credenciais reais nesta sessão.**


## Painel de consumo da E.V.
A tela da E.V. mostra solicitações, tokens retornados pelo modelo e volume de áudio enviado desde 00:00 UTC. Esses dados ajudam a observar o padrão de uso, mas **não são uma conversão em Neurons**: o Workers AI não expõe de forma garantida o total exato de Neurons por chamada neste fluxo de binding. A cota oficial de 10.000 Neurons/dia é compartilhada no nível da conta Cloudflare e deve ser conferida em Workers AI > Usage. A Cloudflare bloqueia novas inferências no plano Free quando a cota oficial acaba. O Worker identifica mensagens de limite diário e apresenta um aviso específico na interface.
