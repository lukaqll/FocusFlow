import { Controller, Get } from '@nestjs/common';
import { Public } from './common/decorators/public.decorator.js';

@Controller()
export class AppController {
  @Public()
  @Get('healthcheck')
  healthCheck() {
    return {status: 'ok'};
  }

}
