import {
  Body, ConflictException, Controller, Delete, Get, Injectable, Module, NotFoundException,
  Param, ParseUUIDPipe, Patch, Post, Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUrl, IsUUID,
  Max, MaxLength, Min, MinLength, ValidateIf, ValidateNested,
} from 'class-validator';
import { DataSource } from 'typeorm';
import { Category, Product, Role, User, Variant, Vendor, VendorStatus } from '../database/entities';
import { CurrentUser, Public, Roles } from '../common/auth';

class VariantDto {
  @IsString() @MinLength(1) @MaxLength(60) sku: string;
  @IsString() @MinLength(1) @MaxLength(80) name: string;
  @IsInt() @Min(1) @Max(10_000_000) price: number;
  @IsOptional() @IsInt() @Min(1) @Max(10_000_000) compareAtPrice?: number;
  @IsInt() @Min(0) @Max(1_000_000) stock: number;
}

class ProductDto {
  @IsString() @MinLength(2) @MaxLength(150) name: string;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @ValidateIf((o) => !!o.imageUrl) @IsUrl({ protocols: ['http', 'https'], require_protocol: true }) imageUrl?: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) tags?: string[];
  @IsOptional() @IsBoolean() featured?: boolean;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => VariantDto) variants: VariantDto[];
}

class UpdateProductDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(150) name?: string;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @ValidateIf((o) => !!o.imageUrl) @IsUrl({ protocols: ['http', 'https'], require_protocol: true }) imageUrl?: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) tags?: string[];
  @IsOptional() @IsBoolean() featured?: boolean;
}

class PriceDto {
  @IsInt() @Min(1) @Max(10_000_000) price: number;
  @IsOptional() @IsInt() @Min(1) @Max(10_000_000) compareAtPrice?: number | null;
}

class UpdateVendorDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(80) shopName?: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @ValidateIf((o) => !!o.logoUrl) @IsUrl({ protocols: ['http', 'https'], require_protocol: true }) logoUrl?: string;
  @ValidateIf((o) => !!o.bannerUrl) @IsUrl({ protocols: ['http', 'https'], require_protocol: true }) bannerUrl?: string;
  @IsOptional() @IsString() @MaxLength(20) phone?: string;
  @IsOptional() @IsString() @MaxLength(60) city?: string;
}

class ListDto {
  @IsOptional() @IsString() @MaxLength(100) search?: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsUUID() vendorId?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) minPrice?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) maxPrice?: number;
  @IsOptional() @IsString() featured?: string;
  @IsOptional() @IsIn(['new', 'name', 'price_asc', 'price_desc', 'rating']) sort?: 'new' | 'name' | 'price_asc' | 'price_desc' | 'rating';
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
      const term = `%${q.search.replace(/[\%_]/g, '\$&')}%`;
      query.andWhere('(p.name ILIKE :term OR p.description ILIKE :term OR p.tags ILIKE :term)', { term });
    }
    if (q.categoryId) query.andWhere('p.categoryId = :c', { c: q.categoryId });
    if (q.vendorId) query.andWhere('p.vendorId = :vid', { vid: q.vendorId });
    if (q.featured === 'true') query.andWhere('p.featured = true');
    if (q.minPrice !== undefined) {
      query.andWhere('EXISTS (SELECT 1 FROM variants vx WHERE vx."productId" = p.id AND vx.active = true AND vx.price >= :minP)', { minP: q.minPrice });
    }
    if (q.maxPrice !== undefined) {
      query.andWhere('EXISTS (SELECT 1 FROM variants vx WHERE vx."productId" = p.id AND vx.active = true AND vx.price <= :maxP)', { maxP: q.maxPrice });
    }

    if (q.sort === 'name') query.orderBy('p.name', 'ASC');
    else if (q.sort === 'rating') query.orderBy('p.ratingAvg', 'DESC').addOrderBy('p.reviewCount', 'DESC');
    else if (q.sort === 'price_asc') {
      query.addSelect('(SELECT MIN(vx.price) FROM variants vx WHERE vx."productId" = p.id AND vx.active = true)', 'min_price');
      query.orderBy('min_price', 'ASC');
    } else if (q.sort === 'price_desc') {
      query.addSelect('(SELECT MIN(vx.price) FROM variants vx WHERE vx."productId" = p.id AND vx.active = true)', 'min_price');
      query.orderBy('min_price', 'DESC');
    } else {
      query.orderBy('p.featured', 'DESC').addOrderBy('p.createdAt', 'DESC');
    }

    const [data, total] = await query.skip((page - 1) * limit).take(limit).getManyAndCount();
    return { data, page, totalPages: Math.ceil(total / limit), total };
  }

  async one(id: string) {
    const product = await this.publicQuery()
      .leftJoinAndSelect('p.reviews', 'reviews')
      .leftJoinAndSelect('reviews.user', 'reviewUser')
      .andWhere('p.id = :id', { id })
      .getOne();
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  categories() {
    return this.db.getRepository(Category).find({ order: { name: 'ASC' } });
  }

  async publicVendors() {
    return this.db.getRepository(Vendor).find({
      where: { status: VendorStatus.APPROVED },
      order: { createdAt: 'ASC' },
    });
  }

  async publicVendor(id: string) {
    const vendor = await this.db.getRepository(Vendor).findOne({
      where: { id, status: VendorStatus.APPROVED },
    });
    if (!vendor) throw new NotFoundException('Shop not found');
    const products = await this.publicQuery().andWhere('p.vendorId = :id', { id }).orderBy('p.createdAt', 'DESC').getMany();
    return { vendor, products };
  }

  mine(vendorId: string) {
    return this.db.getRepository(Product).find({
      where: { vendorId }, relations: { variants: true, category: true },
      order: { createdAt: 'DESC' },
    });
  }

  async updateVendorProfile(vendorId: string, dto: UpdateVendorDto) {
    try {
      if (Object.keys(dto).length) {
        await this.db.getRepository(Vendor).update(vendorId, { ...dto });
      }
      return this.db.getRepository(Vendor).findOneByOrFail({ id: vendorId });
    } catch (e: any) {
      if (e?.code === '23505') throw new ConflictException('Shop name already taken');
      throw e;
    }
  }

  async create(vendorId: string, dto: ProductDto) {
    try {
      return await this.db.getRepository(Product).save({
        ...dto, vendorId,
        tags: dto.tags ?? [],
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

  async setPrice(vendorId: string, variantId: string, dto: PriceDto) {
    const variant = await this.db.getRepository(Variant).findOne({
      where: { id: variantId, product: { vendorId } },
    });
    if (!variant) throw new NotFoundException('Variant not found');
    await this.db.getRepository(Variant).update(variantId, {
      price: dto.price,
      ...(dto.compareAtPrice !== undefined ? { compareAtPrice: dto.compareAtPrice } : {}),
    });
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
  @Public() @Get('shops') shops() { return this.service.publicVendors(); }
  @Public() @Get('shops/:id') shop(@Param('id', ParseUUIDPipe) id: string) { return this.service.publicVendor(id); }

  @Roles(Role.VENDOR) @Patch('vendor/profile')
  updateProfile(@CurrentUser() u: User, @Body() dto: UpdateVendorDto) { return this.service.updateVendorProfile(u.vendorId!, dto); }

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
    return this.service.setPrice(u.vendorId!, id, dto);
  }
}

@Module({ controllers: [CatalogController], providers: [CatalogService] })
export class CatalogModule {}
