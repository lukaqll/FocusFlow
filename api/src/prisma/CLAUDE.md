# Módulo: Prisma

Singleton do Prisma Client compartilhado por toda a aplicação.

## Arquivos

- `prisma.service.ts` — estende `PrismaClient`, conecta no `onModuleInit`, desconecta no `onModuleDestroy`
- `prisma.module.ts` — exporta `PrismaService` como `global: true`, então não precisa ser importado individualmente por cada módulo

## Schema

Localizado em `api/prisma/schema.prisma`. Migrations em `api/prisma/migrations/`.

### Constraint importante

Índice parcial único para garantir apenas uma sessão ativa por usuário no nível do banco:

```sql
-- migration: 20260827145648_add_active_session_unique_index
CREATE UNIQUE INDEX "one_active_session_per_user"
  ON "PomodoroSession" ("userId")
  WHERE status = 'RUNNING';
```

Essa constraint é um backstop — a validação principal está em `SessionsService.start()`.

## Comandos úteis

```bash
npx prisma studio          # GUI para inspecionar dados
npx prisma migrate dev     # cria e aplica nova migration (dev)
npx prisma migrate deploy  # aplica migrations pendentes (produção)
npx prisma generate        # regenera o client após alterar o schema
```

## Config

`binaryTargets = ["native", "linux-musl-openssl-3.0.x"]` no schema para compatibilidade com Alpine Linux no Docker.
