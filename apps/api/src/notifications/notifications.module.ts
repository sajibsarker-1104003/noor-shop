import { Controller, Get, Global, Injectable, Module, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DataSource, EntityManager } from 'typeorm';
import { Notification, User } from '../database/entities';
import { CurrentUser } from '../common/auth';

@Injectable()
export class NotificationsService {
  constructor(private db: DataSource) {}

  notify(m: EntityManager, userId: string, message: string) {
    return m.insert(Notification, { userId, message });
  }
  async notifyVendor(m: EntityManager, vendorId: string, message: string) {
    const staff = await m.find(User, { where: { vendorId } });
    for (const user of staff) await this.notify(m, user.id, message);
  }
  list(userId: string) {
    return this.db.getRepository(Notification).find({ where: { userId }, order: { createdAt: 'DESC' }, take: 50 });
  }
  async readAll(userId: string) {
    await this.db.getRepository(Notification).update({ userId, read: false }, { read: true });
    return { ok: true };
  }
}

@ApiTags('notifications') @ApiBearerAuth()
@Controller('notifications')
class NotificationsController {
  constructor(private service: NotificationsService) {}
  @Get() list(@CurrentUser() u: User) { return this.service.list(u.id); }
  @Patch('read') readAll(@CurrentUser() u: User) { return this.service.readAll(u.id); }
}

@Global()
@Module({ controllers: [NotificationsController], providers: [NotificationsService], exports: [NotificationsService] })
export class NotificationsModule {}
