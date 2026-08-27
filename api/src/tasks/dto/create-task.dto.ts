import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, IsUUID, Max, Min, MinLength, MaxLength } from 'class-validator';

export class CreateTaskDto {
  @ApiProperty({ example: 'Implementar autenticação' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional({ example: 3, description: 'Número estimado de pomodoros' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  estimatedPomodoros?: number;

  @ApiProperty({ example: 'uuid-do-projeto' })
  @IsUUID()
  projectId: string;
}
