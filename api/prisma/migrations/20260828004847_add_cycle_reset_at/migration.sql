-- AlterTable
ALTER TABLE "PomodoroSession" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "cycleResetAt" TIMESTAMP(3);
