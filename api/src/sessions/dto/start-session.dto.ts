import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { SessionType } from '@prisma/client';

export class StartSessionDto {
  @ApiProperty({ enum: SessionType, example: 'FOCUS' })
  @IsEnum(SessionType)
  type: SessionType;

  @ApiPropertyOptional({ example: 'uuid-da-tarefa', description: 'Tarefa vinculada (opcional)' })
  @IsOptional()
  @IsUUID()
  taskId?: string;
}
