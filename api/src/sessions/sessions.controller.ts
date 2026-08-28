import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/user.decorator';
import { RequestUser } from '../common/types';
import { SessionsService } from './sessions.service';
import { StartSessionDto } from './dto/start-session.dto';
import { HistoryQueryDto } from './dto/history-query.dto';
import { StatsQueryDto } from './dto/stats-query.dto';

@ApiTags('sessions')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Token JWT ausente ou inválido' })
@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Get('active')
  @ApiOperation({ summary: 'Retorna a sessão ativa do usuário (running ou paused)' })
  getActive(@CurrentUser() user: RequestUser) {
    return this.sessionsService.getActive(user.id);
  }

  @Post('start')
  @ApiOperation({ summary: 'Inicia uma nova sessão Pomodoro' })
  @ApiConflictResponse({ description: 'Já existe uma sessão ativa' })
  @ApiNotFoundResponse({ description: 'Tarefa não encontrada' })
  @ApiForbiddenResponse({ description: 'Tarefa pertence a outro usuário' })
  start(@CurrentUser() user: RequestUser, @Body() dto: StartSessionDto) {
    return this.sessionsService.start(user.id, dto);
  }

  @Post(':id/pause')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Pausa a sessão' })
  @ApiNotFoundResponse({ description: 'Sessão não encontrada' })
  @ApiForbiddenResponse({ description: 'Sessão pertence a outro usuário' })
  @ApiBadRequestResponse({ description: 'Sessão não está em andamento' })
  pause(@CurrentUser() user: RequestUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.sessionsService.pause(user.id, id);
  }

  @Post(':id/resume')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Retoma a sessão pausada' })
  @ApiNotFoundResponse({ description: 'Sessão não encontrada' })
  @ApiForbiddenResponse({ description: 'Sessão pertence a outro usuário' })
  @ApiBadRequestResponse({ description: 'Sessão não está pausada' })
  resume(@CurrentUser() user: RequestUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.sessionsService.resume(user.id, id);
  }

  @Post(':id/complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Marca sessão como concluída' })
  @ApiNotFoundResponse({ description: 'Sessão não encontrada' })
  @ApiForbiddenResponse({ description: 'Sessão pertence a outro usuário' })
  @ApiBadRequestResponse({ description: 'Sessão já encerrada' })
  complete(@CurrentUser() user: RequestUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.sessionsService.complete(user.id, id);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancela a sessão' })
  @ApiNotFoundResponse({ description: 'Sessão não encontrada' })
  @ApiForbiddenResponse({ description: 'Sessão pertence a outro usuário' })
  @ApiBadRequestResponse({ description: 'Sessão já encerrada' })
  cancel(@CurrentUser() user: RequestUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.sessionsService.cancel(user.id, id);
  }

  @Post('reset-cycle')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Zera o ciclo atual sem apagar o histórico' })
  resetCycle(@CurrentUser() user: RequestUser) {
    return this.sessionsService.resetCycle(user.id);
  }

  @Get('history')
  @ApiOperation({ summary: 'Histórico de sessões concluídas' })
  @ApiBadRequestResponse({ description: 'Parâmetros de filtro inválidos' })
  getHistory(@CurrentUser() user: RequestUser, @Query() query: HistoryQueryDto) {
    return this.sessionsService.getHistory(user.id, query);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Métricas de produtividade' })
  @ApiBadRequestResponse({ description: 'Datas inválidas' })
  getStats(@CurrentUser() user: RequestUser, @Query() query: StatsQueryDto) {
    return this.sessionsService.getStats(user.id, query);
  }
}
