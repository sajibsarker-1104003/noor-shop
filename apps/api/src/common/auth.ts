import {
  applyDecorators, CanActivate, createParamDecorator, ExecutionContext, ForbiddenException,
  Injectable, SetMetadata, UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ApiBearerAuth } from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { Role, User, VendorStatus } from '../database/entities';

export const Public = () => SetMetadata('public', true);
export const Roles = (...roles: Role[]) => applyDecorators(SetMetadata('roles', roles), ApiBearerAuth());
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): User => ctx.switchToHttp().getRequest().user);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private reflector: Reflector, private jwt: JwtService, private db: DataSource) {}

  async canActivate(ctx: ExecutionContext) {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride('public', targets)) return true;

    const req = ctx.switchToHttp().getRequest();
    const [type, token] = (req.headers.authorization ?? '').split(' ');
    if (type !== 'Bearer' || !token) throw new UnauthorizedException('Login required');

    let sub: string;
    try {
      sub = (await this.jwt.verifyAsync(token)).sub;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
    // Read from the database so role and vendor suspension apply immediately.
    const user = await this.db.getRepository(User).findOne({ where: { id: sub }, relations: { vendor: true } });
    if (!user) throw new UnauthorizedException('User not found');
    req.user = user;

    const roles: Role[] | undefined = this.reflector.getAllAndOverride('roles', targets);
    if (roles && !roles.includes(user.role)) throw new ForbiddenException('You do not have access');
    if (roles && user.role === Role.VENDOR && user.vendor?.status !== VendorStatus.APPROVED) {
      throw new ForbiddenException('Your shop is not approved yet');
    }
    return true;
  }
}
