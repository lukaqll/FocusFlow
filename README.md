# FocusFlow

Aplicativo mobile de produtividade baseado na técnica Pomodoro.

## Stack

| Camada | Tecnologia |
|---|---|
| Mobile | React Native + Expo (Expo Router) |
| Backend | Node.js + NestJS (TypeScript) |
| ORM | Prisma |
| Banco de dados | PostgreSQL |
| Storage | AWS S3 / MinIO (local) |
| Auth | JWT (Passport.js) |

## Arquitetura

```
📱 Mobile (Expo)  →  🔌 REST API (NestJS)  →  ⚙️ Services  →  🗄️ PostgreSQL
                                                            →  🪣 S3 / MinIO
```

## Pré-requisitos

- Docker e Docker Compose
- Node.js 22+ (para desenvolvimento local)
- nvm (recomendado)

## Subindo com Docker (recomendado)

```bash
# Clone o repositório
git clone <url>
cd focusflow

# Configure as variáveis de ambiente
cp .env.example .env

# Sobe tudo: PostgreSQL + MinIO + API (com migrations automáticas)
docker compose up -d
```

A API estará disponível em `http://localhost:3000`.
Documentação Swagger em `http://localhost:3000/api/docs`.

### Hot reload com Docker

```bash
# .env: API_TARGET=development
docker compose up -d
docker compose watch   # sincroniza src/ automaticamente
```

## Desenvolvimento local

```bash
# Terminal 1 — infra
docker compose up postgres minio minio-init -d

# Terminal 2 — API com hot reload
cd api
nvm use 22
cp .env.example .env
npm install
npm run start:dev
```

## Testes

```bash
cd api

# Rodar todos os testes unitários
npm test

# Modo watch (re-executa ao salvar)
npm run test:watch

# Com cobertura
npm run test:cov
```

Os testes cobrem as regras críticas do `SessionsService`:
- Bloqueio de sessão dupla simultânea
- Acúmulo correto de `elapsedSeconds` ao pausar
- Auto-complete quando o timer esgota
- Incremento de `completedPomodoros` apenas em sessões FOCUS vinculadas a uma task

## Variáveis de ambiente

| Variável | Descrição | Padrão |
|---|---|---|
| `DATABASE_URL` | Connection string do PostgreSQL | — |
| `JWT_SECRET` | Segredo para assinar tokens JWT | — |
| `JWT_EXPIRES_IN` | Expiração do token | `7d` |
| `PORT` | Porta da API | `3000` |
| `S3_ENDPOINT` | Endpoint S3 (MinIO local ou AWS) | — |
| `S3_BUCKET` | Nome do bucket | `focusflow-avatars` |
| `S3_ACCESS_KEY` | Access key S3 | — |
| `S3_SECRET_KEY` | Secret key S3 | — |
| `API_TARGET` | `development` ou `production` | `production` |

## Documentação da API

Com a API rodando, acesse `http://localhost:3000/api/docs` para o Swagger completo.

Endpoints principais:

```
POST   /auth/register
POST   /auth/login

GET    /users/me
PATCH  /users/me
PATCH  /users/me/password
POST   /users/me/avatar

GET    /projects
POST   /projects
PATCH  /projects/:id
DELETE /projects/:id

GET    /projects/:id/tasks
POST   /tasks
PATCH  /tasks/:id
DELETE /tasks/:id

GET    /sessions/active
POST   /sessions/start
POST   /sessions/:id/pause
POST   /sessions/:id/resume
POST   /sessions/:id/complete
POST   /sessions/:id/cancel
GET    /sessions/history
GET    /sessions/stats

GET    /health
```

## Mobile (Expo)

### Pré-requisitos

- Node.js 22+
- Emulador Android configurado (Android Studio) ou dispositivo físico com Expo Go

### Setup

```bash
cd mobile
cp .env.example .env   # ajuste EXPO_PUBLIC_API_URL se necessário

npm install --legacy-peer-deps
```

O `.env` padrão aponta para `http://10.0.2.2:3000`, que é o `localhost` da máquina host visto pelo emulador Android.

### Rodando no Android

```bash
# Emulador Android (abre automaticamente)
npm run android

# Ou via Expo Go (QR code)
npx expo start
```

### Telas

| Aba | Tela | Funcionalidade |
|---|---|---|
| Timer | Timer principal | Timer circular SVG, seleção de task, start/pause/resume/stop, troca de tipo (Foco / Pausa / Pausa Longa) |
| Projetos | Lista de projetos | Criar/editar/excluir projetos com cor personalizada |
| Projetos | Detalhe do projeto | Tasks do projeto, marcar como concluída, barra de progresso |
| Config | Configurações | Sliders de duração (Pomodoro, Pausa, Pausa Longa), logout |

A cor do arco circular e do botão Iniciar reflete a cor do projeto selecionado.

## Decisões técnicas

**NestJS** — arquitetura modular com separação clara entre controllers, services e repositórios. TypeScript end-to-end com o mobile. Escolhido em vez de Go por domínio real da stack — o desafio exige explicar cada decisão na entrevista. (A empresa migra para Go; mencionado como contexto no README.)

**Prisma** — migrations versionadas, schema como fonte de verdade, client type-safe gerado automaticamente. Demonstra domínio de relacionamentos, constraints e índices.

**PostgreSQL** — partial unique index garante a regra de sessão única no nível do banco:
```sql
CREATE UNIQUE INDEX one_active_session_per_user
  ON "PomodoroSession" ("userId")
  WHERE status = 'RUNNING';
```

**AWS S3 + presigned URLs** — upload direto do mobile para o S3 sem trafegar o arquivo pelo backend. MinIO localmente garante paridade de ambiente com produção.

**Sincronização do timer** — o backend é a fonte de verdade do tempo. O cliente calcula `remainingSeconds` a partir de `startedAt + elapsedSeconds + durationSeconds`. O `GET /sessions/active` auto-completa a sessão quando o tempo esgota, eliminando a necessidade de scheduler server-side.

**Configurações do timer** — armazenadas no próprio registro do usuário (`focusDuration`, `shortBreakDuration`, `longBreakDuration`, `longBreakInterval`). Relação 1:1 com o usuário — tabela separada adicionaria complexidade sem benefício no MVP.
