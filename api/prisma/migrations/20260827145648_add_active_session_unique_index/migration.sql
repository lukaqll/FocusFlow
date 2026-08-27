-- Garante que cada usuário só pode ter uma sessão RUNNING por vez
-- Partial unique index: só aplica a constraint quando status = 'RUNNING'
CREATE UNIQUE INDEX "one_active_session_per_user"
  ON "PomodoroSession" ("userId")
  WHERE status = 'RUNNING';
