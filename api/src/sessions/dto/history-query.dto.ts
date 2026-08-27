import { Type } from 'class-transformer';
import { IsInt, IsISO8601, IsOptional, IsUUID, Min } from 'class-validator';

export class HistoryQueryDto {
  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsISO8601()
  from?: string;

  @IsOptional()
  @IsISO8601()
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
}
