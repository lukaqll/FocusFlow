import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsInt, IsBoolean, Min, Max, MinLength, MaxLength } from 'class-validator';

export class UpdateUserDto {
  @ApiPropertyOptional({ example: 'João Silva' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ example: 1500, description: 'Duração do foco em segundos (60–3600)' })
  @IsOptional()
  @IsInt()
  @Min(60)
  @Max(3600)
  focusDuration?: number;

  @ApiPropertyOptional({ example: 300, description: 'Duração da pausa curta em segundos (60–1800)' })
  @IsOptional()
  @IsInt()
  @Min(60)
  @Max(1800)
  shortBreakDuration?: number;

  @ApiPropertyOptional({ example: 900, description: 'Duração da pausa longa em segundos (60–1800)' })
  @IsOptional()
  @IsInt()
  @Min(60)
  @Max(1800)
  longBreakDuration?: number;

  @ApiPropertyOptional({ example: 4, description: 'Pomodoros até pausa longa (1–10)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  longBreakInterval?: number;

  @ApiPropertyOptional({ example: true, description: 'Iniciar próximas sessões automaticamente' })
  @IsOptional()
  @IsBoolean()
  autoMode?: boolean;
}
