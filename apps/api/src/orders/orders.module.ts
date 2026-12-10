import { BadRequestException, Body, ConflictException, Controller, Get, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { DataSource } from 'typeorm';
import { CartItem, FulfillmentStatus as F, Order, OrderItem, Product, Role, ShipmentEvent, User, VendorOrder, VendorStatus } from '../database/entities';
import { CurrentUser, Roles } from '../common/auth';
import { InventoryModule, InventoryService } from '../inventory/inventory.module';
import { PaymentsModule, PaymentsService, deliveryFee } from '../payments/payments.service';
import { FulfillmentModule, FulfillmentService } from '../fulfillment/fulfillment.module';
import { NotificationsService } from '../notifications/notifications.module';

class CheckoutDto {
  @IsString() @MinLength(2) @MaxLength(80) recipientName: string;
  @Matches(/^01[3-9]\d{8}$/, { message: 'phone must be a valid 11-digit mobile number' }) phone: string;
  @IsString() @MinLength(8) @MaxLength(300) address: string;
  @IsString() @MinLength(2) @MaxLength(60) city: string;
}

@Injectable()
class OrdersService {
  constructor(
    private db: DataSource,
    private inventory: InventoryService,
    private payments: PaymentsService,
    private fulfillment: FulfillmentService,
    private notifications: NotificationsService,
  ) {}

  checkout(customer: User, dto: CheckoutDto) {
    return this.db.transaction(async (m) => {
      // Serialise checkouts per customer so a double click cannot create two orders.
      await m.findOne(User, { where: { id: customer.id }, lock: { mode: 'pessimistic_write' } });
      const cart = await m.findBy(CartItem, { userId: customer.id });
      if (!cart.length) throw new BadRequestException('Your cart is empty');

      const variants = await this.inventory.lock(m, cart.map((c) => c.variantId));
      const lines: { vendorId: string; variantId: string; productName: string; variantName: string; sku: string; unitPrice: number; quantity: number }[] = [];
      for (const item of cart) {
        const v = variants.get(item.variantId);
        const p = v && (await m.findOne(Product, { where: { id: v.productId }, relations: { vendor: true } }));
        if (!v || !v.active || !p || !p.active || p.vendor.status !== VendorStatus.APPROVED) {
          throw new ConflictException('An item in your cart is no longer available');
        }
        if (item.quantity > v.stock - v.reserved) throw new ConflictException(`Not enough stock: ${p.name} (${v.name})`);
        // Price always comes from the database, never from the client.
        lines.push({ vendorId: p.vendorId, variantId: v.id, productName: p.name, variantName: v.name, sku: v.sku, unitPrice: v.price, quantity: item.quantity });
      }

      const sum = (list: typeof lines) => list.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
      const itemsTotal = sum(lines);
      const fee = deliveryFee(dto.city);
      const order = await m.save(Order, { ...dto, customerId: customer.id, itemsTotal, deliveryFee: fee, total: itemsTotal + fee });

      for (const vendorId of new Set(lines.map((l) => l.vendorId))) {
        const own = lines.filter((l) => l.vendorId === vendorId);
        const vo = await m.save(VendorOrder, { orderId: order.id, vendorId, subtotal: sum(own) });
        await m.insert(OrderItem, own.map(({ vendorId: _, ...line }) => ({ ...line, vendorOrderId: vo.id })));
        await m.insert(ShipmentEvent, { vendorOrderId: vo.id, status: F.CONFIRMED, actorId: customer.id });
        await this.notifications.notifyVendor(m, vendorId, `New order #${order.id.slice(0, 8)} received`);
      }

      await this.inventory.apply(m, lines, 1, 0);
      await m.delete(CartItem, { userId: customer.id });
      return { id: order.id, total: order.total };
    });
  }

  cancel(customer: User, id: string) {
    return this.db.transaction(async (m) => {
      const order = await m.findOne(Order, { where: { id, customerId: customer.id }, lock: { mode: 'pessimistic_write' } });
      if (!order) throw new NotFoundException('Order not found');
      const parts = await m.findBy(VendorOrder, { orderId: id });
      const open = parts.filter((p) => p.status !== F.CANCELLED);
      if (!open.length || open.some((p) => p.status === F.SHIPPED || p.status === F.DELIVERED)) {
        throw new ConflictException('This order can no longer be cancelled');
      }
      for (const part of open.sort((a, b) => a.id.localeCompare(b.id))) {
        await this.fulfillment.move(m, part.id, F.CANCELLED, customer.id);
        await this.notifications.notifyVendor(m, part.vendorId, `Order #${id.slice(0, 8)} was cancelled`);
      }
      await this.payments.sync(m, id);
      return { ok: true };
    });
  }

  list(customerId: string) {
    return this.db.getRepository(Order).find({ where: { customerId }, order: { createdAt: 'DESC' } });
  }

  async one(customerId: string, id: string) {
    const order = await this.db.getRepository(Order).findOne({
      where: { id, customerId },
      relations: { vendorOrders: { items: true, vendor: true, events: true } },
    });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }
}

@ApiTags('orders')
@Controller('orders')
class OrdersController {
  constructor(private service: OrdersService) {}

  @Roles(Role.CUSTOMER) @Post('checkout')
  checkout(@CurrentUser() u: User, @Body() dto: CheckoutDto) { return this.service.checkout(u, dto); }

  @Roles(Role.CUSTOMER) @Get() list(@CurrentUser() u: User) { return this.service.list(u.id); }

  @Roles(Role.CUSTOMER) @Get(':id')
  one(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.service.one(u.id, id); }

  @Roles(Role.CUSTOMER) @Post(':id/cancel')
  cancel(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.service.cancel(u, id); }
}

@Module({
  imports: [InventoryModule, PaymentsModule, FulfillmentModule],
  controllers: [OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
