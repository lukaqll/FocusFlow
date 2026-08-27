# Common — tipos e decorators compartilhados

Utilitários usados em todos os módulos. Sem lógica de negócio.

## Arquivos

### `types.ts` — `RequestUser`

Interface que representa o usuário autenticado nos controllers:

```ts
export interface RequestUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  focusDuration: number;
  shortBreakDuration: number;
  longBreakDuration: number;
  longBreakInterval: number;
  createdAt: Date;
  updatedAt: Date;
}
```

**Por que não usar `User` do Prisma diretamente?** O decorator `@CurrentUser()` em parâmetros de métodos decorados com `@Get`/`@Post` etc. causa erro TS1272 ("cannot use 'User' from Prisma as a parameter type in a decorated method signature"). `RequestUser` evita isso por ser uma interface local sem dependência de geração de código.

### `decorators/public.decorator.ts` — `@Public()`

Marca uma rota como pública, bypassando o `JwtAuthGuard` global.

```ts
export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
```

### `decorators/user.decorator.ts` — `@CurrentUser()`

Extrai `request.user` (populado pelo `JwtStrategy`) e injeta no parâmetro do controller.

## Regra

Sempre usar `RequestUser` (não `User` do Prisma) no tipo do parâmetro `@CurrentUser()` nos controllers.
