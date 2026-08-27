# API — FocusFlow

Backend NestJS do app Pomodoro. TypeScript, Prisma, PostgreSQL.

## Estrutura de módulos

```
src/
├── app.module.ts          # raiz — registra APP_GUARD global
├── app.controller.ts      # só o healthcheck GET /health (@Public)
├── main.ts                # bootstrap, Swagger, ValidationPipe global
│
├── auth/                  # JWT auth — register, login, guard, strategy
├── users/                 # perfil, configurações do timer, avatar, senha
├── projects/              # CRUD de projetos (ownership: userId)
├── tasks/                 # CRUD de tarefas vinculadas a projetos
├── sessions/              # lógica do timer Pomodoro — módulo mais complexo
│
├── prisma/                # PrismaService singleton (OnModuleInit/Destroy)
├── storage/               # StorageService — presigned URLs S3/MinIO
└── common/                # tipos e decorators compartilhados
```

Cada módulo tem seu próprio `CLAUDE.md` com regras específicas.

## Convenções globais

- **Auth**: `APP_GUARD` global com `JwtAuthGuard`. Todo endpoint é protegido por padrão. Use `@Public()` para rotas abertas.
- **Usuário autenticado**: use o decorator `@CurrentUser()` nos controllers — retorna `RequestUser` (de `common/types.ts`), nunca o tipo `User` do Prisma diretamente em parâmetros decorados (causa TS1272).
- **Ownership**: cada service valida que o recurso pertence ao `userId` do token. Padrão: `findOne` lança `NotFoundException` se não existe, `ForbiddenException` se pertence a outro usuário.
- **DTOs**: `class-validator` + `class-transformer` via `ValidationPipe` global (configurado em `main.ts` com `whitelist: true, forbidNonWhitelisted: true`).
- **Sem comentários** salvo quando o motivo não é óbvio pelo código.

## Ambiente

- Node.js 22 (`.nvmrc` em `api/`)
- `npm test` → Vitest (testes unitários em `*.spec.ts`)
- `npm run start:dev` → hot reload local
- Docker: `docker compose watch` para hot reload em container

## Schema (resumo)

```
User → Project → Task → PomodoroSession
                  ↑               ↑
              (taskId nullable) (userId direto)
```

Enums: `TaskStatus` (PENDING/IN_PROGRESS/COMPLETED), `SessionType` (FOCUS/SHORT_BREAK/LONG_BREAK), `SessionStatus` (RUNNING/PAUSED/COMPLETED/CANCELLED).
