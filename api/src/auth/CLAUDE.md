# Módulo: Auth

Autenticação JWT com Passport.js. Sem sessões server-side — stateless.

## Arquivos

| Arquivo | Responsabilidade |
|---|---|
| `auth.service.ts` | `register` e `login` — retorna `{ accessToken }` |
| `jwt.strategy.ts` | valida o token Bearer e popula `request.user` com o `User` completo do banco |
| `jwt-auth.guard.ts` | guard global — verifica `@Public()` antes de chamar Passport |
| `dto/register.dto.ts` | `name`, `email`, `password`, `passwordConfirmation` |
| `dto/login.dto.ts` | `email`, `password` |

## Regras

- **Guard global**: `JwtAuthGuard` é registrado como `APP_GUARD` em `app.module.ts`. Nenhuma rota pública existe sem `@Public()` explícito.
- **`@Public()`**: definido em `common/decorators/public.decorator.ts`. Usado em `/auth/register`, `/auth/login` e `/health`.
- **Payload do token**: `{ sub: userId, email }`. A strategy busca o usuário no banco a cada request — se o usuário for deletado, o token para de funcionar imediatamente.
- **Senha**: hash com `bcrypt` (salt rounds: 12). Nunca retornar `passwordHash` nas respostas.
- **`passwordConfirmation`**: validado no `register` antes do hash. Erro 400 se divergir.
- **Erro genérico no login**: sempre `'Credenciais inválidas'` — não revela se o e-mail existe.

## Dependências

- `PrismaModule` (global)
- `@nestjs/jwt`, `@nestjs/passport`, `passport-jwt`
- `ConfigModule` para `JWT_SECRET` e `JWT_EXPIRES_IN`
