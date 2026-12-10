import { BadRequestException, Body, Controller, Get, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsInt, IsString, Max, MaxLength, Min, MinLength, NotEquals } from 'class-validator';
import { DataSource, EntityManager } from 'typeorm';
import { Product, Role, StockMovement, User, Variant } from '../database/entities';
import { CurrentUser, Roles } from '../common/auth';

class AdjustDto {
  @IsInt() @NotEquals(0) @Min(-1_000_000) @Max(1_000_000) change: number;
  @IsString() @MinLength(3) @MaxLength(200) reason: string;
}

/** All stock writes go through here, always under a row lock. */
@Injectable()
export class InventoryService {
  constructor(private db: DataSource) {}

  /** Lock variants in id order so concurrent transactions cannot deadlock. */
  async lock(m: EntityManager, ids: string[]) {
    const map = new Map<string, Variant>();
    for (const id of [...new Set(ids)].sort()) {
      const v = await m.findOne(Variant, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (v) map.set(id, v);
    }
    return map;
  }

  /** reservedDelta/stockDelta: reserve = (+q,0), release = (-q,0), ship out = (-q,-q), restock = (0,+q) */
  async apply(m: EntityManager, items: { variantId: string; quantity: number }[], reserved: -1 | 0 | 1, stock: -1 | 0 | 1) {
    const variants = await this.lock(m, items.map((i) => i.variantId));
    for (const item of items) {
      const v = variants.get(item.variantId)!;
      v.reserved += reserved * item.quantity;
      v.stock += stock * item.quantity;
      await m.update(Variant, v.id, { reserved: v.reserved, stock: v.stock });
    }
  }

  private async owned(m: EntityManager, vendorId: string, variantId: string) {
    const variant = await m.findOneBy(Variant, { id: variantId });
    const product = variant && (await m.findOneBy(Product, { id: variant.productId, vendorId }));
    if (!product) throw new NotFoundException('Variant not found');
  }

  adjust(actor: User, variantId: string, dto: AdjustDto) {
    return this.db.transaction(async (m) => {
      await this.owned(m, actor.vendorId!, variantId);
      const v = (await this.lock(m, [variantId])).get(variantId)!;
      const stock = v.stock + dto.change;
      if (stock < v.reserved) throw new BadRequestException(`Stock cannot go below reserved quantity (${v.reserved})`);
      await m.update(Variant, v.id, { stock });
      await m.insert(StockMovement, { variantId, change: dto.change, reason: dto.reason, actorId: actor.id });
      return { stock, reserved: v.reserved };
    });
  }

  async history(vendorId: string, variantId: string) {
    await this.owned(this.db.manager, vendorId, variantId);
    return this.db.getRepository(StockMovement).find({ where: { variantId }, order: { createdAt: 'DESC' } });
  }
}

@ApiTags('inventory')
@Controller('vendor/variants/:id/stock')
class InventoryController {
  constructor(private service: InventoryService) {}

  @Roles(Role.VENDOR) @Post()
  adjust(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AdjustDto) {
    return this.service.adjust(u, id, dto);
  }

  @Roles(Role.VENDOR) @Get()
  history(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.service.history(u.vendorId!, id); }
}

@Module({ controllers: [InventoryController], providers: [InventoryService], exports: [InventoryService] })
export class InventoryModule {}
