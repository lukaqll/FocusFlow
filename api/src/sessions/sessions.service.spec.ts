import { Test } from '@nestjs/testing';
import { ConflictException, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { SessionStatus, SessionType } from '@prisma/client';
import { SessionsService } from './sessions.service';
import { SessionsScheduler } from './sessions.scheduler';
import { PrismaService } from '../prisma/prisma.service';

const mockSession = (overrides = {}) => ({
  id: 'session-1',
  userId: 'user-1',
  taskId: 'task-1',
  type: SessionType.FOCUS,
  status: SessionStatus.RUNNING,
  durationSeconds: 1500,
  elapsedSeconds: 0,
  startedAt: new Date(),
  pausedAt: null,
  completedAt: null,
  createdAt: new Date(),
  task: null,
  ...overrides,
});

const mockUser = {
  id: 'user-1',
  focusDuration: 1500,
  shortBreakDuration: 300,
  longBreakDuration: 900,
  autoMode: false,
};

const mockTask = {
  id: 'task-1',
  userId: 'user-1',
};

describe('SessionsService', () => {
  let service: SessionsService;
  let prisma: Record<string, any>;
  let scheduler: Record<string, any>;

  beforeEach(async () => {
    prisma = {
      pomodoroSession: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
      },
      task: {
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      user: {
        findUniqueOrThrow: vi.fn(),
        update: vi.fn(),
      },
    };

    scheduler = {
      scheduleAutoComplete: vi.fn(),
      cancelAutoComplete: vi.fn(),
    };

    const module = await Test.createTestingModule({
      providers: [
        SessionsService,
        { provide: PrismaService, useValue: prisma },
        { provide: SessionsScheduler, useValue: scheduler },
      ],
    }).compile();

    service = module.get(SessionsService);
  });

  // ─── start ────────────────────────────────────────────────────────────────

  describe('start', () => {
    it('cria sessão quando não há sessão ativa', async () => {
      prisma.pomodoroSession.findFirst.mockResolvedValue(null);
      prisma.user.findUniqueOrThrow.mockResolvedValue(mockUser);
      const created = mockSession();
      prisma.pomodoroSession.create.mockResolvedValue(created);

      const result = await service.start('user-1', { type: SessionType.FOCUS });

      expect(prisma.pomodoroSession.create).toHaveBeenCalled();
      expect(result.status).toBe(SessionStatus.RUNNING);
    });

    it('lança ConflictException quando já existe sessão ativa', async () => {
      prisma.pomodoroSession.findFirst.mockResolvedValue(mockSession());

      await expect(service.start('user-1', { type: SessionType.FOCUS }))
        .rejects.toBeInstanceOf(ConflictException);
    });

    it('usa focusDuration do usuário para sessões FOCUS', async () => {
      prisma.pomodoroSession.findFirst.mockResolvedValue(null);
      prisma.user.findUniqueOrThrow.mockResolvedValue({ ...mockUser, focusDuration: 3000 });
      prisma.pomodoroSession.create.mockResolvedValue(mockSession({ durationSeconds: 3000 }));

      await service.start('user-1', { type: SessionType.FOCUS });

      expect(prisma.pomodoroSession.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ durationSeconds: 3000 }) }),
      );
    });

    it('usa shortBreakDuration para SHORT_BREAK', async () => {
      prisma.pomodoroSession.findFirst.mockResolvedValue(null);
      prisma.user.findUniqueOrThrow.mockResolvedValue({ ...mockUser, shortBreakDuration: 600 });
      prisma.pomodoroSession.create.mockResolvedValue(mockSession({ durationSeconds: 600 }));

      await service.start('user-1', { type: SessionType.SHORT_BREAK });

      expect(prisma.pomodoroSession.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ durationSeconds: 600 }) }),
      );
    });

    it('lança NotFoundException se taskId não existir', async () => {
      prisma.pomodoroSession.findFirst.mockResolvedValue(null);
      prisma.task.findUnique.mockResolvedValue(null);

      await expect(service.start('user-1', { type: SessionType.FOCUS, taskId: 'ghost' }))
        .rejects.toBeInstanceOf(NotFoundException);
    });

    it('lança ForbiddenException se task pertence a outro usuário', async () => {
      prisma.pomodoroSession.findFirst.mockResolvedValue(null);
      prisma.task.findUnique.mockResolvedValue({ ...mockTask, userId: 'outro-user' });

      await expect(service.start('user-1', { type: SessionType.FOCUS, taskId: 'task-1' }))
        .rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  // ─── pause ────────────────────────────────────────────────────────────────

  describe('pause', () => {
    it('pausa sessão RUNNING e acumula elapsedSeconds', async () => {
      const startedAt = new Date(Date.now() - 60_000); // 60s atrás
      prisma.pomodoroSession.findUnique.mockResolvedValue(
        mockSession({ startedAt, elapsedSeconds: 0 }),
      );
      prisma.pomodoroSession.update.mockResolvedValue(mockSession({ status: SessionStatus.PAUSED }));

      await service.pause('user-1', 'session-1');

      const updateCall = prisma.pomodoroSession.update.mock.calls[0][0];
      expect(updateCall.data.status).toBe(SessionStatus.PAUSED);
      expect(updateCall.data.elapsedSeconds).toBeGreaterThanOrEqual(60);
    });

    it('lança BadRequestException ao pausar sessão não RUNNING', async () => {
      prisma.pomodoroSession.findUnique.mockResolvedValue(
        mockSession({ status: SessionStatus.PAUSED }),
      );

      await expect(service.pause('user-1', 'session-1'))
        .rejects.toBeInstanceOf(BadRequestException);
    });
  });

  // ─── resume ───────────────────────────────────────────────────────────────

  describe('resume', () => {
    it('retoma sessão PAUSED', async () => {
      prisma.pomodoroSession.findUnique.mockResolvedValue(
        mockSession({ status: SessionStatus.PAUSED, pausedAt: new Date() }),
      );
      prisma.pomodoroSession.update.mockResolvedValue(mockSession({ status: SessionStatus.RUNNING }));
      prisma.user.findUniqueOrThrow.mockResolvedValue({ autoMode: false });

      await service.resume('user-1', 'session-1');

      const updateCall = prisma.pomodoroSession.update.mock.calls[0][0];
      expect(updateCall.data.status).toBe(SessionStatus.RUNNING);
      expect(updateCall.data.pausedAt).toBeNull();
    });

    it('lança BadRequestException ao retomar sessão não PAUSED', async () => {
      prisma.pomodoroSession.findUnique.mockResolvedValue(
        mockSession({ status: SessionStatus.RUNNING }),
      );

      await expect(service.resume('user-1', 'session-1'))
        .rejects.toBeInstanceOf(BadRequestException);
    });
  });

  // ─── complete ─────────────────────────────────────────────────────────────

  describe('complete', () => {
    it('conclui sessão e incrementa completedPomodoros da task vinculada (FOCUS)', async () => {
      prisma.pomodoroSession.findUnique.mockResolvedValue(mockSession());
      prisma.pomodoroSession.update.mockResolvedValue(mockSession({ status: SessionStatus.COMPLETED }));
      prisma.task.update.mockResolvedValue({});

      await service.complete('user-1', 'session-1');

      expect(prisma.task.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { completedPomodoros: { increment: 1 } },
        }),
      );
    });

    it('não incrementa completedPomodoros em sessões de pausa', async () => {
      prisma.pomodoroSession.findUnique.mockResolvedValue(
        mockSession({ type: SessionType.SHORT_BREAK }),
      );
      prisma.pomodoroSession.update.mockResolvedValue(mockSession({ status: SessionStatus.COMPLETED }));

      await service.complete('user-1', 'session-1');

      expect(prisma.task.update).not.toHaveBeenCalled();
    });

    it('não incrementa completedPomodoros quando não há task vinculada', async () => {
      prisma.pomodoroSession.findUnique.mockResolvedValue(
        mockSession({ taskId: null }),
      );
      prisma.pomodoroSession.update.mockResolvedValue(mockSession({ status: SessionStatus.COMPLETED }));

      await service.complete('user-1', 'session-1');

      expect(prisma.task.update).not.toHaveBeenCalled();
    });

    it('lança BadRequestException se sessão já está encerrada', async () => {
      prisma.pomodoroSession.findUnique.mockResolvedValue(
        mockSession({ status: SessionStatus.COMPLETED }),
      );

      await expect(service.complete('user-1', 'session-1'))
        .rejects.toBeInstanceOf(BadRequestException);
    });
  });

  // ─── getActive (auto-complete) ────────────────────────────────────────────

  describe('getActive', () => {
    // getActive chama Promise.all com: findFirst (sessão ativa), computeCycleCount, user.update
    // computeCycleCount chama: findFirst (lastLongBreak), user.findUniqueOrThrow (cycleResetAt), count
    // Ordem de chamada do findFirst: 1º sessão ativa, 2º lastLongBreak dentro de computeCycleCount

    it('retorna null quando não há sessão ativa', async () => {
      prisma.pomodoroSession.findFirst
        .mockResolvedValueOnce(null)  // sessão ativa
        .mockResolvedValueOnce(null); // lastLongBreak (computeCycleCount)
      prisma.user.findUniqueOrThrow.mockResolvedValue({ cycleResetAt: null });
      prisma.pomodoroSession.count.mockResolvedValue(0);
      prisma.user.update.mockResolvedValue({});

      const result = await service.getActive('user-1');

      expect(result.session).toBeNull();
    });

    it('retorna sessão com remainingSeconds calculado', async () => {
      const startedAt = new Date(Date.now() - 100_000); // 100s atrás
      prisma.pomodoroSession.findFirst
        .mockResolvedValueOnce(mockSession({ startedAt, durationSeconds: 1500, elapsedSeconds: 0 })) // sessão ativa
        .mockResolvedValueOnce(null); // lastLongBreak (computeCycleCount)
      prisma.user.findUniqueOrThrow.mockResolvedValue({ cycleResetAt: null });
      prisma.pomodoroSession.count.mockResolvedValue(0);
      prisma.user.update.mockResolvedValue({});

      const result = await service.getActive('user-1');

      expect(result.session.remainingSeconds).toBeLessThan(1500);
      expect(result.session.remainingSeconds).toBeGreaterThan(0);
    });

    it('auto-completa sessão RUNNING com remainingSeconds zero', async () => {
      // startedAt há 2000s → elapsed > duration (1500s) → remainingSeconds = 0
      const startedAt = new Date(Date.now() - 2_000_000);
      prisma.pomodoroSession.findFirst
        .mockResolvedValueOnce(mockSession({ startedAt, durationSeconds: 1500, elapsedSeconds: 0 })) // sessão ativa
        .mockResolvedValueOnce(null)  // lastLongBreak (computeCycleCount #1)
        .mockResolvedValueOnce(null); // lastLongBreak (computeCycleCount #2, após auto-complete)
      prisma.user.findUniqueOrThrow.mockResolvedValue({ cycleResetAt: null });
      prisma.pomodoroSession.count.mockResolvedValue(0);
      prisma.pomodoroSession.update.mockResolvedValue(mockSession({ status: SessionStatus.COMPLETED }));
      prisma.task.update.mockResolvedValue({});
      prisma.user.update.mockResolvedValue({});

      const result = await service.getActive('user-1');

      expect(prisma.pomodoroSession.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: SessionStatus.COMPLETED }) }),
      );
      expect(result.session.status).toBe(SessionStatus.COMPLETED);
    });
  });
});
