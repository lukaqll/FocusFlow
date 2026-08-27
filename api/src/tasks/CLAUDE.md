# Módulo: Tasks

CRUD de tarefas. Cada task pertence a um projeto e a um usuário.

## Arquivos

| Arquivo | Responsabilidade |
|---|---|
| `tasks.service.ts` | `findByProject`, `findOne`, `create`, `update`, `remove` |
| `tasks.controller.ts` | rotas mistas: `/projects/:id/tasks` e `/tasks/:id` |
| `dto/create-task.dto.ts` | `title`, `projectId`, `estimatedPomodoros?` |
| `dto/update-task.dto.ts` | `PartialType` + `status?` |

## Rotas

```
GET    /projects/:id/tasks   → lista tasks do projeto (valida ownership do projeto)
POST   /tasks                → cria task (body: { projectId, title, estimatedPomodoros? })
GET    /tasks/:id            → detalhe (valida ownership)
PATCH  /tasks/:id            → atualiza (valida ownership)
DELETE /tasks/:id            → deleta (valida ownership)
```

## Regras

- **Ownership dupla**: task tem `userId` e `projectId`. Ao criar, `TasksService` chama `ProjectsService.findOne(userId, projectId)` para garantir que o projeto existe e pertence ao usuário.
- **`completedPomodoros`**: campo incrementado automaticamente pelo `SessionsService` ao completar uma sessão FOCUS vinculada. Não deve ser atualizado diretamente pelo controller — mas está disponível em `UpdateTaskDto` para o caso de o mobile precisar corrigir manualmente.
- **`estimatedPomodoros`**: padrão 1 se não informado.
- **Status**: `PENDING | IN_PROGRESS | COMPLETED`. Controlado pelo mobile via `PATCH /tasks/:id`.

## Dependências

- `PrismaModule` (global)
- `ProjectsModule` — importa `ProjectsService` para validar ownership ao criar task
