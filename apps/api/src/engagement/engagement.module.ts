import {
  BadRequestException, Body, ConflictException, Controller, Delete, Get, Injectable,
  Module, NotFoundException, Param, ParseUUIDPipe, Patch, Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';
import { DataSource } from 'typeorm';
import {
  Coupon, DiscountType, FulfillmentStatus, OrderItem, Product, Review, Role, User, VendorStatus, WishlistItem,
} from '../database/entities';
import { CurrentUser, Public, Roles } from '../common/auth';

class ReviewDto {
  @IsUUID() productId: string;
  @IsInt() @Min(1) @Max(5) rating: number;
  @IsOptional() @IsString() @MaxLength(1500) comment?: string;
}

class ValidateCouponDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  @IsString() @MinLength(2) @MaxLength(40) code: string;
  @IsInt() @Min(1) subtotal: number;
}

class CreateCouponDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  @IsString() @MinLength(2) @MaxLength(40) code: string;
  @IsEnum(DiscountType) discountType: DiscountType;
  @IsInt() @Min(1) @Max(100_000) value: number;
  @IsOptional() @IsInt() @Min(0) minOrderAmount?: number;
  @IsOptional() @IsInt() @Min(1) maxDiscount?: number;
  @IsOptional() @IsInt() @Min(1) usageLimit?: number;
}

@Injectable()
export class EngagementService {
  constructor(private db: DataSource) {}

  async listWishlist(userId: string) {
    return this.db.getRepository(WishlistItem).find({
      where: { userId },
      relations: { product: { vendor: true, variants: true, category: true } },
      order: { createdAt: 'DESC' },
    });
  }

  async toggleWishlist(userId: string, productId: string) {
    const existing = await this.db.getRepository(WishlistItem).findOneBy({ userId, productId });
    if (existing) {
      await this.db.getRepository(WishlistItem).delete(existing.id);
      return { saved: false };
    }
    const product = await this.db.getRepository(Product).findOne({
      where: { id: productId, active: true, vendor: { status: VendorStatus.APPROVED } },
    });
    if (!product) throw new NotFoundException('Product not found');
    await this.db.getRepository(WishlistItem).save({ userId, productId });
    return { saved: true };
  }

  async addReview(user: User, dto: ReviewDto) {
    const product = await this.db.getRepository(Product).findOneBy({ id: dto.productId, active: true });
    if (!product) throw new NotFoundException('Product not found');

    // Check if customer has purchased & received this product (verified buyer)
    const purchased = await this.db.getRepository(OrderItem)
      .createQueryBuilder('oi')
      .innerJoin('oi.vendorOrder', 'vo')
      .innerJoin('vo.order', 'o')
      .innerJoin('variants', 'v', 'v.id = oi."variantId"')
      .where('o."customerId" = :uid', { uid: user.id })
      .andWhere('v."productId" = :pid', { pid: dto.productId })
      .andWhere('vo.status = :del', { del: FulfillmentStatus.DELIVERED })
      .getCount();

    if (!purchased) {
      throw new BadRequestException('Only verified buyers with a delivered order can review this product');
    }

    return this.db.transaction(async (m) => {
      await m.getRepository(Review).upsert(
        { userId: user.id, productId: dto.productId, rating: dto.rating, comment: dto.comment?.trim() ?? '' },
        ['userId', 'productId'],
      );
      const agg = await m.getRepository(Review)
        .createQueryBuilder('r')
        .select('COUNT(*)', 'cnt')
        .addSelect('COALESCE(AVG(r.rating), 0)', 'avg')
        .where('r."productId" = :pid', { pid: dto.productId })
        .getRawOne();

      const reviewCount = Number(agg.cnt);
      const ratingAvg = Number(Number(agg.avg).toFixed(2));
      await m.update(Product, dto.productId, { reviewCount, ratingAvg });
      return { ok: true, ratingAvg, reviewCount };
    });
  }

  async evaluateCoupon(code: string, subtotal: number) {
    const clean = code.trim().toUpperCase();
    const coupon = await this.db.getRepository(Coupon).findOneBy({ code: clean, active: true });
    if (!coupon) throw new NotFoundException('Invalid or inactive promo code');
    if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('This promo code has expired');
    }
    if (coupon.usedCount >= coupon.usageLimit) {
      throw new BadRequestException('Promo code usage limit reached');
    }
    if (subtotal < coupon.minOrderAmount) {
      throw new BadRequestException(`Minimum order of ৳${coupon.minOrderAmount} required for this code`);
    }

    let discount = coupon.discountType === DiscountType.PERCENTAGE
      ? Math.floor((subtotal * coupon.value) / 100)
      : coupon.value;
    if (coupon.maxDiscount && discount > coupon.maxDiscount) {
      discount = coupon.maxDiscount;
    }
    discount = Math.min(discount, subtotal);
    return { coupon, discount };
  }

  listCoupons() {
    return this.db.getRepository(Coupon).find({ order: { createdAt: 'DESC' } });
  }

  async createCoupon(dto: CreateCouponDto) {
    try {
      return await this.db.getRepository(Coupon).save({
        ...dto,
        minOrderAmount: dto.minOrderAmount ?? 0,
        usageLimit: dto.usageLimit ?? 1000,
      });
    } catch (e: any) {
      if (e?.code === '23505') throw new ConflictException('Coupon code already exists');
      throw e;
    }
  }

  async toggleCoupon(id: string) {
    const c = await this.db.getRepository(Coupon).findOneBy({ id });
    if (!c) throw new NotFoundException('Coupon not found');
    await this.db.getRepository(Coupon).update(id, { active: !c.active });
    return { ok: true, active: !c.active };
  }
}

@ApiTags('engagement')
@Controller()
class EngagementController {
  constructor(private service: EngagementService) {}

  @Roles(Role.CUSTOMER) @Get('wishlist')
  wishlist(@CurrentUser() u: User) { return this.service.listWishlist(u.id); }

  @Roles(Role.CUSTOMER) @Post('wishlist/:productId')
  toggleWishlist(@CurrentUser() u: User, @Param('productId', ParseUUIDPipe) productId: string) {
    return this.service.toggleWishlist(u.id, productId);
  }

  @Roles(Role.CUSTOMER) @Post('reviews')
  review(@CurrentUser() u: User, @Body() dto: ReviewDto) {
    return this.service.addReview(u, dto);
  }

  @Public() @Post('coupons/validate')
  async validateCoupon(@Body() dto: ValidateCouponDto) {
    const { coupon, discount } = await this.service.evaluateCoupon(dto.code, dto.subtotal);
    return { code: coupon.code, discountType: coupon.discountType, value: coupon.value, discount };
  }

  @Roles(Role.ADMIN) @Get('admin/coupons')
  coupons() { return this.service.listCoupons(); }

  @Roles(Role.ADMIN) @Post('admin/coupons')
  createCoupon(@Body() dto: CreateCouponDto) { return this.service.createCoupon(dto); }

  @Roles(Role.ADMIN) @Patch('admin/coupons/:id/toggle')
  toggleCoupon(@Param('id', ParseUUIDPipe) id: string) { return this.service.toggleCoupon(id); }
}

@Module({ controllers: [EngagementController], providers: [EngagementService], exports: [EngagementService] })
export class EngagementModule {}
