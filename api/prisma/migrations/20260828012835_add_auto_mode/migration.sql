-- AlterTable
ALTER TABLE "User" ADD COLUMN     "autoMode" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "lastSeenAt" TIMESTAMP(3);
