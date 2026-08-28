import { Body, Controller, Get, HttpCode, HttpStatus, Post, Query, Res } from '@nestjs/common';
import { Response } from 'express';
import { IsString } from 'class-validator';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Criar nova conta' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Autenticar usuário' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Public()
  @Get('google')
  googleAuth(@Res() res: Response) {
    res.redirect(this.authService.getGoogleAuthUrl());
  }

  @Public()
  @Get('google/callback')
  async googleCallback(@Query('code') code: string, @Res() res: Response) {
    try {
      const token = await this.authService.handleGoogleCallback(code);
      res.redirect(`focusflow://auth?token=${token}`);
    } catch {
      res.redirect('focusflow://auth?error=google_failed');
    }
  }

  @Public()
  @Post('google/token')
  @HttpCode(HttpStatus.OK)
  async googleToken(@Body() body: { idToken: string }) {
    return this.authService.verifyGoogleIdToken(body.idToken);
  }
}
