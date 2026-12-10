import { Body, ConflictException, Controller, Get, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { DataSource } from 'typeorm';
import { FulfillmentStatus, Refund, RefundStatus, Role, User, VendorOrder } from '../database/entities';
import { CurrentUser, Roles } from '../common/auth';
import { InventoryModule, InventoryService } from '../inventory/inventory.module';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.module';

const RETURN_DAYS = 7;

class RequestDto {
  @IsUUID() vendorOrderId: string;
  @IsString() @MinLength(5) @MaxLength(500) reason: string;
}
class DecideDto {
  @IsBoolean() approve: boolean;
  /** Put returned goods back into stock. */
  @IsBoolean() restock: boolean;
}

@Injectable()
class RefundsService {
  constructor(
    private db: DataSource,
    private inventory: InventoryService,
    private audit: AuditService,
    private notifications: NotificationsService,
  ) {}

  async request(customer: User, dto: RequestDto) {
    const vo = await this.db.getRepository(VendorOrder).findOne({
      where: { id: dto.vendorOrderId, order: { customerId: customer.id } },
    });
    if (!vo) throw new NotFoundException('Package not found');
    const limit = RETURN_DAYS * 86_400_000;
    if (vo.status !== FulfillmentStatus.DELIVERED || !vo.deliveredAt || Date.now() - vo.deliveredAt.getTime() > limit) {
      throw new ConflictException(`Returns are allowed within ${RETURN_DAYS} days of delivery`);
    }
    try {
      return await this.db.getRepository(Refund).save({ ...dto, customerId: customer.id, amount: vo.subtotal });
    } catch (e: any) {
      if (e?.code === '23505') throw new ConflictException('A return was already requested');
      throw e;
    }
  }

  all() {
    return this.db.getRepository(Refund).find({ order: { createdAt: 'DESC' }, take: 100 });
  }

  decide(admin: User, id: string, dto: DecideDto) {
    return this.db.transaction(async (m) => {
      const refund = await m.findOne(Refund, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!refund) throw new NotFoundException('Refund not found');
      if (refund.status !== RefundStatus.REQUESTED) throw new ConflictException('Already decided');
      const status = dto.approve ? RefundStatus.APPROVED : RefundStatus.REJECTED;
      await m.update(Refund, id, { status });
      if (dto.approve && dto.restock) {
        const vo = await m.findOneOrFail(VendorOrder, { where: { id: refund.vendorOrderId }, relations: { items: true } });
        await this.inventory.apply(m, vo.items, 0, 1);
      }
      await this.audit.log(m, admin.id, `REFUND_${status}`, id);
      await this.notifications.notify(m, refund.customerId, `Your return request was ${status.toLowerCase()}`);
      return { ok: true, status };
    });
  }
}

@ApiTags('refunds')
@Controller()
class RefundsController {
  constructor(private service: RefundsService) {}

  @Roles(Role.CUSTOMER) @Post('refunds')
  request(@CurrentUser() u: User, @Body() dto: RequestDto) { return this.service.request(u, dto); }

  @Roles(Role.ADMIN) @Get('admin/refunds') all() { return this.service.all(); }

  @Roles(Role.ADMIN) @Patch('admin/refunds/:id')
  decide(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: DecideDto) {
    return this.service.decide(u, id, dto);
  }
}

@Module({ imports: [InventoryModule], controllers: [RefundsController], providers: [RefundsService] })
export class RefundsModule {}
