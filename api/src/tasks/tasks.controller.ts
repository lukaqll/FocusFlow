import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/user.decorator';
import { RequestUser } from '../common/types';
import { TasksService } from './tasks.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';

@ApiTags('tasks')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Token JWT ausente ou inválido' })
@Controller()
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get('projects/:projectId/tasks')
  @ApiOperation({ summary: 'Listar tarefas de um projeto' })
  @ApiNotFoundResponse({ description: 'Projeto não encontrado' })
  @ApiForbiddenResponse({ description: 'Projeto pertence a outro usuário' })
  findByProject(@CurrentUser() user: RequestUser, @Param('projectId', ParseUUIDPipe) projectId: string) {
    return this.tasksService.findByProject(user.id, projectId);
  }

  @Post('tasks')
  @ApiOperation({ summary: 'Criar tarefa' })
  @ApiNotFoundResponse({ description: 'Projeto não encontrado' })
  @ApiForbiddenResponse({ description: 'Projeto pertence a outro usuário' })
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateTaskDto) {
    return this.tasksService.create(user.id, dto);
  }

  @Get('tasks/:id')
  @ApiOperation({ summary: 'Buscar tarefa por ID' })
  @ApiNotFoundResponse({ description: 'Tarefa não encontrada' })
  @ApiForbiddenResponse({ description: 'Tarefa pertence a outro usuário' })
  findOne(@CurrentUser() user: RequestUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.tasksService.findOne(user.id, id);
  }

  @Patch('tasks/:id')
  @ApiOperation({ summary: 'Atualizar tarefa' })
  @ApiNotFoundResponse({ description: 'Tarefa não encontrada' })
  @ApiForbiddenResponse({ description: 'Tarefa pertence a outro usuário' })
  update(@CurrentUser() user: RequestUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTaskDto) {
    return this.tasksService.update(user.id, id, dto);
  }

  @Delete('tasks/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Excluir tarefa' })
  @ApiNotFoundResponse({ description: 'Tarefa não encontrada' })
  @ApiForbiddenResponse({ description: 'Tarefa pertence a outro usuário' })
  remove(@CurrentUser() user: RequestUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.tasksService.remove(user.id, id);
  }
}
