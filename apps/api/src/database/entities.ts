import {
  Check, Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, OneToMany,
  PrimaryGeneratedColumn, Unique, UpdateDateColumn,
} from 'typeorm';

export enum Role { CUSTOMER = 'CUSTOMER', VENDOR = 'VENDOR', ADMIN = 'ADMIN' }
export enum VendorStatus { PENDING = 'PENDING', APPROVED = 'APPROVED', SUSPENDED = 'SUSPENDED' }
export enum OrderStatus { PENDING = 'PENDING', PROCESSING = 'PROCESSING', COMPLETED = 'COMPLETED', CANCELLED = 'CANCELLED' }
export enum FulfillmentStatus { CONFIRMED = 'CONFIRMED', PACKED = 'PACKED', SHIPPED = 'SHIPPED', DELIVERED = 'DELIVERED', CANCELLED = 'CANCELLED' }
export enum PaymentStatus { PENDING = 'PENDING', PAID = 'PAID', CANCELLED = 'CANCELLED' }
export enum RefundStatus { REQUESTED = 'REQUESTED', APPROVED = 'APPROVED', REJECTED = 'REJECTED' }
export enum DiscountType { PERCENTAGE = 'PERCENTAGE', FIXED = 'FIXED' }

@Entity('vendors')
export class Vendor {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ unique: true }) shopName: string;
  @Column({ type: 'text', default: '' }) description: string;
  @Column({ default: '' }) logoUrl: string;
  @Column({ default: '' }) bannerUrl: string;
  @Column({ default: '' }) phone: string;
  @Column({ default: '' }) city: string;
  @Column({ type: 'enum', enum: VendorStatus, default: VendorStatus.PENDING }) status: VendorStatus;
  @CreateDateColumn() createdAt: Date;
}

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() name: string;
  @Column({ unique: true }) email: string;
  @Column({ select: false }) passwordHash: string;
  @Column({ default: '' }) phone: string;
  @Column({ default: '' }) defaultAddress: string;
  @Column({ default: '' }) defaultCity: string;
  @Column({ type: 'enum', enum: Role, default: Role.CUSTOMER }) role: Role;
  @Column({ type: 'uuid', nullable: true }) vendorId: string | null;
  @ManyToOne(() => Vendor, { nullable: true }) @JoinColumn({ name: 'vendorId' }) vendor: Vendor | null;
  @CreateDateColumn() createdAt: Date;
}

@Entity('categories')
export class Category {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ unique: true }) name: string;
  @Column({ default: '🛍️' }) icon: string;
}

@Entity('products')
export class Product {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @Column('uuid') vendorId: string;
  @ManyToOne(() => Vendor) @JoinColumn({ name: 'vendorId' }) vendor: Vendor;
  @Column({ type: 'uuid', nullable: true }) categoryId: string | null;
  @ManyToOne(() => Category, { nullable: true, onDelete: 'SET NULL' }) @JoinColumn({ name: 'categoryId' }) category: Category | null;
  @Column() name: string;
  @Column({ type: 'text', default: '' }) description: string;
  @Column({ default: '' }) imageUrl: string;
  @Column({ type: 'simple-array', default: '' }) tags: string[];
  @Column({ default: true }) active: boolean;
  @Column({ default: false }) featured: boolean;
  @Column({ type: 'numeric', precision: 3, scale: 2, default: 0 }) ratingAvg: number;
  @Column('int', { default: 0 }) reviewCount: number;
  @OneToMany(() => Variant, (v) => v.product, { cascade: ['insert'] }) variants: Variant[];
  @OneToMany(() => Review, (r) => r.product) reviews: Review[];
  @CreateDateColumn() createdAt: Date;
}

/** One sellable SKU. `stock` is on hand, `reserved` is held by open orders. */
@Entity('variants')
@Check('"price" > 0')
@Check('"stock" >= 0 AND "reserved" >= 0 AND "reserved" <= "stock"')
export class Variant {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') productId: string;
  @ManyToOne(() => Product, (p) => p.variants) @JoinColumn({ name: 'productId' }) product: Product;
  @Column({ unique: true }) sku: string;
  @Column() name: string;
  /** Whole taka. */
  @Column('int') price: number;
  @Column('int', { nullable: true }) compareAtPrice: number | null;
  @Column('int', { default: 0 }) stock: number;
  @Column('int', { default: 0 }) reserved: number;
  @Column({ default: true }) active: boolean;
}

@Entity('stock_movements')
export class StockMovement {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @Column('uuid') variantId: string;
  @Column('int') change: number;
  @Column() reason: string;
  @Column('uuid') actorId: string;
  @CreateDateColumn() createdAt: Date;
}

@Entity('cart_items')
@Unique(['userId', 'variantId'])
@Check('"quantity" > 0')
export class CartItem {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') userId: string;
  @Column('uuid') variantId: string;
  @ManyToOne(() => Variant, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'variantId' }) variant: Variant;
  @Column('int') quantity: number;
}

@Entity('wishlist_items')
@Unique(['userId', 'productId'])
export class WishlistItem {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @Column('uuid') userId: string;
  @Column('uuid') productId: string;
  @ManyToOne(() => Product, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'productId' }) product: Product;
  @CreateDateColumn() createdAt: Date;
}

