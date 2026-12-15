# Dual Finance Agent

App Next.js (App Router) + TypeScript + Drizzle + Neon PostgreSQL, publicado na Vercel. Separa finanças PF e PJ, com dados isolados por usuário.

## Fluxo de trabalho (obrigatório)

1. **Nunca** enviar direto para `main`. Cada mudança vai em uma branch própria (`feat/...`, `fix/...`, `docs/...`).
2. Antes de abrir o PR: `npm run typecheck`, `npm test` e `npm run build` precisam passar.
3. Abrir um Pull Request com `gh pr create`, em português, explicando o que mudou e como foi testado.
4. Terminar a mensagem pedindo a aprovação, neste formato: **Diga "aprovado" e eu faço o merge do #N e acompanho o deploy.**
5. Só fazer o merge depois que o usuário responder "aprovado" (`gh pr merge N --squash --delete-branch`).
6. Depois do merge, acompanhar o deploy de produção na Vercel até ficar `Ready`, conferir `/api/health` e os logs de erro, e relatar o resultado. Se falhar, investigar e abrir um novo PR de correção.

## Comandos

- `npm run dev` / `npm run build` / `npm start`
- `npm run typecheck`, `npm test` (Vitest)
- `npm run db:generate` (nova migration após mudar `src/db/schema.ts`) e `npm run db:migrate`
- As migrations rodam automaticamente no build da Vercel (`vercel-build`). Devem ser sempre aditivas; nunca remover tabelas ou dados sem autorização.

## Convenções e cuidados

- Variáveis (somente servidor): `DATABASE_URL`, `APP_PASSWORD` (só para o primeiro acesso, cria o administrador), `SESSION_SECRET`. Nunca commitar `.env*` nem exibir segredos.
- Toda consulta de dados financeiros filtra por `userId` do usuário logado.
- Windows: manter o projeto em caminho curto (ex.: `C:\dev\dual-finance-agent`); caminhos acima de 260 caracteres quebram o esbuild.
- Windows: gravar arquivos com acentos em UTF-8 (`[IO.File]::WriteAllText`, sem BOM). Não regravar arquivos com `Get-Content -Raw | Set-Content`, que corrompe os acentos.
- Dados de teste em produção: usar usuário temporário e remover tudo (usuário, transações, categorias criadas) ao final.