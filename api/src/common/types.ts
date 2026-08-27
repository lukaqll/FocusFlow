export interface RequestUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  focusDuration: number;
  shortBreakDuration: number;
  longBreakDuration: number;
  longBreakInterval: number;
  createdAt: Date;
  updatedAt: Date;
}
