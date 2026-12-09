# Prospecta CRM

CRM para organizar empresas, contatos, campanhas de e-mail e follow-ups.

## Envios Inteligentes

Importação de PDFs, identificação local por CNPJ, revisão obrigatória e fila independente de e-mails por documento. Antes de disponibilizar, aplicar a migração `20261008000000_smart_sends.sql`, criar bucket privado e configurar Cloudflare Access. Consulte [implantação, limites, autenticação e testes](docs/smart-sends.md) e a [auditoria prévia](docs/smart-sends-audit.md). O módulo não envia após upload; requer confirmação explícita.

## Requisitos

- Node.js 22.13 ou superior
- Corepack habilitado

## Desenvolvimento

```powershell
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

Abra `http://localhost:5173` no navegador. Defina `SMART_SEND_ALLOW_LOCAL=true` no `.env` local; sem isso, todas as APIs recusam a requisição.

## Autenticação

O CRM tem login próprio com Google em `/login`; a landing é pública. Para ligar:

1. No Google Cloud, no cliente OAuth já usado pelo Gmail, adicione o URI de redirecionamento `https://SEU-DOMINIO/auth/google/callback`.
2. No Worker, crie o secret `SESSION_SECRET` (32 caracteres ou mais) e confira `SMART_SEND_OWNER_MAP` (`{"email@exemplo.com":"local-preview-user"}`).
3. Publique e teste a entrada.
4. Só então desative a aplicação do Cloudflare Access, para a landing ficar pública. A API continua protegida pela própria aplicação.

A sessão dura 12 horas. Remover um e-mail de `SMART_SEND_OWNER_MAP` revoga o acesso na próxima requisição. Enquanto o Access estiver ativo, ele também é aceito (texto abaixo).

### Cloudflare Access (transição)

Toda rota `/api` exige Cloudflare Access. Antes do deploy, configure no Worker `SMART_SEND_ACCESS_ISSUER`, `SMART_SEND_ACCESS_AUD` e `SMART_SEND_OWNER_MAP` (cada operador mapeado para `local-preview-user`) e proteja `/workspace` e `/api` na aplicação Access. Os nomes têm o prefixo `SMART_SEND_` por razões históricas, mas valem para o CRM inteiro. Detalhes em [Envios Inteligentes](docs/smart-sends.md).

## Verificações

```powershell
corepack pnpm lint
corepack pnpm exec tsc --noEmit
corepack pnpm build
```

## Deploy na Cloudflare

Este projeto deve ser publicado como **Cloudflare Worker**, não como Cloudflare Pages e não usando OpenNext. No painel da Cloudflare, remova o preset OpenNext e use o repositório com o comando:

```text
corepack pnpm deploy
```

O comando gera o Worker Vinext e executa o deploy usando `dist/server/wrangler.json`. Configure `DATABASE_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `TOKEN_ENCRYPTION_KEY` como secrets/variáveis do Worker na Cloudflare; não coloque credenciais no comando de build.

O banco usa PostgreSQL no Supabase. As variáveis `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `TOKEN_ENCRYPTION_KEY` são necessárias apenas para conectar e enviar e-mails pelo Gmail.

## Supabase

1. Crie um projeto no Supabase.
2. Abra **SQL Editor**, cole o conteúdo de `supabase/schema.sql` e execute.
3. Copie `.env.example` para `.env` e preencha os valores do projeto.
4. Mantenha `SUPABASE_SERVICE_ROLE_KEY` somente no servidor.

O runtime usa `DATABASE_URL` para conectar diretamente ao PostgreSQL do Supabase. O valor precisa ser a conexão PostgreSQL do projeto, não apenas `SUPABASE_URL` ou uma chave pública.

## Estrutura

- `app/`: páginas, componentes e rotas da aplicação
- `app/api/`: endpoints do CRM
- `components/ui/`: componentes visuais reutilizáveis
- `db/`: schema e acesso ao banco
- `supabase/schema.sql`: estrutura PostgreSQL para o SQL Editor

## Limpeza automática de anexos

O mesmo Worker executa a limpeza a cada cinco minutos. `worker.ts` preserva o HTTP do Vinext e executa somente uma tarefa por evento scheduled. São seis Cron Triggers, o que exige Workers Paid; consulte [frequências e preservação de variáveis](docs/cloudflare-cron-deploy.md).

Consulte [configuração, teste local e monitoramento](docs/email-attachments.md#cron-trigger-nativo-da-cloudflare). O endpoint POST protegido continua disponível para execução manual.

## Várias contas remetentes

Quem acessa o CRM (`SMART_SEND_OWNER_MAP`) é independente de quem envia: cada CRM pode ter várias contas Gmail remetentes (padrão: até 5; `MAX_SENDER_ACCOUNTS` altera o limite). Em Configurações é possível adicionar, reconectar, definir a padrão e remover contas. Campanhas, envio individual e Envios Inteligentes mostram "Enviar de" quando há mais de uma conta; a conta escolhida fica gravada na campanha ou lote e não muda depois. Uma conta usada por campanha ou lote pronto, em andamento ou pausado não pode ser removida.

Antes do deploy, aplique `supabase/migrations/20261209000000_sender_accounts.sql` (preenche `email_campaigns.account_id` antes de o novo runner subir). Não é preciso reconectar. A cota diária, o nome do remetente e a assinatura continuam únicos por CRM.

## Devoluções do Gmail após campanhas

O monitor de campanhas inclui **Resultado de entrega**, filtros e exportação CSV. Envios aceitos continuam `SENT`; uma devolução posterior tem resultado separado. “Sem falha conhecida” não comprova entrega.

Antes do deploy, aplique `supabase/migrations/20261003000000_gmail_delivery.sql` após as migrações anteriores. Reconecte o Gmail em Configurações para conceder `gmail.readonly`, mantendo `gmail.send`. Contas antigas continuam enviando, mas precisam de reconexão para leitura. O monitoramento roda a cada dois minutos e analisa campanhas novas concluídas durante uma janela de 24 horas, com paginação e limites conservadores.

Endereços definitivamente inexistentes são marcados como inválidos e excluídos de campanhas futuras quando forem o destinatário efetivo. Nenhum endereço é apagado. Correções de endereço resetam o status; há revisão manual no perfil da empresa.

Veja [fluxo, migração, limites, segurança e testes](docs/gmail-delivery-monitoring.md). Testes específicos: `node --test scripts/test-gmail-delivery.mjs`.
