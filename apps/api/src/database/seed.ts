import * as bcrypt from 'bcryptjs';
import dataSource from './data-source';
import { Category, Product, Role, User, Vendor, VendorStatus } from './entities';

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

  const fashion = await m.save(Category, { name: 'Fashion' });
  const gadgets = await m.save(Category, { name: 'Gadgets' });
  const home = await m.save(Category, { name: 'Home' });

  const a = await m.save(Vendor, { shopName: 'Sylhet Fashion House', status: VendorStatus.APPROVED });
  const b = await m.save(Vendor, { shopName: 'Dhaka Gadget Hub', status: VendorStatus.APPROVED });
  await user('Fashion Seller', 'vendor1@noorshop.test', Role.VENDOR, a.id);
  await user('Gadget Seller', 'vendor2@noorshop.test', Role.VENDOR, b.id);

  const product = (vendorId: string, categoryId: string, name: string, description: string, variants: [string, string, number][]) =>
    m.save(Product, {
      vendorId, categoryId, name, description,
      variants: variants.map(([sku, vName, price]) => ({ sku, name: vName, price, stock: 50 })),
    });

  await product(a.id, fashion.id, 'Cotton Panjabi', 'Soft cotton panjabi for daily and festive wear.', [['PNJ-WHT-M', 'White / M', 1450], ['PNJ-WHT-L', 'White / L', 1450]]);
  await product(a.id, fashion.id, 'Jamdani Saree', 'Hand-woven style jamdani saree.', [['SAR-RED', 'Red', 3800]]);
  await product(a.id, home.id, 'Nakshi Kantha', 'Embroidered quilt for your bedroom.', [['KNT-STD', 'Standard', 2200]]);
  await product(b.id, gadgets.id, 'Wireless Earbuds', 'Bluetooth earbuds with charging case.', [['EAR-BLK', 'Black', 1290], ['EAR-WHT', 'White', 1290]]);
  await product(b.id, gadgets.id, 'Power Bank 10000mAh', 'Compact power bank with two outputs.', [['PWR-10K', '10000mAh', 1100]]);
  await product(b.id, home.id, 'LED Desk Lamp', 'Adjustable lamp with three light modes.', [['LMP-WHT', 'White', 850]]);

  console.log('Seed complete');
  await dataSource.destroy();
}

seed().catch((e) => { console.error(e); process.exit(1); });
