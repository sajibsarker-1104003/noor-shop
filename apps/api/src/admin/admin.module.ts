import { Body, ConflictException, Controller, Delete, Get, Module, NotFoundException, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { DataSource } from 'typeorm';
import { Category, Order, PaymentStatus, Product, Refund, RefundStatus, Role, User, Vendor, VendorStatus } from '../database/entities';
import { CurrentUser, Roles } from '../common/auth';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.module';

class VendorStatusDto {
  @IsIn([VendorStatus.APPROVED, VendorStatus.SUSPENDED]) status: VendorStatus;
}
class CategoryDto {
  @IsString() @MinLength(2) @MaxLength(60) name: string;
  @IsOptional() @IsString() @MaxLength(10) icon?: string;
}

@ApiTags('admin')
@Controller('admin')
class AdminController {
  constructor(private db: DataSource, private audit: AuditService, private notifications: NotificationsService) {}

  @Roles(Role.ADMIN) @Get('stats')
  async stats() {
    const paid = await this.db.getRepository(Order).sum('total', { paymentStatus: PaymentStatus.PAID });
    const pendingSales = await this.db.getRepository(Order).sum('total', { paymentStatus: PaymentStatus.PENDING });
    return {
      users: await this.db.getRepository(User).count(),
      vendors: await this.db.getRepository(Vendor).count(),
      pendingVendors: await this.db.getRepository(Vendor).countBy({ status: VendorStatus.PENDING }),
      products: await this.db.getRepository(Product).count(),
      orders: await this.db.getRepository(Order).count(),
      pendingRefunds: await this.db.getRepository(Refund).countBy({ status: RefundStatus.REQUESTED }),
      paidSales: paid ?? 0,
      pendingSales: pendingSales ?? 0,
    };
  }

  @Roles(Role.ADMIN) @Get('vendors')
  vendors() { return this.db.getRepository(Vendor).find({ order: { createdAt: 'DESC' } }); }

  @Roles(Role.ADMIN) @Patch('vendors/:id')
  setVendor(@CurrentUser() admin: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: VendorStatusDto) {
    return this.db.transaction(async (m) => {
      const result = await m.update(Vendor, id, { status: dto.status });
      if (!result.affected) throw new NotFoundException('Vendor not found');
      await this.audit.log(m, admin.id, `VENDOR_${dto.status}`, id);
      await this.notifications.notifyVendor(m, id, `Your shop is now ${dto.status}`);
      return { ok: true };
    });
  }

  @Roles(Role.ADMIN) @Get('orders')
  orders() { return this.db.getRepository(Order).find({ order: { createdAt: 'DESC' }, take: 100 }); }

  @Roles(Role.ADMIN) @Post('categories')
  async category(@CurrentUser() admin: User, @Body() dto: CategoryDto) {
    try {
      const saved = await this.db.getRepository(Category).save({ name: dto.name.trim(), icon: dto.icon?.trim() || '🛍️' });
      await this.audit.log(this.db.manager, admin.id, 'CATEGORY_CREATED', saved.id);
      return saved;
    } catch (e: any) {
      if (e?.code === '23505') throw new ConflictException('Category already exists');
      throw e;
    }
  }

  @Roles(Role.ADMIN) @Delete('categories/:id')
  async deleteCategory(@CurrentUser() admin: User, @Param('id', ParseUUIDPipe) id: string) {
    await this.db.getRepository(Category).delete(id);
    await this.audit.log(this.db.manager, admin.id, 'CATEGORY_DELETED', id);
    return { ok: true };
  }

  @Roles(Role.ADMIN) @Get('audit') logs() { return this.audit.latest(); }
}

@Module({ controllers: [AdminController] })
export class AdminModule {}
