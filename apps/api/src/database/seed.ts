import * as bcrypt from 'bcryptjs';
import dataSource from './data-source';
import { Category, Coupon, DiscountType, Product, Role, User, Vendor, VendorStatus } from './entities';

/** Demo data for local development only. */
async function seed() {
  if (process.env.NODE_ENV === 'production') throw new Error('Refusing to seed demo accounts in production');
  await dataSource.initialize();
  const m = dataSource.manager;
  if (await m.existsBy(User, { email: 'admin@noorshop.test' })) {
    console.log('Already seeded');
    return dataSource.destroy();
  }
  const passwordHash = await bcrypt.hash(process.env.SEED_PASSWORD ?? 'Password123!', 12);
  const user = (name: string, email: string, role: Role, vendorId: string | null = null) =>
    m.save(User, { name, email, role, vendorId, passwordHash });

  await user('Admin', 'admin@noorshop.test', Role.ADMIN);
  await user('Demo Customer', 'customer@noorshop.test', Role.CUSTOMER);

  const fashion = await m.save(Category, { name: 'Fashion', icon: '👗' });
  const gadgets = await m.save(Category, { name: 'Gadgets', icon: '🎧' });
  const home = await m.save(Category, { name: 'Home', icon: '🏡' });
  const craft = await m.save(Category, { name: 'Artisan Craft', icon: '🧶' });

  const a = await m.save(Vendor, {
    shopName: 'Sylhet Fashion House',
    description: 'Authentic handloom attire, Jamdani sarees, and heritage panjabis crafted in Sylhet.',
    city: 'Sylhet',
    status: VendorStatus.APPROVED,
  });
  const b = await m.save(Vendor, {
    shopName: 'Dhaka Gadget Hub',
    description: 'Curated tech accessories, smart audio, and fast-charging gear with warranty.',
    city: 'Dhaka',
    status: VendorStatus.APPROVED,
  });
  await user('Fashion Seller', 'vendor1@noorshop.test', Role.VENDOR, a.id);
  await user('Gadget Seller', 'vendor2@noorshop.test', Role.VENDOR, b.id);

  const product = (
    vendorId: string, categoryId: string, name: string, description: string,
    imageUrl: string, featured: boolean, tags: string[],
    variants: [string, string, number, number?][],
  ) =>
    m.save(Product, {
      vendorId, categoryId, name, description, imageUrl, featured, tags,
      variants: variants.map(([sku, vName, price, compareAtPrice]) => ({ sku, name: vName, price, compareAtPrice: compareAtPrice ?? null, stock: 50 })),
    });

  await product(
    a.id, fashion.id, 'Premium Cotton Panjabi',
    'Breathable 100% organic handloom cotton panjabi tailored for festive and everyday elegance.',
    'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=800&q=80',
    true, ['ethnic', 'cotton', 'festive'],
    [['PNJ-WHT-M', 'Ivory White / M', 1450, 1800], ['PNJ-WHT-L', 'Ivory White / L', 1450, 1800]],
  );
  await product(
    a.id, fashion.id, 'Royal Crimson Jamdani Saree',
    'Intricate hand-woven Jamdani motifs crafted by master weavers with pure muslin blend.',
    'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80',
    true, ['jamdani', 'saree', 'handloom'],
    [['SAR-RED', 'Crimson Gold', 3800, 4500]],
  );
  await product(
    a.id, craft.id, 'Heritage Nakshi Kantha',
    'Hand-embroidered traditional Nakshi Kantha quilt stitched by rural women artisans.',
    'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=800&q=80',
    false, ['handmade', 'quilt', 'heritage'],
    [['KNT-STD', 'King Size', 2200, 2600]],
  );
  await product(
    b.id, gadgets.id, 'Studio ANC Wireless Earbuds',
    'Active noise cancelling Bluetooth 5.3 earbuds with 32-hour battery and low-latency gaming mode.',
    'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=800&q=80',
    true, ['audio', 'anc', 'wireless'],
    [['EAR-BLK', 'Obsidian Black', 1290, 1690], ['EAR-WHT', 'Pearl White', 1290, 1690]],
  );
  await product(
    b.id, gadgets.id, 'GaN Fast Power Bank 10000mAh',
    'Ultra-slim 22.5W PD fast-charging power bank with dual USB-C & LED battery indicator.',
    'https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?auto=format&fit=crop&w=800&q=80',
    false, ['charger', 'powerbank', 'pd'],
    [['PWR-10K', '10000mAh Matte', 1100, 1350]],
  );
  await product(
    b.id, home.id, 'Minimalist Architectural Desk Lamp',
    'Touch-dimmable LED desk lamp with 3 color temperatures and eye-care diffuser.',
    'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=80',
    true, ['lamp', 'workspace', 'led'],
    [['LMP-WHT', 'Warm White', 850, 1050]],
  );

  await m.save(Coupon, [
    { code: 'NOOR10', discountType: DiscountType.PERCENTAGE, value: 10, minOrderAmount: 500, maxDiscount: 500, usageLimit: 500 },
    { code: 'WELCOME150', discountType: DiscountType.FIXED, value: 150, minOrderAmount: 1000, usageLimit: 500 },
  ]);

  console.log('Seed complete');
  await dataSource.destroy();
}

seed().catch((e) => { console.error(e); process.exit(1); });