@Entity('reviews')
@Unique(['userId', 'productId'])
@Check('"rating" >= 1 AND "rating" <= 5')
export class Review {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @Column('uuid') productId: string;
  @ManyToOne(() => Product, (p) => p.reviews, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'productId' }) product: Product;
  @Column('uuid') userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'userId' }) user: User;
  @Column('int') rating: number;
  @Column({ type: 'text', default: '' }) comment: string;
  @CreateDateColumn() createdAt: Date;
}

@Entity('coupons')
@Check('"value" > 0')
export class Coupon {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ unique: true }) code: string;
  @Column({ type: 'enum', enum: DiscountType, default: DiscountType.PERCENTAGE }) discountType: DiscountType;
  @Column('int') value: number;
  @Column('int', { default: 0 }) minOrderAmount: number;
  @Column('int', { nullable: true }) maxDiscount: number | null;
  @Column('int', { default: 1000 }) usageLimit: number;
  @Column('int', { default: 0 }) usedCount: number;
  @Column({ default: true }) active: boolean;
  @Column({ type: 'timestamptz', nullable: true }) expiresAt: Date | null;
  @CreateDateColumn() createdAt: Date;
}

@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @Column('uuid') customerId: string;
  @Column({ type: 'enum', enum: OrderStatus, default: OrderStatus.PENDING }) status: OrderStatus;
  @Column() recipientName: string;
  @Column() phone: string;
  @Column() address: string;
  @Column() city: string;
  @Column({ type: 'text', default: '' }) orderNote: string;
  @Column('int') itemsTotal: number;
  @Column('int', { default: 0 }) discountAmount: number;
  @Column({ type: 'varchar', nullable: true }) couponCode: string | null;
  @Column('int') deliveryFee: number;
  @Column('int') total: number;
  @Column({ type: 'enum', enum: PaymentStatus, default: PaymentStatus.PENDING }) paymentStatus: PaymentStatus;
  @Column({ default: 'COD' }) paymentMethod: string;
  @OneToMany(() => VendorOrder, (v) => v.order) vendorOrders: VendorOrder[];
  @CreateDateColumn() createdAt: Date;
}

@Entity('vendor_orders')
@Unique(['orderId', 'vendorId'])
export class VendorOrder {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') orderId: string;
  @ManyToOne(() => Order, (o) => o.vendorOrders) @JoinColumn({ name: 'orderId' }) order: Order;
  @Index() @Column('uuid') vendorId: string;
  @ManyToOne(() => Vendor) @JoinColumn({ name: 'vendorId' }) vendor: Vendor;
  @Column({ type: 'enum', enum: FulfillmentStatus, default: FulfillmentStatus.CONFIRMED }) status: FulfillmentStatus;
  @Column('int') subtotal: number;
  @Column({ type: 'timestamptz', nullable: true }) deliveredAt: Date | null;
  @OneToMany(() => OrderItem, (i) => i.vendorOrder) items: OrderItem[];
  @OneToMany(() => ShipmentEvent, (e) => e.vendorOrder) events: ShipmentEvent[];
  @CreateDateColumn() createdAt: Date;
}

/** Snapshot of what was bought; later product edits do not change it. */
@Entity('order_items')
export class OrderItem {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') vendorOrderId: string;
  @ManyToOne(() => VendorOrder, (v) => v.items) @JoinColumn({ name: 'vendorOrderId' }) vendorOrder: VendorOrder;
  @Column('uuid') variantId: string;
  @Column() productName: string;
  @Column() variantName: string;
  @Column() sku: string;
  @Column('int') unitPrice: number;
  @Column('int') quantity: number;
}

@Entity('shipment_events')
export class ShipmentEvent {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') vendorOrderId: string;
  @ManyToOne(() => VendorOrder, (v) => v.events) @JoinColumn({ name: 'vendorOrderId' }) vendorOrder: VendorOrder;
  @Column({ type: 'enum', enum: FulfillmentStatus }) status: FulfillmentStatus;
  @Column('uuid') actorId: string;
  @CreateDateColumn() createdAt: Date;
}

@Entity('refunds')
@Unique(['vendorOrderId'])
export class Refund {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') vendorOrderId: string;
  @ManyToOne(() => VendorOrder) @JoinColumn({ name: 'vendorOrderId' }) vendorOrder: VendorOrder;
  @Column('uuid') customerId: string;
  @Column('int') amount: number;
  @Column() reason: string;
  @Column({ type: 'enum', enum: RefundStatus, default: RefundStatus.REQUESTED }) status: RefundStatus;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity('notifications')
export class Notification {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @Column('uuid') userId: string;
  @Column() message: string;
  @Column({ default: false }) read: boolean;
  @CreateDateColumn() createdAt: Date;
}

@Entity('audit_logs')
export class AuditLog {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') actorId: string;
  @Column() action: string;
  @Column() target: string;
  @CreateDateColumn() createdAt: Date;
}

export const ENTITIES = [
  Vendor, User, Category, Product, Variant, StockMovement, CartItem, WishlistItem,
  Review, Coupon, Order, VendorOrder, OrderItem, ShipmentEvent, Refund, Notification, AuditLog,
];
