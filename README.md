# Dual Finance Agent

Agente organizacional financeiro para quem está iniciando um negócio: separa **PF** (pessoal) e **PJ** (empresa),
com transações, categorização por palavras-chave, fluxo de caixa mensal, pró-labore (saída PJ + entrada PF vinculadas) e metas.

**Stack:** Next.js (App Router) + TypeScript, Drizzle ORM, Neon PostgreSQL (driver HTTP serverless), Vercel.

## Variáveis de ambiente (somente servidor)
| Nome | Descrição |
|---|---|
| `DATABASE_URL` | Conexão Neon (injetada pela integração Vercel) |
| `APP_PASSWORD` | Senha de acesso ao app |
| `SESSION_SECRET` | Segredo (>= 32 chars) que assina o cookie de sessão |

## Desenvolvimento
```
npm install
cp .env.example .env.local   # preencha
npm run db:migrate           # aplica migrations aditivas + seed de categorias
npm run dev
```
Scripts: `typecheck`, `test`, `build`, `db:generate` (nova migration após alterar o schema).

## API
`GET /api/health` (público) · `GET/POST /api/transactions` · `DELETE /api/transactions/:id` (exigem sessão).