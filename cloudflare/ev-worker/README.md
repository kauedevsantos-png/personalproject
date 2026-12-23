# Publicar o backend da E.V. na Cloudflare (plano gratuito)

## 1. Criar o Worker
- Crie uma conta Cloudflare e abra Workers & Pages.
- Instale Node.js LTS no computador usado apenas para publicar (não precisa ficar ligado depois).
- Nesta pasta execute `npm install` e `npx wrangler login`.
- Edite `wrangler.toml`: `APP_ORIGIN` deve ser a URL exata do seu site Vercel; `SUPABASE_ANON_KEY` deve ser a chave pública publishable/anon do projeto.
- Execute `npx wrangler deploy`.
- Copie a URL `https://...workers.dev` gerada.

## 2. Conectar o frontend
- Em `js/config.js`, preencha `EV_WORKER_URL` com a URL do Worker.
- Publique novamente o Personal Project na Vercel.

## 3. Banco
- No Supabase > SQL Editor, execute `database/ev-cloud.sql` que está na raiz do ZIP.

## 4. Segurança
- O Worker valida o token do usuário no Supabase antes de aceitar chat ou áudio.
- Não use `service_role` em nenhum lugar. A chave publishable/anon não concede acesso sem as políticas RLS.
- Configure `APP_ORIGIN` para o domínio exato do seu projeto, sem barra final.

## Limites importantes do plano gratuito
Workers AI inclui 10.000 Neurons por dia. Ao atingir o limite no plano Free, as inferências param até o reset; não há cobrança automática para continuar no plano Free. O modelo de chat e Whisper compartilham essa cota.
- Chat usa `@cf/ibm-granite/granite-4.0-h-micro` com resposta limitada a 260 tokens.
- Transcrição usa Whisper large-v3-turbo.
- A fala de resposta usa `speechSynthesis` do navegador/dispositivo para evitar consumir cota de TTS. A voz feminina e a qualidade variam conforme as vozes instaladas no aparelho.
- Voz contínua depende de microfone, HTTPS, MediaRecorder e suporte do navegador. A implementação detecta pausas e envia trechos de áudio ao Worker; não é uma ligação full-duplex de latência zero.

## Teste
Depois de configurar, entre no Personal Project, abra E.V., crie uma conversa e envie uma mensagem. Teste o modo de voz em Chrome/Edge primeiro. Verifique Workers AI > Usage para acompanhar a cota.


## Registro de consumo
O Worker grava cada chamada bem-sucedida em `public.ev_usage` usando o token autenticado do usuário. A tabela tem RLS e cada pessoa só pode consultar os próprios registros. O painel do frontend exibe solicitações, tokens informados pela resposta e bytes de áudio. Isso é um monitor operacional, não uma leitura exata de Neurons. A medição oficial fica em Cloudflare Dashboard > Workers AI > Usage. Quando a API retornar erro de cota diária, o Worker devolve `DAILY_QUOTA_REACHED` sem sugerir upgrade ou cobrança.
