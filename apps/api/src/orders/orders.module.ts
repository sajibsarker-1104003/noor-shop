import { BadRequestException, Body, ConflictException, Controller, Get, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { DataSource } from 'typeorm';
import { CartItem, Coupon, FulfillmentStatus as F, Order, OrderItem, Product, Role, ShipmentEvent, User, Variant, VendorOrder, VendorStatus } from '../database/entities';
import { CurrentUser, Roles } from '../common/auth';
import { InventoryModule, InventoryService } from '../inventory/inventory.module';
import { PaymentsModule, PaymentsService, deliveryFee } from '../payments/payments.service';
import { FulfillmentModule, FulfillmentService } from '../fulfillment/fulfillment.module';
import { NotificationsService } from '../notifications/notifications.module';
import { EngagementModule, EngagementService } from '../engagement/engagement.module';

class CheckoutDto {
  @IsString() @MinLength(2) @MaxLength(80) recipientName: string;
  @Matches(/^01[3-9]\d{8}$/, { message: 'phone must be a valid 11-digit mobile number' }) phone: string;
  @IsString() @MinLength(8) @MaxLength(300) address: string;
  @IsString() @MinLength(2) @MaxLength(60) city: string;
  @IsOptional() @IsString() @MaxLength(300) orderNote?: string;
  @IsOptional() @Transform(({ value }) => typeof value === 'string' && value.trim() ? value.trim().toUpperCase() : undefined)
  @IsString() @MaxLength(40) couponCode?: string;
  @IsOptional() @IsIn(['COD', 'BKASH', 'NAGAD', 'CARD']) paymentMethod?: string;
}

@Injectable()
class OrdersService {
  constructor(
    private db: DataSource,
    private inventory: InventoryService,
    private payments: PaymentsService,
    private fulfillment: FulfillmentService,
    private notifications: NotificationsService,
    private engagement: EngagementService,
  ) {}

  checkout(customer: User, dto: CheckoutDto) {
    return this.db.transaction(async (m) => {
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
        lines.push({ vendorId: p.vendorId, variantId: v.id, productName: p.name, variantName: v.name, sku: v.sku, unitPrice: v.price, quantity: item.quantity });
      }

      const sum = (list: typeof lines) => list.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
      const itemsTotal = sum(lines);

      let discountAmount = 0;
      let appliedCoupon: string | null = null;
      if (dto.couponCode) {
        const { coupon, discount } = await this.engagement.evaluateCoupon(dto.couponCode, itemsTotal);
        const lockedCoupon = await m.findOne(Coupon, { where: { id: coupon.id }, lock: { mode: 'pessimistic_write' } });
        if (!lockedCoupon || !lockedCoupon.active || lockedCoupon.usedCount >= lockedCoupon.usageLimit) {
          throw new ConflictException('Coupon is no longer available');
        }
        await m.update(Coupon, lockedCoupon.id, { usedCount: lockedCoupon.usedCount + 1 });
        discountAmount = discount;
        appliedCoupon = lockedCoupon.code;
      }

      const fee = deliveryFee(dto.city);
      const order = await m.save(Order, {
        recipientName: dto.recipientName,
        phone: dto.phone,
        address: dto.address,
        city: dto.city,
        orderNote: dto.orderNote ?? '',
        customerId: customer.id,
        itemsTotal,
        discountAmount,
        couponCode: appliedCoupon,
        deliveryFee: fee,
        total: Math.max(0, itemsTotal - discountAmount + fee),
        paymentMethod: dto.paymentMethod ?? 'COD',
      });

      for (const vendorId of new Set(lines.map((l) => l.vendorId))) {
        const own = lines.filter((l) => l.vendorId === vendorId);
        const vo = await m.save(VendorOrder, { orderId: order.id, vendorId, subtotal: sum(own) });
        await m.insert(OrderItem, own.map(({ vendorId: _, ...line }) => ({ ...line, vendorOrderId: vo.id })));
        await m.insert(ShipmentEvent, { vendorOrderId: vo.id, status: F.CONFIRMED, actorId: customer.id });
        await this.notifications.notifyVendor(m, vendorId, `New order #${order.id.slice(0, 8)} received`);
      }

      await this.inventory.apply(m, lines, 1, 0);
      await m.delete(CartItem, { userId: customer.id });

      // Save address as default if user didn't have one yet
      if (!customer.defaultAddress) {
        await m.update(User, customer.id, { phone: dto.phone, defaultAddress: dto.address, defaultCity: dto.city });
      }
      return { id: order.id, total: order.total };
    });
  }

  async reorder(customer: User, orderId: string) {
    const order = await this.one(customer.id, orderId);
    let added = 0;
    for (const vo of order.vendorOrders) {
      for (const item of vo.items) {
        const v = await this.db.getRepository(Variant).findOne({
          where: { id: item.variantId }, relations: { product: { vendor: true } },
        });
        if (v && v.active && v.product.active && v.product.vendor.status === VendorStatus.APPROVED) {
          const avail = v.stock - v.reserved;
          if (avail > 0) {
            const qty = Math.min(item.quantity, avail);
            await this.db.getRepository(CartItem).upsert({ userId: customer.id, variantId: v.id, quantity: qty }, ['userId', 'variantId']);
            added++;
          }
        }
      }
    }
    return { added };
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
    return this.db.getRepository(Order).find({
      where: { customerId },
      relations: { vendorOrders: { vendor: true, items: true } },
      order: { createdAt: 'DESC' },
    });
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

  @Roles(Role.CUSTOMER) @Post(':id/reorder')
  reorder(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.service.reorder(u, id); }

  @Roles(Role.CUSTOMER) @Get() list(@CurrentUser() u: User) { return this.service.list(u.id); }

  @Roles(Role.CUSTOMER) @Get(':id')
  one(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.service.one(u.id, id); }

  @Roles(Role.CUSTOMER) @Post(':id/cancel')
  cancel(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.service.cancel(u, id); }
}

@Module({
  imports: [InventoryModule, PaymentsModule, FulfillmentModule, EngagementModule],
  controllers: [OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
