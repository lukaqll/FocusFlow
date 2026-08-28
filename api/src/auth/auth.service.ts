import { Injectable, ConflictException, UnauthorizedException, HttpException, HttpStatus } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { OAuth2Client } from 'google-auth-library';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  private readonly oauth2Client: OAuth2Client;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {
    this.oauth2Client = new OAuth2Client(
      config.getOrThrow('GOOGLE_CLIENT_ID'),
      config.getOrThrow('GOOGLE_CLIENT_SECRET'),
      config.getOrThrow('GOOGLE_CALLBACK_URL'),
    );
  }

  async register(dto: RegisterDto) {
    if (dto.password !== dto.passwordConfirmation) {
      throw new HttpException('As senhas devem ser iguais', HttpStatus.BAD_REQUEST);
    }

    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('E-mail já cadastrado');

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.prisma.user.create({
      data: { name: dto.name, email: dto.email, passwordHash },
    });

    return this.buildTokenResponse(user.id, user.email);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) throw new UnauthorizedException('Credenciais inválidas');
    if (!user.passwordHash) throw new UnauthorizedException('Use o login com Google para esta conta');

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Credenciais inválidas');

    return this.buildTokenResponse(user.id, user.email);
  }

  getGoogleAuthUrl(): string {
    return this.oauth2Client.generateAuthUrl({
      scope: ['email', 'profile'],
      access_type: 'online',
    });
  }

  async handleGoogleCallback(code: string): Promise<string> {
    const { tokens } = await this.oauth2Client.getToken(code);
    return this.findOrCreateGoogleUser(tokens.id_token!);
  }

  async verifyGoogleIdToken(idToken: string): Promise<{ accessToken: string }> {
    const token = await this.findOrCreateGoogleUser(idToken);
    return { accessToken: token };
  }

  private async findOrCreateGoogleUser(idToken: string): Promise<string> {
    const ticket = await this.oauth2Client.verifyIdToken({
      idToken,
      audience: [
        this.config.getOrThrow('GOOGLE_CLIENT_ID'),
        this.config.get('GOOGLE_ANDROID_CLIENT_ID', ''),
      ],
    });

    const payload = ticket.getPayload()!;
    const googleId = payload.sub;
    const email = payload.email!;
    const name = payload.name ?? email.split('@')[0];

    let user = await this.prisma.user.findFirst({
      where: { OR: [{ googleId }, { email }] },
    });

    if (!user) {
      user = await this.prisma.user.create({
        data: { googleId, email, name },
      });
    } else if (!user.googleId) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { googleId },
      });
    }

    return this.jwt.sign({ sub: user.id, email: user.email });
  }

  private buildTokenResponse(userId: string, email: string) {
    const token = this.jwt.sign({ sub: userId, email });
    return { accessToken: token };
  }
}
