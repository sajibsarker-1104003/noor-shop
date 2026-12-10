import { Injectable, Module } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { FulfillmentStatus as F, Order, OrderStatus, PaymentStatus, VendorOrder } from '../database/entities';

export const deliveryFee = (city: string) => (city.trim().toLowerCase() === 'dhaka' ? 60 : 120);

/**
 * Cash on delivery only. An online gateway (SSLCommerz, bKash) would plug in here
 * with a verified, idempotent callback.
 */
@Injectable()
export class PaymentsService {
  /** Recompute order status and totals. Caller must already hold the order row lock. */
  async sync(m: EntityManager, orderId: string) {
    const order = await m.findOneByOrFail(Order, { id: orderId });
    const parts = await m.findBy(VendorOrder, { orderId });
    const live = parts.filter((p) => p.status !== F.CANCELLED);

    let status = OrderStatus.PENDING;
    if (!live.length) status = OrderStatus.CANCELLED;
    else if (live.every((p) => p.status === F.DELIVERED)) status = OrderStatus.COMPLETED;
    else if (live.some((p) => p.status !== F.CONFIRMED)) status = OrderStatus.PROCESSING;

    const itemsTotal = live.reduce((s, p) => s + p.subtotal, 0);
    const fee = live.length ? order.deliveryFee : 0;
    const paymentStatus =
      status === OrderStatus.CANCELLED ? PaymentStatus.CANCELLED
      : status === OrderStatus.COMPLETED ? PaymentStatus.PAID
      : PaymentStatus.PENDING;

    await m.update(Order, orderId, { status, itemsTotal, total: itemsTotal + fee, paymentStatus });
  }
}

@Module({ providers: [PaymentsService], exports: [PaymentsService] })
export class PaymentsModule {}
