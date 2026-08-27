# Módulo: Users

Perfil do usuário, configurações do timer e troca de senha.

## Arquivos

| Arquivo | Responsabilidade |
|---|---|
| `users.service.ts` | `getMe`, `updateMe`, `changePassword`, `getAvatarUploadUrl` |
| `users.controller.ts` | rotas sob `/users/me` |
| `dto/update-user.dto.ts` | campos opcionais de perfil + configurações do timer |
| `dto/change-password.dto.ts` | `currentPassword`, `newPassword`, `newPasswordConfirmation` |
| `dto/avatar.dto.ts` | `contentType` para gerar presigned URL |

## Rotas

```
GET    /users/me              → perfil sem passwordHash
PATCH  /users/me              → atualiza nome, avatar e configurações do timer
PATCH  /users/me/password     → 204 No Content
POST   /users/me/avatar       → retorna { uploadUrl, avatarUrl }
```

## Regras

- **`sanitize(user)`**: remove `passwordHash` de toda resposta. Nunca retornar o hash.
- **Configurações do timer** ficam no próprio `User` (sem tabela separada): `focusDuration`, `shortBreakDuration`, `longBreakDuration`, `longBreakInterval`. O `SessionsService` lê esses valores ao criar cada sessão — o cliente nunca envia a duração.
- **`changePassword`**: valida `newPassword === newPasswordConfirmation` → compara `currentPassword` com bcrypt → faz hash do novo com salt 12. Lança `UnauthorizedException` se senha atual inválida.
- **`getAvatarUploadUrl`**: salva `avatarUrl` (URL pública permanente) no usuário antes de retornar a presigned URL. O mobile faz o upload diretamente para o S3.

## Dependências

- `PrismaModule` (global)
- `StorageModule` — para geração da presigned URL
