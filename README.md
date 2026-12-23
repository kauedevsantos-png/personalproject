# PERSONAL PROJECT

Sistema pessoal de desenvolvimento — HTML5, CSS3, JavaScript ES Modules e Supabase.

## O que está implementado

- Interface de comando escura, responsiva, com navegação desktop/mobile.
- Cadastro, login, sessão persistente, logout e solicitação de recuperação de senha pelo Supabase Auth.
- 13 áreas de desenvolvimento com formulários e persistência no banco: força, condicionamento, combate/Muay Thai, inteligência, conhecimentos gerais, comunicação, psicologia, investigação, sobrevivência, tecnologia, estratégia, Bíblia e inglês.
- Dashboard com dados reais (tarefas, compromissos, flashcards e objetivos); sem métricas fictícias.
- Tarefas, hábitos, agenda semanal e itens recorrentes em dois perfis de rotina.
- Flashcards com fila diária, revelação da resposta, avaliação de lembrança, intervalos adaptativos e histórico.
- Objetivos pessoais, registros de evolução e exportação JSON/CSV.
- SQL com tabelas, índices, gatilho de perfil, seeds e RLS por usuário.

## Requisitos antes de usar

Este ZIP não contém credenciais do seu Supabase. Para conectar sua conta:

1. Crie um projeto em https://supabase.com/.
2. Abra **Project Settings → API** e copie Project URL e a chave pública `anon`/`publishable`.
3. Edite `js/config.js`:

```js
export const SUPABASE_URL = 'https://SEU-PROJETO.supabase.co';
export const SUPABASE_ANON_KEY = 'SUA_CHAVE_PUBLICA_ANON';
```

Nunca use `service_role` no navegador ou neste arquivo.

## Ordem de instalação do banco

No Supabase, abra **SQL Editor** e execute, nesta ordem:

1. `database/schema.sql`
2. `database/policies.sql`
3. `database/seed.sql`

Confirme que as tabelas foram criadas. As políticas RLS devem estar habilitadas nas tabelas pessoais.

## Executar localmente

Não abra `index.html` com `file://`, pois o projeto usa módulos ES. Sirva a pasta por um servidor HTTP local, por exemplo:

```bash
npx serve .
```

ou use a extensão Live Server do VS Code. A biblioteca Supabase JS v2 é carregada do CDN oficial; é necessária conexão com a internet.

## Publicar na Vercel

1. Envie a pasta para um repositório GitHub.
2. Importe o repositório na Vercel.
3. Framework preset: **Other**; Build Command vazio; Output Directory `.`.
4. Publique. Como a configuração está em `js/config.js`, atualize esse arquivo antes do deploy e envie a alteração.
5. Em Supabase → Authentication → URL Configuration, defina a URL publicada como Site URL e inclua a URL de preview/produção em Redirect URLs.

## Recuperação de senha

Configure em Supabase Auth → URL Configuration as URLs autorizadas. O link retorna ao endereço da aplicação; o fluxo de atualização usa a sessão de recuperação do Supabase.

## Segurança e privacidade

- A chave pública anon/publishable pode estar no frontend; a `service_role` nunca.
- Execute `policies.sql`; frontend sozinho não protege dados.
- Registros pessoais usam `user_id` e políticas `auth.uid() = user_id`.
- Diário e registros emocionais ficam sob RLS.
- Exporte seus dados periodicamente. JSON/CSV são exportações do usuário, não backup integral do banco.
- Não armazene segredos, senhas de terceiros ou informações que não deseja manter no serviço.

## Limitações conhecidas e transparência

- Não posso testar autenticação, RLS entre duas contas ou gravação no seu projeto real sem acesso ao Supabase configurado. Faça os testes descritos abaixo antes de inserir dados pessoais importantes.
- O perfil de rotina oferece cadastro de blocos por dia/perfil; a visualização de calendário mostra eventos datados. A detecção automática avançada de conflitos entre blocos recorrentes e eventos ainda precisa ser validada/expandida.
- O módulo de inglês oferece cadastro de vocabulário; não há reconhecimento de fala, áudio de pronúncia ou avaliação automática de listening/speaking.
- O módulo bíblico organiza registros pessoais; não inclui texto bíblico licenciado nem citações automáticas.
- Os módulos de condicionamento e combate compartilham o registro de sessão de treino; use o campo Tipo para classificar a atividade.
- O centro de conquistas contém critérios iniciais no banco, mas desbloqueio automático e relatórios mensais automatizados não estão ativos.
- A exportação JSON tenta coletar todas as tabelas previstas; tabelas sem dados/sem permissão devem ser verificadas no console e no retorno.

## Checklist de validação antes de uso real

- [ ] Configurar URL e chave pública no `js/config.js`.
- [ ] Executar os três SQLs na ordem documentada.
- [ ] Criar conta e confirmar e-mail conforme a configuração do Auth.
- [ ] Sair e entrar novamente; confirmar persistência de sessão.
- [ ] Testar recuperação de senha com uma conta de teste.
- [ ] Criar, editar e excluir um registro em cada módulo.
- [ ] Criar flashcard, revisar, avaliar e conferir `review_logs` e próxima data.
- [ ] Criar tarefas, hábitos e eventos; conferir datas e fuso horário.
- [ ] Criar duas contas diferentes e verificar que nenhuma acessa dados da outra.
- [ ] Testar exportação JSON/CSV.
- [ ] Testar em celular e desktop e verificar o console do navegador.

## Estrutura

```text
PERSONAL-PROJECT/
├── index.html
├── css/ (style, dashboard, modules, responsive)
├── js/ (app, auth, supabase, database, router, notifications, config)
│   ├── modules/ (13 áreas e rotinas)
│   └── utils/ (datas, validação, formatação, exportação)
├── database/ (schema, policies, seed)
└── README.md
```


## E.V. em nuvem
Consulte `EV-CLOUD-SETUP.md` para configurar a assistente na Cloudflare Workers AI e Supabase.
