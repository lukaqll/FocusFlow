# Módulo: Projects

CRUD de projetos. Cada projeto pertence a um usuário.

## Arquivos

| Arquivo | Responsabilidade |
|---|---|
| `projects.service.ts` | `findAll`, `findOne`, `create`, `update`, `remove` |
| `projects.controller.ts` | rotas sob `/projects` |
| `dto/create-project.dto.ts` | `name`, `description?`, `color?` |
| `dto/update-project.dto.ts` | `PartialType(CreateProjectDto)` |

## Rotas

```
GET    /projects          → lista projetos do usuário (inclui _count.tasks)
POST   /projects          → cria projeto
GET    /projects/:id      → detalhe (valida ownership)
PATCH  /projects/:id      → atualiza (valida ownership)
DELETE /projects/:id      → deleta (valida ownership, cascade em tasks)
```

## Regras

- **Ownership**: `findOne(userId, id)` é chamado antes de qualquer mutação. Lança `NotFoundException` se não existe, `ForbiddenException` se pertence a outro usuário.
- **Listagem**: retorna `_count: { tasks }` — contagem de tarefas por projeto, sem carregar as tasks.
- **Cascade**: `onDelete: Cascade` no schema — deletar projeto apaga todas as tasks associadas (e as sessions vinculadas a essas tasks ficam com `taskId: null`).
- **`color`**: campo livre (string hex ou nome). Padrão `"#6366f1"` no schema.

## Dependências

- `PrismaModule` (global)
- `ProjectsService` é exportado e usado por `TasksModule` para validar ownership ao criar tasks
