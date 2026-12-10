import 'dotenv/config';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { AppModule } from '../src/app.module';
import { setup } from '../src/setup';
import { Role, User } from '../src/database/entities';

// Runs against the database in DATABASE_URL and WIPES it. Use a test database.
describe('NoorShop marketplace flow', () => {
  let app: INestApplication;
  let db: DataSource;
  const tokens: Record<string, string> = {};
  const ids: Record<string, string> = {};
  const http = () => request(app.getHttpServer());
  const as = (who: string) => ({ Authorization: `Bearer ${tokens[who]}` });
  const address = { recipientName: 'Test Buyer', phone: '01700000000', address: 'House 1, Road 2, Zindabazar', city: 'Sylhet' };
  const variant = async (id: string) => (await db.query('SELECT stock, reserved FROM variants WHERE id=$1', [id]))[0];

  async function register(who: string, shopName?: string) {
    const res = await http().post('/api/auth/register')
      .send({ name: who, email: `${who}@t.test`, password: 'Password123!', shopName }).expect(201);
    tokens[who] = res.body.accessToken;
    ids[who] = res.body.user.vendorId;
    expect(res.body.user.passwordHash).toBeUndefined();
  }

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    jest.spyOn(ThrottlerGuard.prototype, 'canActivate').mockResolvedValue(true);
    setup(app);
    await app.init();
    db = app.get(DataSource);
    await db.dropDatabase();
    await db.runMigrations();
    await db.getRepository(User).save({ name: 'admin', email: 'admin@t.test', role: Role.ADMIN, passwordHash: await bcrypt.hash('Password123!', 4) });
    tokens.admin = (await http().post('/api/auth/login').send({ email: 'admin@t.test', password: 'Password123!' })).body.accessToken;
    await register('buyer');
    await register('buyer2');
    await register('shopa', 'Shop A');
    await register('shopb', 'Shop B');
  });
  afterAll(() => app.close());

  it('blocks a pending shop until the admin approves it', async () => {
    await http().get('/api/vendor/products').set(as('shopa')).expect(403);
    for (const shop of ['shopa', 'shopb']) {
      await http().patch(`/api/admin/vendors/${ids[shop]}`).set(as('admin')).send({ status: 'APPROVED' }).expect(200);
    }
    for (const [shop, sku, stock] of [['shopa', 'A-1', 5], ['shopb', 'B-1', 1]] as const) {
      const res = await http().post('/api/vendor/products').set(as(shop))
        .send({ name: `Item ${sku}`, variants: [{ sku, name: 'Standard', price: 100, stock }] }).expect(201);
      ids[sku] = res.body.variants[0].id;
    }
  });

  it('enforces roles and ownership', async () => {
    await http().get('/api/admin/stats').set(as('buyer')).expect(403);
    await http().post(`/api/vendor/variants/${ids['A-1']}/stock`).set(as('shopb')).send({ change: 1, reason: 'steal' }).expect(404);
  });

  it('splits one checkout into vendor orders and reserves stock', async () => {
    await http().put('/api/cart').set(as('buyer')).send({ variantId: ids['A-1'], quantity: 2 }).expect(200);
    await http().put('/api/cart').set(as('buyer')).send({ variantId: ids['B-1'], quantity: 1 }).expect(200);
    const res = await http().post('/api/orders/checkout').set(as('buyer')).send(address).expect(201);
    ids.order = res.body.id;
    expect(res.body.total).toBe(300 + 120);
    const order = (await http().get(`/api/orders/${ids.order}`).set(as('buyer')).expect(200)).body;
    expect(order.vendorOrders).toHaveLength(2);
    expect(await variant(ids['A-1'])).toEqual({ stock: 5, reserved: 2 });
    await http().get(`/api/orders/${ids.order}`).set(as('buyer2')).expect(404);
  });

  it('never oversells the last item under concurrent checkout', async () => {
    await http().put('/api/cart').set(as('buyer')).send({ variantId: ids['B-1'], quantity: 1 }).expect(400);
    await db.query('UPDATE variants SET stock = 2 WHERE id=$1', [ids['B-1']]);
    for (const who of ['buyer', 'buyer2']) {
      await http().put('/api/cart').set(as(who)).send({ variantId: ids['B-1'], quantity: 1 }).expect(200);
    }
    const results = await Promise.all(['buyer', 'buyer2'].map((who) => http().post('/api/orders/checkout').set(as(who)).send(address)));
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await variant(ids['B-1'])).toEqual({ stock: 2, reserved: 2 });
  });

  it('delivers, consumes stock, and handles a return', async () => {
    const order = (await http().get(`/api/orders/${ids.order}`).set(as('buyer'))).body;
    const part = (v: string) => order.vendorOrders.find((p: any) => p.vendorId === ids[v]).id;
    const move = (shop: string, status: string) =>
      http().patch(`/api/vendor/orders/${part(shop)}/status`).set(as(shop)).send({ status });

    await move('shopa', 'DELIVERED').expect(409);
    for (const status of ['PACKED', 'SHIPPED', 'DELIVERED']) await move('shopa', status).expect(200);
    expect(await variant(ids['A-1'])).toEqual({ stock: 3, reserved: 0 });
    await http().post(`/api/orders/${ids.order}/cancel`).set(as('buyer')).expect(409);

    await move('shopb', 'CANCELLED').expect(200);
    const after = (await http().get(`/api/orders/${ids.order}`).set(as('buyer'))).body;
    expect(after).toMatchObject({ status: 'COMPLETED', paymentStatus: 'PAID', total: 200 + 120 });

    const refund = (await http().post('/api/refunds').set(as('buyer')).send({ vendorOrderId: part('shopa'), reason: 'Wrong size' }).expect(201)).body;
    await http().patch(`/api/admin/refunds/${refund.id}`).set(as('admin')).send({ approve: true, restock: true }).expect(200);
    expect(await variant(ids['A-1'])).toEqual({ stock: 5, reserved: 0 });
  });

  it('releases reservations when the customer cancels', async () => {
    await http().put('/api/cart').set(as('buyer')).send({ variantId: ids['A-1'], quantity: 3 }).expect(200);
    const { id } = (await http().post('/api/orders/checkout').set(as('buyer')).send(address).expect(201)).body;
    await http().post(`/api/orders/${id}/cancel`).set(as('buyer')).expect(201);
    expect(await variant(ids['A-1'])).toEqual({ stock: 5, reserved: 0 });
  });

  it('hides products of a suspended shop', async () => {
    await http().patch(`/api/admin/vendors/${ids.shopb}`).set(as('admin')).send({ status: 'SUSPENDED' }).expect(200);
    const res = await http().get('/api/products').expect(200);
    expect(res.body.data.map((p: any) => p.name)).toEqual(['Item A-1']);
  });
});
