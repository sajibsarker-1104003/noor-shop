import {
  Body, ConflictException, Controller, Delete, Get, Injectable, Module, NotFoundException,
  Param, ParseUUIDPipe, Patch, Post, Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsInt, IsOptional, IsString, IsUrl, IsUUID,
  Max, MaxLength, Min, MinLength, ValidateIf, ValidateNested,
} from 'class-validator';
import { DataSource } from 'typeorm';
import { Category, Product, Role, User, Variant, VendorStatus } from '../database/entities';
import { CurrentUser, Public, Roles } from '../common/auth';

class VariantDto {
  @IsString() @MinLength(1) @MaxLength(60) sku: string;
  @IsString() @MinLength(1) @MaxLength(80) name: string;
  @IsInt() @Min(1) @Max(10_000_000) price: number;
  @IsInt() @Min(0) @Max(1_000_000) stock: number;
}

class ProductDto {
  @IsString() @MinLength(2) @MaxLength(150) name: string;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @ValidateIf((o) => !!o.imageUrl) @IsUrl({ protocols: ['http', 'https'], require_protocol: true }) imageUrl?: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => VariantDto) variants: VariantDto[];
}

class UpdateProductDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(150) name?: string;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @ValidateIf((o) => !!o.imageUrl) @IsUrl({ protocols: ['http', 'https'], require_protocol: true }) imageUrl?: string;
  @IsOptional() @IsUUID() categoryId?: string;
}

class PriceDto {
  @IsInt() @Min(1) @Max(10_000_000) price: number;
}

class ListDto {
  @IsOptional() @IsString() @MaxLength(100) search?: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsIn(['new', 'name']) sort?: 'new' | 'name';
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
}

@Injectable()
class CatalogService {
  constructor(private db: DataSource) {}

  private publicQuery() {
    return this.db.getRepository(Product).createQueryBuilder('p')
      .innerJoinAndSelect('p.vendor', 'vendor', 'vendor.status = :approved', { approved: VendorStatus.APPROVED })
      .leftJoinAndSelect('p.category', 'category')
      .leftJoinAndSelect('p.variants', 'v', 'v.active = true')
      .where('p.active = true');
  }

  async list(q: ListDto) {
    const limit = 12;
    const page = q.page ?? 1;
    const query = this.publicQuery();
    if (q.search) {
      const term = `%${q.search.replace(/[\\%_]/g, '\\$&')}%`;
      query.andWhere('(p.name ILIKE :term OR p.description ILIKE :term)', { term });
    }
    if (q.categoryId) query.andWhere('p.categoryId = :c', { c: q.categoryId });
    if (q.sort === 'name') query.orderBy('p.name', 'ASC');
    else query.orderBy('p.createdAt', 'DESC');
    const [data, total] = await query.skip((page - 1) * limit).take(limit).getManyAndCount();
    return { data, page, totalPages: Math.ceil(total / limit), total };
  }

  async one(id: string) {
    const product = await this.publicQuery().andWhere('p.id = :id', { id }).getOne();
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  categories() {
    return this.db.getRepository(Category).find({ order: { name: 'ASC' } });
  }

  mine(vendorId: string) {
    return this.db.getRepository(Product).find({
      where: { vendorId }, relations: { variants: true, category: true },
      order: { createdAt: 'DESC' },
    });
  }

  async create(vendorId: string, dto: ProductDto) {
    try {
      return await this.db.getRepository(Product).save({
        ...dto, vendorId,
        variants: dto.variants.map((v) => ({ ...v, sku: v.sku.trim().toUpperCase() })),
      });
    } catch (e: any) {
      if (e?.code === '23505') throw new ConflictException('SKU already exists');
      if (e?.code === '23503') throw new NotFoundException('Category not found');
      throw e;
    }
  }

  private async owned(vendorId: string, id: string) {
    const product = await this.db.getRepository(Product).findOneBy({ id, vendorId });
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  async update(vendorId: string, id: string, dto: UpdateProductDto) {
    await this.owned(vendorId, id);
    if (Object.keys(dto).length) await this.db.getRepository(Product).update(id, { ...dto });
    return this.owned(vendorId, id);
  }

  async setActive(vendorId: string, id: string, active: boolean) {
    await this.owned(vendorId, id);
    await this.db.getRepository(Product).update(id, { active });
    return { ok: true };
  }

  async setPrice(vendorId: string, variantId: string, price: number) {
    const variant = await this.db.getRepository(Variant).findOne({
      where: { id: variantId, product: { vendorId } },
    });
    if (!variant) throw new NotFoundException('Variant not found');
    // Update only the price so a concurrent checkout's stock change is not overwritten.
    await this.db.getRepository(Variant).update(variantId, { price });
    return { ok: true };
  }
}

@ApiTags('catalog')
@Controller()
class CatalogController {
  constructor(private service: CatalogService) {}

  @Public() @Get('products') list(@Query() q: ListDto) { return this.service.list(q); }
  @Public() @Get('products/:id') one(@Param('id', ParseUUIDPipe) id: string) { return this.service.one(id); }
  @Public() @Get('categories') categories() { return this.service.categories(); }

  @Roles(Role.VENDOR) @Get('vendor/products')
  mine(@CurrentUser() u: User) { return this.service.mine(u.vendorId!); }

  @Roles(Role.VENDOR) @Post('vendor/products')
  create(@CurrentUser() u: User, @Body() dto: ProductDto) { return this.service.create(u.vendorId!, dto); }

  @Roles(Role.VENDOR) @Patch('vendor/products/:id')
  update(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateProductDto) {
    return this.service.update(u.vendorId!, id, dto);
  }

  @Roles(Role.VENDOR) @Delete('vendor/products/:id')
  hide(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.service.setActive(u.vendorId!, id, false); }

  @Roles(Role.VENDOR) @Post('vendor/products/:id/restore')
  restore(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.service.setActive(u.vendorId!, id, true); }

  @Roles(Role.VENDOR) @Patch('vendor/variants/:id/price')
  price(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: PriceDto) {
    return this.service.setPrice(u.vendorId!, id, dto.price);
  }
}

@Module({ controllers: [CatalogController], providers: [CatalogService] })
export class CatalogModule {}
