import { Body, ConflictException, Controller, Get, Injectable, Module, Post, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import * as bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { Role, User, Vendor } from '../database/entities';
import { CurrentUser, Public } from '../common/auth';

const lower = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

class LoginDto {
  @Transform(lower) @IsEmail() email: string;
  @IsString() @MaxLength(72) password: string;
}

class RegisterDto {
  @Transform(trim) @IsString() @MinLength(2) @MaxLength(80) name: string;
  @Transform(lower) @IsEmail() email: string;
  @IsString() @MinLength(8) @MaxLength(72) password: string;
  /** Send a shop name to register as a vendor. */
  @IsOptional() @Transform(trim) @IsString() @MinLength(2) @MaxLength(80) shopName?: string;
}

@Injectable()
class AuthService {
  constructor(private db: DataSource, private jwt: JwtService) {}

  async register(dto: RegisterDto) {
    const passwordHash = await bcrypt.hash(dto.password, 12);
    try {
      const user = await this.db.transaction(async (m) => {
        const vendor = dto.shopName ? await m.save(Vendor, { shopName: dto.shopName }) : null;
        return m.save(User, {
          name: dto.name, email: dto.email, passwordHash,
          role: vendor ? Role.VENDOR : Role.CUSTOMER, vendorId: vendor?.id ?? null,
        });
      });
      return this.session(user.id);
    } catch (e: any) {
      if (e?.code === '23505') throw new ConflictException('Email or shop name is already used');
      throw e;
    }
  }

  async login(dto: LoginDto) {
    const user = await this.db.getRepository(User).findOne({
      where: { email: dto.email }, select: { id: true, passwordHash: true },
    });
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Wrong email or password');
    }
    return this.session(user.id);
  }

  private async session(id: string) {
    const user = await this.db.getRepository(User).findOneOrFail({ where: { id }, relations: { vendor: true } });
    return { accessToken: await this.jwt.signAsync({ sub: id }), user };
  }
}

@ApiTags('auth')
@Controller('auth')
class AuthController {
  constructor(private auth: AuthService) {}

  @Public() @Throttle({ default: { limit: 10, ttl: 60_000 } }) @Post('register')
  register(@Body() dto: RegisterDto) { return this.auth.register(dto); }

  @Public() @Throttle({ default: { limit: 10, ttl: 60_000 } }) @Post('login')
  login(@Body() dto: LoginDto) { return this.auth.login(dto); }

  @ApiBearerAuth() @Get('me')
  me(@CurrentUser() user: User) { return user; }
}

@Module({ controllers: [AuthController], providers: [AuthService] })
export class AuthModule {}
