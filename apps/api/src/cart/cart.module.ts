import { BadRequestException, Body, Controller, Delete, Get, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsInt, IsUUID, Max, Min } from 'class-validator';
import { DataSource } from 'typeorm';
import { CartItem, Role, User, Variant, VendorStatus } from '../database/entities';
import { CurrentUser, Roles } from '../common/auth';

class CartDto {
  @IsUUID() variantId: string;
  /** Final quantity for this variant (not an increment). */
  @IsInt() @Min(1) @Max(100) quantity: number;
}

@Injectable()
class CartService {
  constructor(private db: DataSource) {}

  async get(userId: string) {
    const items = await this.db.getRepository(CartItem).find({
      where: { userId }, relations: { variant: { product: true } }, order: { id: 'ASC' },
    });
    return { items, total: items.reduce((s, i) => s + i.variant.price * i.quantity, 0) };
  }

  async set(userId: string, dto: CartDto) {
    const v = await this.db.getRepository(Variant).findOne({
      where: { id: dto.variantId }, relations: { product: { vendor: true } },
    });
    if (!v || !v.active || !v.product.active || v.product.vendor.status !== VendorStatus.APPROVED) {
      throw new NotFoundException('Product is not available');
    }
    if (dto.quantity > v.stock - v.reserved) throw new BadRequestException('Not enough stock');
    await this.db.getRepository(CartItem).upsert({ userId, ...dto }, ['userId', 'variantId']);
    return this.get(userId);
  }

  async remove(userId: string, variantId: string) {
    await this.db.getRepository(CartItem).delete({ userId, variantId });
    return this.get(userId);
  }
}

@ApiTags('cart')
@Controller('cart')
class CartController {
  constructor(private service: CartService) {}
  @Roles(Role.CUSTOMER) @Get() get(@CurrentUser() u: User) { return this.service.get(u.id); }
  @Roles(Role.CUSTOMER) @Put() set(@CurrentUser() u: User, @Body() dto: CartDto) { return this.service.set(u.id, dto); }
  @Roles(Role.CUSTOMER) @Delete(':variantId')
  remove(@CurrentUser() u: User, @Param('variantId', ParseUUIDPipe) id: string) { return this.service.remove(u.id, id); }
}

@Module({ controllers: [CartController], providers: [CartService] })
export class CartModule {}
