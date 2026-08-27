# Módulo: Sessions

Módulo mais complexo da API. Controla o ciclo de vida do timer Pomodoro.

## Arquivos

| Arquivo | Responsabilidade |
|---|---|
| `sessions.service.ts` | toda a lógica do timer |
| `sessions.controller.ts` | rotas sob `/sessions` |
| `sessions.service.spec.ts` | 17 testes unitários (Vitest) |
| `dto/start-session.dto.ts` | `type` (SessionType), `taskId?` |

## Rotas

```
GET    /sessions/active          → sessão ativa com remainingSeconds calculado
POST   /sessions/start           → inicia nova sessão
POST   /sessions/:id/pause       → pausa, acumula elapsedSeconds
POST   /sessions/:id/resume      → retoma, reinicia startedAt
POST   /sessions/:id/complete    → conclui manualmente
POST   /sessions/:id/cancel      → cancela
GET    /sessions/history         → histórico paginado (?projectId, ?from, ?to, ?page)
GET    /sessions/stats           → totais e agrupamento por dia
```

## Lógica do timer (invariante central)

O backend é a fonte de verdade do tempo. O cliente **nunca envia a duração** — ela vem das configurações do usuário.

**Cálculo do tempo restante:**
```
remainingSeconds = max(0, durationSeconds - totalElapsed)

totalElapsed = elapsedSeconds                              // sessão PAUSED
totalElapsed = elapsedSeconds + (now - startedAt)         // sessão RUNNING
```

**Pausar:**
```
elapsedSeconds += floor((now - startedAt) / 1000)
status = PAUSED
pausedAt = now
```

**Retomar:**
```
startedAt = now    ← reseta! o elapsed já foi acumulado
pausedAt = null
status = RUNNING
```

## Auto-complete em `getActive`

Quando `GET /sessions/active` encontra uma sessão RUNNING com `remainingSeconds === 0`, ela é concluída on-the-fly no próprio GET, sem precisar de scheduler ou de o cliente chamar `/complete`. O response retorna `status: COMPLETED`.

## Regra de sessão única

Duas camadas de proteção:
1. `start()` faz `findFirst` com `status: IN [RUNNING, PAUSED]` e lança `ConflictException` se existe
2. Partial unique index no banco: `WHERE status = 'RUNNING'` — backup contra race conditions

## `completedPomodoros`

Incrementado automaticamente em `completeSession()` **somente** quando:
- `type === FOCUS` **e**
- `taskId !== null`

Sessões de pausa ou sem task vinculada não incrementam.

## `taskId` nullable

Sessão sem task é permitida — "foco livre". O mobile mostra "selecionar tarefa (opcional)".

## Testes

`npm test` roda os 17 testes de `sessions.service.spec.ts`. O mock do PrismaService usa `vi.fn()` — sem banco real. Ver `sessions.service.spec.ts` para exemplos de como mockar cada operação.

## Dependências

- `PrismaModule` (global)
