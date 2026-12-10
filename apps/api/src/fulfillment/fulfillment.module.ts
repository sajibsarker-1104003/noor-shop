import { Body, ConflictException, Controller, Get, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { DataSource, EntityManager } from 'typeorm';
import { FulfillmentStatus as F, Order, Role, ShipmentEvent, User, VendorOrder } from '../database/entities';
import { CurrentUser, Roles } from '../common/auth';
import { InventoryModule, InventoryService } from '../inventory/inventory.module';
import { PaymentsModule, PaymentsService } from '../payments/payments.service';
import { NotificationsService } from '../notifications/notifications.module';

const NEXT: Record<F, F[]> = {
  [F.CONFIRMED]: [F.PACKED, F.CANCELLED],
  [F.PACKED]: [F.SHIPPED, F.CANCELLED],
  [F.SHIPPED]: [F.DELIVERED],
  [F.DELIVERED]: [],
  [F.CANCELLED]: [],
};

class StatusDto {
  @IsEnum(F) status: F;
}

@Injectable()
export class FulfillmentService {
  constructor(
    private db: DataSource,
    private inventory: InventoryService,
    private payments: PaymentsService,
    private notifications: NotificationsService,
  ) {}

  /** Move one vendor order. Caller holds the parent order lock. */
  async move(m: EntityManager, vendorOrderId: string, status: F, actorId: string) {
    const vo = await m.findOneOrFail(VendorOrder, { where: { id: vendorOrderId } });
    if (!NEXT[vo.status].includes(status)) {
      throw new ConflictException(`Cannot change ${vo.status} to ${status}`);
    }
    const items = (await m.findOneOrFail(VendorOrder, { where: { id: vo.id }, relations: { items: true } })).items;
    if (status === F.CANCELLED) await this.inventory.apply(m, items, -1, 0);
    // Delivered goods leave stock for good and the reservation is consumed.
    if (status === F.DELIVERED) await this.inventory.apply(m, items, -1, -1);

    await m.update(VendorOrder, vo.id, { status, ...(status === F.DELIVERED ? { deliveredAt: new Date() } : {}) });
    await m.insert(ShipmentEvent, { vendorOrderId: vo.id, status, actorId });
  }

  update(vendorId: string, id: string, status: F, actorId: string) {
    return this.db.transaction(async (m) => {
      const found = await m.findOneBy(VendorOrder, { id, vendorId });
      if (!found) throw new NotFoundException('Order not found');
      // Lock order: parent order, then variants. Customer cancel uses the same order.
      const order = await m.findOneOrFail(Order, { where: { id: found.orderId }, lock: { mode: 'pessimistic_write' } });
      await this.move(m, id, status, actorId);
      await this.payments.sync(m, order.id);
      await this.notifications.notify(m, order.customerId, `Order #${order.id.slice(0, 8)}: a package is now ${status}`);
      return { ok: true, status };
    });
  }

  async forVendor(vendorId: string) {
    const list = await this.db.getRepository(VendorOrder).find({
      where: { vendorId }, relations: { items: true, order: true }, order: { createdAt: 'DESC' }, take: 100,
    });
    // A vendor sees delivery details but not the other vendors' part of the order.
    return list.map(({ order, ...vo }) => ({
      ...vo,
      delivery: { name: order.recipientName, phone: order.phone, address: order.address, city: order.city },
    }));
  }
}

@ApiTags('fulfillment')
@Controller('vendor/orders')
class FulfillmentController {
  constructor(private service: FulfillmentService) {}

  @Roles(Role.VENDOR) @Get() list(@CurrentUser() u: User) { return this.service.forVendor(u.vendorId!); }

  @Roles(Role.VENDOR) @Patch(':id/status')
  update(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: StatusDto) {
    return this.service.update(u.vendorId!, id, dto.status, u.id);
  }
}

@Module({
  imports: [InventoryModule, PaymentsModule],
  controllers: [FulfillmentController],
  providers: [FulfillmentService],
  exports: [FulfillmentService],
})
export class FulfillmentModule {}
