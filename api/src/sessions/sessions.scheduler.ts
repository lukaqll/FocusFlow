import { Injectable, Logger } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { SessionStatus, SessionType } from '@prisma/client';

const INACTIVITY_THRESHOLD_MS = 15 * 60 * 1000;

@Injectable()
export class SessionsScheduler {
  private readonly logger = new Logger(SessionsScheduler.name);

  constructor(
    private readonly schedulerRegistry: SchedulerRegistry,
    private readonly prisma: PrismaService,
  ) {}

  scheduleAutoComplete(sessionId: string, remainingMs: number, userId: string): void {
    this.cancelAutoComplete(sessionId);

    const timeout = setTimeout(() => this.handleAutoComplete(sessionId, userId), remainingMs);
    this.schedulerRegistry.addTimeout(sessionId, timeout);
  }

  cancelAutoComplete(sessionId: string): void {
    try {
      this.schedulerRegistry.deleteTimeout(sessionId);
    } catch {
      // timeout não existia, ok
    }
  }

  private async handleAutoComplete(sessionId: string, userId: string): Promise<void> {
    try {
      const session = await this.prisma.pomodoroSession.findUnique({ where: { id: sessionId } });
      if (!session || session.status !== SessionStatus.RUNNING) return;

      await this.prisma.pomodoroSession.update({
        where: { id: sessionId },
        data: { status: SessionStatus.COMPLETED, completedAt: new Date() },
      });

      if (session.taskId && session.type === SessionType.FOCUS) {
        await this.prisma.task.update({
          where: { id: session.taskId },
          data: { completedPomodoros: { increment: 1 } },
        });
      }

      const user = await this.prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { autoMode: true, lastSeenAt: true, focusDuration: true, shortBreakDuration: true, longBreakDuration: true, longBreakInterval: true },
      });

      const inactiveMs = user.lastSeenAt ? Date.now() - user.lastSeenAt.getTime() : Infinity;
      if (!user.autoMode || inactiveMs > INACTIVITY_THRESHOLD_MS) return;

      const nextType = await this.computeNextType(userId, session.type, user.longBreakInterval);
      const durationSeconds = this.getDuration(nextType, user);

      const next = await this.prisma.pomodoroSession.create({
        data: {
          userId,
          taskId: session.taskId,
          type: nextType,
          durationSeconds,
          status: SessionStatus.RUNNING,
        },
      });

      this.scheduleAutoComplete(next.id, durationSeconds * 1000, userId);
    } catch (err) {
      this.logger.error(`Auto-complete falhou para sessão ${sessionId}`, err);
    }
  }

  private async computeNextType(userId: string, completedType: SessionType, longBreakInterval: number): Promise<SessionType> {
    if (completedType !== SessionType.FOCUS) return SessionType.FOCUS;

    const lastLongBreak = await this.prisma.pomodoroSession.findFirst({
      where: { userId, type: SessionType.LONG_BREAK, status: SessionStatus.COMPLETED },
      orderBy: { completedAt: 'desc' },
    });

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { cycleResetAt: true } });
    const anchors = [lastLongBreak?.completedAt, user.cycleResetAt].filter(Boolean) as Date[];
    const anchor = anchors.length ? new Date(Math.max(...anchors.map((d) => d.getTime()))) : null;

    const focusCount = await this.prisma.pomodoroSession.count({
      where: {
        userId,
        type: SessionType.FOCUS,
        status: SessionStatus.COMPLETED,
        ...(anchor ? { completedAt: { gt: anchor } } : {}),
      },
    });

    return focusCount % longBreakInterval === 0 ? SessionType.LONG_BREAK : SessionType.SHORT_BREAK;
  }

  private getDuration(
    type: SessionType,
    user: { focusDuration: number; shortBreakDuration: number; longBreakDuration: number },
  ): number {
    if (type === SessionType.FOCUS) return user.focusDuration;
    if (type === SessionType.SHORT_BREAK) return user.shortBreakDuration;
    return user.longBreakDuration;
  }
}
