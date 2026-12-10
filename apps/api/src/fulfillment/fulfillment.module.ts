import { Body, ConflictException, Controller, Get, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { DataSource, EntityManager } from 'typeorm';
import { FulfillmentStatus as F, Order, Product, Role, ShipmentEvent, User, Variant, VendorOrder } from '../database/entities';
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
    if (status === F.DELIVERED) await this.inventory.apply(m, items, -1, -1);

    await m.update(VendorOrder, vo.id, { status, ...(status === F.DELIVERED ? { deliveredAt: new Date() } : {}) });
    await m.insert(ShipmentEvent, { vendorOrderId: vo.id, status, actorId });
  }

  update(vendorId: string, id: string, status: F, actorId: string) {
    return this.db.transaction(async (m) => {
      const found = await m.findOneBy(VendorOrder, { id, vendorId });
      if (!found) throw new NotFoundException('Order not found');
      const order = await m.findOneOrFail(Order, { where: { id: found.orderId }, lock: { mode: 'pessimistic_write' } });
      await this.move(m, id, status, actorId);
      await this.payments.sync(m, order.id);
      await this.notifications.notify(m, order.customerId, `Order #${order.id.slice(0, 8)}: a package is now ${status}`);
      return { ok: true, status };
    });
  }

  async forVendor(vendorId: string) {
    const list = await this.db.getRepository(VendorOrder).find({
      where: { vendorId }, relations: { items: true, order: true, events: true }, order: { createdAt: 'DESC' }, take: 100,
    });
    return list.map(({ order, ...vo }) => ({
      ...vo,
      paymentMethod: order.paymentMethod,
      orderNote: order.orderNote,
      delivery: { name: order.recipientName, phone: order.phone, address: order.address, city: order.city },
    }));
  }

  async analytics(vendorId: string) {
    const orders = await this.db.getRepository(VendorOrder).find({ where: { vendorId } });
    const products = await this.db.getRepository(Product).find({ where: { vendorId }, relations: { variants: true } });
    const delivered = orders.filter((o) => o.status === F.DELIVERED);
    const activeOrders = orders.filter((o) => [F.CONFIRMED, F.PACKED, F.SHIPPED].includes(o.status));
    const revenue = delivered.reduce((s, o) => s + o.subtotal, 0);
    const pendingRevenue = activeOrders.reduce((s, o) => s + o.subtotal, 0);
    const lowStockVariants = products.flatMap((p) =>
      p.variants.filter((v) => v.stock - v.reserved <= 5).map((v) => ({ productName: p.name, ...v })),
    );
    return {
      totalOrders: orders.length,
      deliveredOrders: delivered.length,
      activeOrders: activeOrders.length,
      revenue,
      pendingRevenue,
      totalProducts: products.length,
      lowStockVariants,
    };
  }
}

@ApiTags('fulfillment')
@Controller('vendor')
class FulfillmentController {
  constructor(private service: FulfillmentService) {}

  @Roles(Role.VENDOR) @Get('analytics') analytics(@CurrentUser() u: User) { return this.service.analytics(u.vendorId!); }

  @Roles(Role.VENDOR) @Get('orders') list(@CurrentUser() u: User) { return this.service.forVendor(u.vendorId!); }

  @Roles(Role.VENDOR) @Patch('orders/:id/status')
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
