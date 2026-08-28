import {
  Injectable,
  ConflictException,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma, PomodoroSession, SessionStatus, SessionType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SessionsScheduler } from './sessions.scheduler';
import { StartSessionDto } from './dto/start-session.dto';

type SessionWithRemaining = PomodoroSession & { remainingSeconds: number };

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scheduler: SessionsScheduler,
  ) {}

  async getActive(userId: string) {
    const [session, cycleCount] = await Promise.all([
      this.prisma.pomodoroSession.findFirst({
        where: { userId, status: { in: [SessionStatus.RUNNING, SessionStatus.PAUSED] } },
        include: { task: { include: { project: true } } },
      }),
      this.computeCycleCount(userId),
      this.prisma.user.update({ where: { id: userId }, data: { lastSeenAt: new Date() } }),
    ]);

    if (!session) return { session: null, cycleCount };

    const enriched = this.enrichWithRemaining(session);

    if (session.status === SessionStatus.RUNNING && enriched.remainingSeconds === 0) {
      await this.completeSession(session.id, session.taskId, session.type);
      const updatedCycleCount = await this.computeCycleCount(userId);
      return { session: { ...enriched, status: SessionStatus.COMPLETED }, cycleCount: updatedCycleCount };
    }

    return { session: enriched, cycleCount };
  }

  private async computeCycleCount(userId: string): Promise<number> {
    const [lastLongBreak, user] = await Promise.all([
      this.prisma.pomodoroSession.findFirst({
        where: { userId, type: SessionType.LONG_BREAK, status: SessionStatus.COMPLETED },
        orderBy: { completedAt: 'desc' },
      }),
      this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { cycleResetAt: true } }),
    ]);

    const anchors = [lastLongBreak?.completedAt, user.cycleResetAt].filter(Boolean) as Date[];
    const anchor = anchors.length ? new Date(Math.max(...anchors.map((d) => d.getTime()))) : null;

    return this.prisma.pomodoroSession.count({
      where: {
        userId,
        type: SessionType.FOCUS,
        status: SessionStatus.COMPLETED,
        ...(anchor ? { completedAt: { gt: anchor } } : {}),
      },
    });
  }

  async resetCycle(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { cycleResetAt: new Date() },
    });
  }

  async start(userId: string, dto: StartSessionDto) {
    const existing = await this.prisma.pomodoroSession.findFirst({
      where: { userId, status: { in: [SessionStatus.RUNNING, SessionStatus.PAUSED] } },
    });
    if (existing) throw new ConflictException('Já existe uma sessão ativa. Finalize-a antes de iniciar outra.');

    if (dto.taskId) {
      const task = await this.prisma.task.findUnique({ where: { id: dto.taskId } });
      if (!task) throw new NotFoundException('Tarefa não encontrada');
      if (task.userId !== userId) throw new ForbiddenException();
    }

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const durationSeconds = this.getDuration(dto.type, user);

    const session = await this.prisma.pomodoroSession.create({
      data: { userId, taskId: dto.taskId ?? null, type: dto.type, durationSeconds, status: SessionStatus.RUNNING },
      include: { task: { include: { project: true } } },
    });

    if (user.autoMode) {
      this.scheduler.scheduleAutoComplete(session.id, durationSeconds * 1000, userId);
    }

    return this.enrichWithRemaining(session);
  }

  async pause(userId: string, id: string) {
    const session = await this.findOwned(userId, id);
    if (session.status !== SessionStatus.RUNNING) {
      throw new BadRequestException('Somente sessões em andamento podem ser pausadas');
    }

    const now = new Date();
    const additionalElapsed = Math.floor((now.getTime() - session.startedAt.getTime()) / 1000);

    this.scheduler.cancelAutoComplete(id);

    return this.prisma.pomodoroSession.update({
      where: { id },
      data: {
        status: SessionStatus.PAUSED,
        pausedAt: now,
        elapsedSeconds: session.elapsedSeconds + additionalElapsed,
      },
    });
  }

  async resume(userId: string, id: string) {
    const session = await this.findOwned(userId, id);
    if (session.status !== SessionStatus.PAUSED) {
      throw new BadRequestException('Somente sessões pausadas podem ser retomadas');
    }

    const updated = await this.prisma.pomodoroSession.update({
      where: { id },
      data: { status: SessionStatus.RUNNING, startedAt: new Date(), pausedAt: null },
    });

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { autoMode: true } });
    if (user.autoMode) {
      const remainingMs = Math.max(0, updated.durationSeconds - updated.elapsedSeconds) * 1000;
      this.scheduler.scheduleAutoComplete(id, remainingMs, userId);
    }

    return updated;
  }

  async complete(userId: string, id: string) {
    const session = await this.findOwned(userId, id);
    if (session.status === SessionStatus.COMPLETED || session.status === SessionStatus.CANCELLED) {
      throw new BadRequestException('Sessão já encerrada');
    }
    return this.completeSession(id, session.taskId, session.type);
  }

  private async completeSession(id: string, taskId: string | null, type: SessionType) {
    const updated = await this.prisma.pomodoroSession.update({
      where: { id },
      data: { status: SessionStatus.COMPLETED, completedAt: new Date() },
    });

    if (taskId && type === SessionType.FOCUS) {
      await this.prisma.task.update({
        where: { id: taskId },
        data: { completedPomodoros: { increment: 1 } },
      });
    }

    return updated;
  }

  async cancel(userId: string, id: string) {
    const session = await this.findOwned(userId, id);
    if (session.status === SessionStatus.COMPLETED || session.status === SessionStatus.CANCELLED) {
      throw new BadRequestException('Sessão já encerrada');
    }

    this.scheduler.cancelAutoComplete(id);

    return this.prisma.pomodoroSession.update({
      where: { id },
      data: { status: SessionStatus.CANCELLED },
    });
  }

  async getHistory(userId: string, query: { projectId?: string; from?: string; to?: string; page?: number }) {
    const page = query.page ?? 1;
    const take = 20;
    const skip = (page - 1) * take;

    const where: Prisma.PomodoroSessionWhereInput = {
      userId,
      status: SessionStatus.COMPLETED,
    };

    if (query.projectId) {
      where.task = { projectId: query.projectId };
    }

    if (query.from || query.to) {
      where.completedAt = {
        ...(query.from ? { gte: new Date(query.from) } : {}),
        ...(query.to ? { lte: new Date(query.to) } : {}),
      };
    }

    const [sessions, total] = await Promise.all([
      this.prisma.pomodoroSession.findMany({
        where,
        orderBy: { completedAt: 'desc' },
        skip,
        take,
        include: { task: { include: { project: true } } },
      }),
      this.prisma.pomodoroSession.count({ where }),
    ]);

    return { sessions, total, page, pages: Math.ceil(total / take) };
  }

  async getStats(userId: string, query: { from?: string; to?: string }) {
    const fromDate = query.from ? new Date(query.from) : undefined;
    const toDate = query.to ? new Date(query.to) : undefined;
    const dateRange = fromDate || toDate ? { gte: fromDate, lte: toDate } : undefined;

    const sessionWhere: Prisma.PomodoroSessionWhereInput = {
      userId,
      status: SessionStatus.COMPLETED,
      type: SessionType.FOCUS,
      ...(dateRange ? { completedAt: dateRange } : {}),
    };

    const taskWhere: Prisma.TaskWhereInput = {
      userId,
      status: 'COMPLETED',
      ...(dateRange ? { updatedAt: dateRange } : {}),
    };

    const sessions = await this.prisma.pomodoroSession.findMany({
      where: sessionWhere,
      orderBy: { completedAt: 'asc' },
    });

    const totalPomodoros = sessions.length;
    const totalFocusSeconds = sessions.reduce((acc, s) => acc + s.durationSeconds, 0);
    const completedTasks = await this.prisma.task.count({ where: taskWhere });

    const byDay: Record<string, number> = {};
    for (const s of sessions) {
      const day = s.completedAt!.toISOString().slice(0, 10);
      byDay[day] = (byDay[day] ?? 0) + 1;
    }

    return { totalPomodoros, totalFocusSeconds, completedTasks, byDay };
  }

  private async findOwned(userId: string, id: string) {
    const session = await this.prisma.pomodoroSession.findUnique({ where: { id } });
    if (!session) throw new NotFoundException('Sessão não encontrada');
    if (session.userId !== userId) throw new ForbiddenException();
    return session;
  }

  private enrichWithRemaining<T extends Pick<PomodoroSession, 'elapsedSeconds' | 'durationSeconds' | 'startedAt' | 'status'>>(
    session: T,
  ): T & SessionWithRemaining {
    const now = Date.now();
    let elapsed = session.elapsedSeconds;

    if (session.status === SessionStatus.RUNNING) {
      elapsed += Math.floor((now - session.startedAt.getTime()) / 1000);
    }

    const remaining = Math.max(0, session.durationSeconds - elapsed);
    return { ...session, elapsedSeconds: elapsed, remainingSeconds: remaining } as T & SessionWithRemaining;
  }

  private getDuration(
    type: SessionType,
    user: { focusDuration: number; shortBreakDuration: number; longBreakDuration: number },
  ) {
    if (type === SessionType.FOCUS) return user.focusDuration;
    if (type === SessionType.SHORT_BREAK) return user.shortBreakDuration;
    return user.longBreakDuration;
  }
}
