# Módulo: Storage

Integração com S3-compatible storage para upload de avatares.

## Arquivo

`storage.service.ts` — único método público: `getPresignedUploadUrl(key, contentType)`

## Fluxo de upload

1. Mobile chama `POST /users/me/avatar` com `{ contentType: "image/jpeg" }`
2. `UsersService` chama `StorageService.getPresignedUploadUrl("avatars/{userId}", contentType)`
3. Service gera presigned PUT URL (expira em 5 min) via AWS SDK
4. Backend salva `avatarUrl` (URL pública permanente) no usuário e retorna `{ uploadUrl, avatarUrl }`
5. Mobile faz `PUT <uploadUrl>` com o arquivo diretamente para o S3 — sem passar pelo backend

## Variáveis de ambiente

| Var | Descrição |
|---|---|
| `S3_ENDPOINT` | `http://localhost:9000` (MinIO local) ou URL do bucket AWS |
| `S3_BUCKET` | `focusflow-avatars` |
| `S3_ACCESS_KEY` | access key |
| `S3_SECRET_KEY` | secret key |
| `S3_REGION` | padrão `us-east-1` |

## `forcePathStyle: true`

Obrigatório para MinIO (URL `endpoint/bucket/key` em vez de `bucket.endpoint/key`). Mantido mesmo em produção se usar endpoint customizado.

## Dependências

- `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`
- `ConfigModule` (global)
