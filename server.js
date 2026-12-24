require('dotenv').config();
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { PrismaClient } = require('@prisma/client');

const app = express();
const prisma = new PrismaClient();
const port = Number(process.env.PORT || 3000);
const sessionCookie = 'bakery_session';

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false }));

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function parseJsonArray(value, fallback = []) {
  try {
    return JSON.parse(value || '[]');
  } catch {
    return fallback;
  }
}

function productDto(product) {
  const images = (product.images || []).sort((a, b) => a.position - b.position).map(image => image.url);
  return {
    id: product.id,
    name: product.name,
    category: product.category?.name || '',
    description: product.description,
    price: product.price,
    discount: product.discount,
    rating: product.rating,
    reviewCount: product.reviewCount,
    stock: product.stock,
    availability: product.availability,
    featured: product.featured,
    bestSeller: product.bestSeller,
    homeBestseller: product.homeBestseller,
    ingredients: parseJsonArray(product.ingredients),
    allergens: parseJsonArray(product.allergens),
    sizes: parseJsonArray(product.sizes),
    type: product.type,
    images,
    createdAt: product.createdAt
  };
}

async function createSession(userId) {
  const id = crypto.randomBytes(32).toString('hex');
  await prisma.session.create({
    data: { id, userId, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) }
  });
  return id;
}

async function getSession(req) {
  const id = req.cookies[sessionCookie];
  if (!id) return null;
  const session = await prisma.session.findUnique({
    where: { id },
    include: { user: true }
  });
  if (!session || session.expiresAt <= new Date()) {
    if (session) await prisma.session.delete({ where: { id } }).catch(() => {});
    return null;
  }
  return session;
}

function setSessionCookie(res, id) {
  res.cookie(sessionCookie, id, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}

function clearSessionCookie(res) {
  res.clearCookie(sessionCookie, { httpOnly: true, sameSite: 'lax' });
}

async function requireCustomer(req, res, next) {
  const session = await getSession(req);
  if (!session) return res.status(401).json({ error: 'Please sign in.' });
  req.user = session.user;
  next();
}

async function requireAdmin(req, res, next) {
  const session = await getSession(req);
  if (!session || session.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required.' });
  req.user = session.user;
  next();
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.get('/api/settings', async (_req, res, next) => {
  try {
    const settings = await prisma.setting.findUnique({ where: { id: 'bakery' } });
    res.json(settings || {});
  } catch (error) { next(error); }
});

app.get('/api/categories', async (_req, res, next) => {
  try {
    const categories = await prisma.category.findMany({ where: { enabled: true }, orderBy: { name: 'asc' } });
    res.json(categories);
  } catch (error) { next(error); }
});

app.get('/api/products', async (req, res, next) => {
  try {
    const category = String(req.query.category || '');
    const search = String(req.query.search || '').trim().toLowerCase();
    const products = await prisma.product.findMany({
      where: category ? { category: { name: category }, availability: req.query.availability === 'available' ? true : undefined } : undefined,
      include: { category: true, images: true },
      orderBy: [{ featured: 'desc' }, { bestSeller: 'desc' }, { createdAt: 'desc' }]
    });
    let data = products.map(productDto);
    if (search) data = data.filter(product => `${product.name} ${product.category} ${product.description} ${product.ingredients.join(' ')}`.toLowerCase().includes(search));
    res.json(data);
  } catch (error) { next(error); }
});

app.get('/api/products/:id', async (req, res, next) => {
  try {
    const product = await prisma.product.findUnique({
      where: { id: req.params.id },
      include: { category: true, images: true }
    });
    if (!product) return res.status(404).json({ error: 'Product not found.' });
    res.json(productDto(product));
  } catch (error) { next(error); }
});

app.get('/api/coupons', async (_req, res, next) => {
  try {
    const now = new Date();
    const coupons = await prisma.coupon.findMany({
      where: { active: true, startDate: { lte: now }, expiryDate: { gte: now } },
      orderBy: { expiryDate: 'asc' }
    });
    res.json(coupons.filter(coupon => coupon.usedCount < coupon.usageLimit));
  } catch (error) { next(error); }
});

app.get('/api/reviews', async (req, res, next) => {
  try {
    const productId = req.query.productId ? String(req.query.productId) : undefined;
    const reviews = await prisma.review.findMany({
      where: { status: 'approved', ...(productId ? { productId } : {}) },
      include: { product: true },
      orderBy: { createdAt: 'desc' }
    });
    res.json(reviews);
  } catch (error) { next(error); }
});

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().transform(value => value.toLowerCase()),
  phone: z.string().trim().min(7).max(20),
  password: z.string().min(8).max(128),
  confirmPassword: z.string()
}).refine(value => value.password === value.confirmPassword, { message: 'Passwords do not match.' });

app.post('/api/auth/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) return res.status(409).json({ error: 'An account already exists for this email.' });
    const highest = await prisma.user.findMany({ select: { customerId: true } });
    let nextNumber = 10001;
    highest.forEach(user => {
      const match = /(\d+$)/.exec(user.customerId);
      if (match) nextNumber = Math.max(nextNumber, Number(match[1]) + 1);
    });
    const customerId = `BKY-CUS-${String(nextNumber).padStart(5, '0')}`;
    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await prisma.user.create({
      data: { name: data.name, email: data.email, phone: data.phone, passwordHash, customerId, role: 'customer' }
    });
    const id = await createSession(user.id);
    setSessionCookie(res, id);
    res.status(201).json({ id: user.id, customerId: user.customerId, name: user.name, email: user.email, phone: user.phone, role: user.role });
  } catch (error) {
    if (error.name === 'ZodError') return res.status(400).json({ error: error.issues[0]?.message || 'Invalid registration details.' });
    next(error);
  }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const schema = z.object({ email: z.string().email(), password: z.string().min(1) });
    const data = schema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: data.email.toLowerCase() } });
    if (!user || !(await bcrypt.compare(data.password, user.passwordHash))) return res.status(401).json({ error: 'Invalid email or password.' });
    const id = await createSession(user.id);
    setSessionCookie(res, id);
    res.json({ id: user.id, customerId: user.customerId, name: user.name, email: user.email, phone: user.phone, role: user.role });
  } catch (error) {
    if (error.name === 'ZodError') return res.status(400).json({ error: 'Invalid sign-in details.' });
    next(error);
  }
});

app.post('/api/auth/logout', requireCustomer, async (req, res) => {
  await prisma.session.deleteMany({ where: { id: req.cookies[sessionCookie] } });
  clearSessionCookie(res);
  res.json({ success: true });
});

app.get('/api/auth/me', async (req, res) => {
  const session = await getSession(req);
  if (!session) return res.status(401).json({ error: 'Not signed in.' });
  const user = session.user;
  res.json({ id: user.id, customerId: user.customerId, name: user.name, email: user.email, phone: user.phone, role: user.role, loyaltyPoints: user.loyaltyPoints });
});

app.get('/api/account', requireCustomer, async (req, res, next) => {
  try {
    const orders = await prisma.order.findMany({
      where: { OR: [{ userId: req.user.id }, { customerId: req.user.customerId }] },
      include: { items: true },
      orderBy: { createdAt: 'desc' }
    });
    res.json({
      profile: {
        customerId: req.user.customerId,
        name: req.user.name,
        email: req.user.email,
        phone: req.user.phone,
        loyaltyPoints: req.user.loyaltyPoints,
        createdAt: req.user.createdAt
      },
      orders
    });
  } catch (error) { next(error); }
});

const checkoutSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  phone: z.string().trim().min(7).max(20),
  pickupDate: z.string().min(10).max(10),
  pickupTime: z.string().min(5).max(5),
  instructions: z.string().max(500).optional().default(''),
  couponCode: z.string().trim().max(40).optional().default(''),
  items: z.array(z.object({
    productId: z.string().min(1),
    quantity: z.number().int().min(1).max(99),
    size: z.string().max(80).optional().default(''),
    cakeType: z.string().max(80).optional().default(''),
    customMessage: z.string().max(120).optional().default(''),
    specialInstructions: z.string().max(300).optional().default('')
  })).min(1).max(50)
});

app.post('/api/checkout', async (req, res, next) => {
  try {
    const data = checkoutSchema.parse(req.body);
    const session = await getSession(req);
    const user = session?.user || null;
    const result = await prisma.$transaction(async (tx) => {
      const merged = new Map();
      for (const item of data.items) {
        const key = `${item.productId}|${item.size}|${item.cakeType}`;
        const existing = merged.get(key) || { ...item, quantity: 0 };
        existing.quantity += item.quantity;
        merged.set(key, existing);
      }

      const orderItems = [];
      let subtotal = 0;
      for (const item of merged.values()) {
        const product = await tx.product.findUnique({ where: { id: item.productId } });
        if (!product || !product.availability || product.stock < item.quantity) throw Object.assign(new Error(`${product?.name || 'Product'} is unavailable or has insufficient stock.`), { status: 409 });
        if (product.stock < item.quantity) throw Object.assign(new Error(`Only ${product.stock} left.`), { status: 409 });
        await tx.product.update({ where: { id: product.id }, data: { stock: product.stock - item.quantity, availability: product.stock - item.quantity > 0 } });
        subtotal += product.price * item.quantity;
        orderItems.push({
          productId: product.id,
          name: product.name,
          price: product.price,
          quantity: item.quantity,
          size: item.size,
          cakeType: item.cakeType,
          customMessage: item.customMessage,
          specialInstructions: item.specialInstructions
        });
      }
      subtotal = roundMoney(subtotal);

      let coupon = null;
      let discount = 0;
      if (data.couponCode) {
        coupon = await tx.coupon.findUnique({ where: { code: data.couponCode.toUpperCase() } });
        const now = new Date();
        if (!coupon || !coupon.active || coupon.startDate > now || coupon.expiryDate < now || coupon.usedCount >= coupon.usageLimit || subtotal < coupon.minOrder) {
          throw Object.assign(new Error('Coupon is invalid or no longer available.'), { status: 400 });
        }
        const raw = coupon.type === 'fixed' ? coupon.value : subtotal * coupon.value / 100;
        discount = roundMoney(Math.min(raw, coupon.maxDiscount || raw, subtotal));
      }

      const settings = await tx.setting.findUnique({ where: { id: 'bakery' } });
      const taxRate = Number(settings?.taxRate || 0.05);
      const discountedSubtotal = roundMoney(subtotal - discount);
      const tax = roundMoney(discountedSubtotal * taxRate);
      const total = roundMoney(discountedSubtotal + tax);

      let customerId = user?.customerId;
      if (!customerId) {
        const customers = await tx.user.findMany({ select: { customerId: true } });
        let nextCustomerNumber = 10001;
        customers.forEach(record => {
          const match = /(\d+$)/.exec(record.customerId);
          if (match) nextCustomerNumber = Math.max(nextCustomerNumber, Number(match[1]) + 1);
        });
        customerId = `BKY-CUS-${String(nextCustomerNumber).padStart(5, '0')}`;
      }
      const lastOrder = await tx.order.findMany({ select: { id: true }, orderBy: { createdAt: 'desc' }, take: 1 });
      const lastNumber = lastOrder.map(order => /(\d+$)/.exec(order.id)?.[1]).filter(Boolean).map(Number)[0] || 20580;
      const orderId = `BKY-ORD-${String(lastNumber + 1).padStart(5, '0')}`;

      const order = await tx.order.create({
        data: {
          id: orderId,
          userId: user?.id,
          customerId,
          customerName: data.name,
          customerEmail: data.email.toLowerCase(),
          customerPhone: data.phone,
          subtotal,
          discount,
          tax,
          deliveryFee: 0,
          total,
          couponId: coupon?.id,
          couponCode: coupon?.code || '',
          pickupDate: data.pickupDate,
          pickupTime: data.pickupTime,
          paymentMethod: 'PAY AT COUNTER',
          paymentStatus: 'UNPAID',
          orderStatus: 'ORDER PLACED',
          notes: data.instructions,
          tracking: JSON.stringify(['ORDER PLACED']),
          items: { create: orderItems }
        },
        include: { items: true }
      });

      if (coupon) await tx.coupon.update({ where: { id: coupon.id }, data: { usedCount: coupon.usedCount + 1 } });
      return order;
    });

    res.status(201).json(result);
  } catch (error) {
    if (error.name === 'ZodError') return res.status(400).json({ error: error.issues[0]?.message || 'Invalid checkout details.' });
    if (error.status) return res.status(error.status).json({ error: error.message });
    next(error);
  }
});

app.post('/api/admin/login', async (req, res, next) => {
  try {
    const data = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: data.email.toLowerCase() } });
    if (!user || user.role !== 'admin' || !(await bcrypt.compare(data.password, user.passwordHash))) return res.status(401).json({ error: 'Invalid admin credentials.' });
    const id = await createSession(user.id);
    setSessionCookie(res, id);
    res.json({ name: user.name, email: user.email, role: user.role });
  } catch (error) {
    if (error.name === 'ZodError') return res.status(400).json({ error: 'Invalid admin credentials.' });
    next(error);
  }
});

app.get('/api/admin/me', requireAdmin, (req, res) => res.json({ name: req.user.name, email: req.user.email, role: req.user.role }));

app.get('/api/admin/dashboard', requireAdmin, async (_req, res, next) => {
  try {
    const [orders, users, customersCount] = await Promise.all([
      prisma.order.findMany({ include: { items: true }, orderBy: { createdAt: 'desc' } }),
      prisma.user.findMany({ where: { role: 'customer' } }),
      prisma.user.count({ where: { role: 'customer' } })
    ]);
    const paid = orders.filter(order => order.paymentStatus === 'PAID' && order.orderStatus !== 'CANCELLED');
    res.json({
      totalRevenue: roundMoney(paid.reduce((sum, order) => sum + order.total, 0)),
      totalOrders: orders.length,
      unpaidOrders: orders.filter(order => order.paymentStatus !== 'PAID').length,
      paidOrders: paid.length,
      customers: customersCount,
      recentOrders: orders.slice(0, 5),
      users
    });
  } catch (error) { next(error); }
});

app.get('/api/admin/orders', requireAdmin, async (req, res, next) => {
  try {
    const query = String(req.query.search || '').trim().toLower();
    const orders = await prisma.order.findMany({
      where: {
        AND: [
          req.query.paymentStatus ? { paymentStatus: String(req.query.paymentStatus).toUpperCase() } : {},
          req.query.status ? { orderStatus: String(req.query.status) } : {},
          query ? { OR: [{ id: { contains: query } }, { customerId: { contains: query } }] } : {}
        ]
      },
      include: { items: true },
      orderBy: { createdAt: 'desc' }
    });
    res.json(orders);
  } catch (error) { next(error); }
});

app.patch('/api/admin/orders/:id/status', requireAdmin, async (req, res, next) => {
  try {
    const data = z.object({ orderStatus: z.enum(['ORDER PLACED', 'CONFIRMED', 'PREPARING', 'READY FOR PICKUP', 'COMPLETED', 'CANCELLED']) }).parse(req.body);
    const order = await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({ where: { id: req.params.id }, include: { items: true } });
      if (!existing) throw Object.assign(new Error('Order not found.'), { status: 404 });
      const wasCancelled = existing.orderStatus === 'CANCELLED';
      const cancelling = data.orderStatus === 'CANCELLED';
      if (!wasCancelled && cancelling) {
        for (const item of existing.items) {
          const product = await tx.product.findUnique({ where: { id: item.productId } });
          if (product) await tx.product.update({ where: { id: product.id }, data: { stock: product.stock + item.quantity, availability: true } });
        }
      }
      if (wasCancelled && !cancelling) {
        for (const item of existing.items) {
          const product = await tx.product.findUnique({ where: { id: item.productId } });
          if (!product || product.stock < item.quantity) throw Object.assign(new Error(`${product?.name || 'Product'} has insufficient stock.`), { status: 409 });
          await tx.product.update({ where: { id: product.id }, data: { stock: product.stock - item.quantity, availability: product.stock - item.quantity > 0 } });
        }
      }
      const tracking = parseJsonArray(existing.tracking);
      if (!tracking.includes(data.orderStatus)) tracking.push(data.orderStatus);
      let loyaltyAwarded = existing.loyaltyAwarded;
      if (existing.paymentStatus === 'PAID' && data.orderStatus === 'COMPLETED' && loyaltyAwarded == null && existing.userId) {
        const points = Math.floor(existing.total / 100);
        loyaltyAwarded = points;
        await tx.user.update({ where: { id: existing.userId }, data: { loyaltyPoints: { increment: points } } });
      }
      return tx.order.update({
        where: { id: existing.id },
        data: { orderStatus: data.orderStatus, tracking: JSON.stringify(tracking), loyaltyAwarded },
        include: { items: true }
      });
    });
    res.json(order);
  } catch (error) {
    if (error.name === 'ZodError') return res.status(400).json({ error: 'Invalid order status.' });
    if (error.status) return res.status(error.status).json({ error: error.message });
    next(error);
  }
});

app.post('/api/admin/orders/:id/pay', requireAdmin, async (req, res, next) => {
  try {
    const order = await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({ where: { id: req.params.id } });
      if (!existing) throw Object.assign(new Error('Order not found.'), { status: 404 });
      if (existing.paymentStatus === 'PAID') return existing;
      let loyaltyAwarded = existing.loyaltyAwarded;
      if (existing.orderStatus === 'COMPLETED' && loyaltyAwarded == null && existing.userId) {
        loyaltyAwarded = Math.floor(existing.total / 100);
        await tx.user.update({ where: { id: existing.userId }, data: { loyaltyPoints: { increment: loyaltyAwarded } } });
      }
      return tx.order.update({
        where: { id: existing.id },
        data: { paymentStatus: 'PAID', loyaltyAwarded },
        include: { items: true }
      });
    });
    res.json(order);
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    next(error);
  }
});

app.get('/api/admin/customers', requireAdmin, async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      where: { role: 'customer' },
      include: { orders: { include: { items: true } } },
      orderBy: { createdAt: 'desc' }
    });
    res.json(users);
  } catch (error) { next(error); }
});

const productSchema = z.object({
  name: z.string().trim().min(2),
  categoryId: z.string().min(1),
  description: z.string().max(1000).optional().default(''),
  price: z.number().nonnegative(),
  discount: z.number().min(0).max(100).optional().default(0),
  stock: z.number().int().nonnegative(),
  availability: z.boolean().optional(),
  featured: z.boolean().optional().default(false),
  bestSeller: z.boolean().optional().default(false),
  homeBestseller: z.boolean().optional().default(false),
  ingredients: z.array(z.string()).optional().default([]),
  allergens: z.array(z.string()).optional().default([]),
  sizes: z.array(z.string()).optional().default([]),
  type: z.string().optional().default('Egg'),
  images: z.array(z.string().url()).max(10).optional().default([])
});

app.get('/api/admin/products', requireAdmin, async (_req, res, next) => {
  try {
    const products = await prisma.product.findMany({ include: { category: true, images: true }, orderBy: { name: 'asc' } });
    res.json(products.map(productDto));
  } catch (error) { next(error); }
});

app.post('/api/admin/products', requireAdmin, async (req, res, next) => {
  try {
    const data = productSchema.parse(req.body);
    const id = `prod-${crypto.randomBytes(6).toString('hex')}`;
    const product = await prisma.product.create({
      data: {
        id,
        name: data.name,
        categoryId: data.categoryId,
        description: data.description,
        price: data.price,
        discount: data.discount,
        stock: data.stock,
        availability: data.availability !== undefined ? data.availability : data.stock > 0,
        featured: data.featured,
        bestSeller: data.bestSeller,
        homeBestseller: data.homeBestseller,
        ingredients: JSON.stringify(data.ingredients),
        allergens: JSON.stringify(data.allergens),
        sizes: JSON.stringify(data.sizes),
        type: data.type,
        images: { create: data.images.map((url, position) => ({ url, position })) }
      },
      include: { category: true, images: true }
    });
    res.status(201).json(productDto(product));
  } catch (error) {
    if (error.name === 'ZodError') return res.status(400).json({ error: error.issues[0]?.message || 'Invalid product details.' });
    next(error);
  }
});

app.patch('/api/admin/products/:id', requireAdmin, async (req, res, next) => {
  try {
    const data = productSchema.partial().parse(req.body);
    const updated = await prisma.product.update({
      where: { id: req.params.id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.price !== undefined ? { price: data.price } : {}),
        ...(data.discount !== undefined ? { discount: data.discount } : {}),
        ...(data.stock !== undefined ? { stock: data.stock, availability: data.availability !== undefined ? data.availability : data.stock > 0 } : {}),
        ...(data.availability !== undefined ? { availability: data.availability } : {}),
        ...(data.featured !== undefined ? { featured: data.featured } : {}),
        ...(data.bestSeller !== undefined ? { bestSeller: data.bestSeller } : {}),
        ...(data.homeBestseller !== undefined ? { homeBestseller: data.homeBestseller } : {}),
        ...(data.ingredients !== undefined ? { ingredients: JSON.stringify(data.ingredients) } : {}),
        ...(data.allergens !== undefined ? { allergens: JSON.stringify(data.allergens) } : {}),
        ...(data.sizes !== undefined ? { sizes: JSON.stringify(data.sizes) } : {}),
        ...(data.type !== undefined ? { type: data.type } : {})
      },
      include: { category: true, images: true }
    });
    if (data.images) {
      await prisma.productImage.deleteMany({ where: { productId: updated.id } });
      await prisma.productImage.createMany({ data: data.images.map((url, position) => ({ productId: updated.id, url, position })) });
    }
    const result = await prisma.product.findUnique({ where: { id: updated.id }, include: { category: true, images: true } });
    res.json(productDto(result));
  } catch (error) {
    if (error.name === 'ZodError') return res.status(400).json({ error: error.issues[0]?.message || 'Invalid product details.' });
    next(error);
  }
});

app.delete('/api/admin/products/:id', requireAdmin, async (req, res, next) => {
  try {
    await prisma.product.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (error) { next(error); }
});

app.get('/api/admin/categories', requireAdmin, async (_req, res, next) => {
  try { res.json(await prisma.category.findMany({ orderBy: { name: 'asc' } })); } catch (error) { next(error); }
});

app.post('/api/admin/categories', requireAdmin, async (req, res, next) => {
  try {
    const data = z.object({ name: z.string().trim().min(2).max(30), image: z.string().max(1000).optional().default('') }).parse(req.body);
    const category = await prisma.category.create({
      data: { id: `cat-${crypto.randomBytes(6).toString('hex')}`, name: data.name, image: data.image, enabled: true }
    });
    res.status(201).json(category);
  } catch (error) {
    if (error.name === 'ZodError') return res.status(400).json({ error: error.issues[0]?.message || 'Invalid category details.' });
    next(error);
  }
});

const couponSchema = z.object({
  code: z.string().trim().min(3).max(40),
  type: z.enum(['percentage', 'fixed']),
  value: z.number().positive(),
  minOrder: z.number().nonnegative().optional().default(0),
  maxDiscount: z.number().nonnegative().optional().default(0),
  startDate: z.string().optional(),
  expiryDate: z.string().min(10),
  usageLimit: z.number().int().positive(),
  description: z.string().max(200).optional().default(''),
  active: z.boolean().optional().default(true)
});

app.get('/api/admin/coupons', requireAdmin, async (_req, res, next) => {
  try { res.json(await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } })); } catch (error) { next(error); }
});

app.post('/api/admin/coupons', requireAdmin, async (req, res, next) => {
  try {
    const data = couponSchema.parse(req.body);
    const coupon = await prisma.coupon.create({
      data: {
        id: `coupon-${crypto.randomBytes(6).toString('hex')}`,
        code: data.code.toUpperCase(),
        type: data.type,
        value: data.value,
        minOrder: data.minOrder,
        maxDiscount: data.maxDiscount,
        startDate: new Date(data.startDate || new Date().toISOString().slice(0, 10)),
        expiryDate: new Date(`${data.expiryDate}T23:59:59`),
        usageLimit: data.usageLimit,
        description: data.description,
        active: data.active
      }
    });
    res.status(201).json(coupon);
  } catch (error) {
    if (error.name === 'ZodError') return res.status(400).json({ error: error.issues[0]?.message || 'Invalid offer details.' });
    if (error.code === 'P2002') return res.status(409).json({ error: 'That coupon code already exists.' });
    next(error);
  }
});

app.patch('/api/admin/coupons/:id', requireAdmin, async (req, res, next) => {
  try {
    const data = couponSchema.partial().parse(req.body);
    const coupon = await prisma.coupon.update({
      where: { id: req.params.id },
      data: {
        ...(data.code !== undefined ? { code: data.code.toUpperCase() } : {}),
        ...(data.type !== undefined ? { type: data.type } : {}),
        ...(data.value !== undefined ? { value: data.value } : {}),
        ...(data.minOrder !== undefined ? { minOrder: data.minOrder } : {}),
        ...(data.maxDiscount !== undefined ? { maxDiscount: data.maxDiscount } : {}),
        ...(data.startDate !== undefined ? { startDate: new Date(data.startDate) } : {}),
        ...(data.expiryDate !== undefined ? { expiryDate: new Date(`${data.expiryDate}T23:59:59`) } : {}),
        ...(data.usageLimit !== undefined ? { usageLimit: data.usageLimit } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.active !== undefined ? { active: data.active } : {})
      }
    });
    res.json(coupon);
  } catch (error) {
    if (error.name === 'ZodError') return res.status(400).json({ error: error.issues[0]?.message || 'Invalid offer details.' });
    next(error);
  }
});

app.delete('/api/admin/coupons/:id', requireAdmin, async (req, res, next) => {
  try { await prisma.coupon.delete({ where: { id: req.params.id } }); res.json({ success: true }); } catch (error) { next(error); }
});

app.get('/api/admin/reviews', requireAdmin, async (_req, res, next) => {
  try {
    const reviews = await prisma.review.findMany({ include: { product: true }, orderBy: { createdAt: 'desc' } });
    res.json(reviews);
  } catch (error) { next(error); }
});

app.patch('/api/admin/reviews/:id', requireAdmin, async (req, res, next) => {
  try {
    const data = z.object({ status: z.enum(['pending', 'approved', 'rejected']) }).parse(req.body);
    res.json(await prisma.review.update({ where: { id: req.params.id }, data }));
  } catch (error) {
    if (error.name === 'ZodError') return res.status(400).json({ error: 'Invalid review status.' });
    next(error);
  }
});

app.delete('/api/admin/reviews/:id', requireAdmin, async (req, res, next) => {
  try { await prisma.review.delete({ where: { id: req.params.id } }); res.json({ success: true }); } catch (error) { next(error); }
});

app.get('/api/admin/settings', requireAdmin, async (_req, res, next) => {
  try { res.json(await prisma.setting.findUnique({ where: { id: 'bakery' } })); } catch (error) { next(error); }
});

app.patch('/api/admin/settings', requireAdmin, async (req, res, next) => {
  try {
    const data = z.object({
      bakeryName: z.string().min(2).optional(),
      email: z.string().email().optional(),
      phone: z.string().min(7).optional(),
      address: z.string().min(3).optional(),
      openingHours: z.string().min(3).optional(),
      taxRate: z.number().min(0).max(1).optional(),
      currency: z.string().length(3).optional()
    }).parse(req.body);
    res.json(await prisma.setting.update({ where: { id: 'bakery' }, data }));
  } catch (error) {
    if (error.name === 'ZodError') return res.status(400).json({ error: error.issues[0]?.message || 'Invalid settings.' });
    next(error);
  }
});

app.get('/api/admin/reports', requireAdmin, async (_req, res, next) => {
  try {
    const [orders, customers, products] = await Promise.all([
      prisma.order.findMany({ include: { items: true } }),
      prisma.user.count({ where: { role: 'customer' } }),
      prisma.product.findMany({ include: { orderItems: true } })
    ]);
    const paidOrders = orders.filter(order => order.paymentStatus === 'PAID' && order.orderStatus !== 'CANCELLED');
    res.json({
      paidRevenue: roundMoney(paidOrders.reduce((sum, order) => sum + order.total, 0)),
      totalOrders: orders.length,
      paidOrders: paidOrders.length,
      customers,
      unpaidOrders: orders.filter(order => order.paymentStatus !== 'PAID').length,
      bestsellingProducts: products
        .map(product => ({ id: product.id, name: product.name, quantity: product.orderItems.reduce((sum, item) => sum + item.quantity, 0) }))
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 6)
    });
  } catch (error) { next(error); }
});

app.post('/api/custom-cake-requests', async (req, res, next) => {
  try {
    const data = z.object({
      customer: z.string().trim().min(2),
      phone: z.string().trim().min(7).optional().default(''),
      email: z.string().email().optional().or(z.literal('')).default(''),
      cakeType: z.string().min(1),
      flavor: z.string().optional().default(''),
      size: z.string().optional().default(''),
      theme: z.string().optional().default(''),
      message: z.string().optional().default(''),
      preferredDate: z.string().optional().default('')
    }).parse(req.body);
    const request = await prisma.customCakeRequest.create({ data: { id: `req-${crypto.randomBytes(6).toString('hex')}`, ...data } });
    res.status(201).json(request);
  } catch (error) {
    if (error.name === 'ZodError') return res.status(400).json({ error: 'Please check the custom cake request.' });
    next(error);
  }
});

app.post('/api/newsletter', async (req, res, next) => {
  try {
    const data = z.object({ email: z.string().trim().email().transform(value => value.toLowerCase()) }).parse(req.body);
    await prisma.newsletterSubscriber.upsert({ where: { email: data.email }, update: {}, create: { email: data.email } });
    res.status(201).json({ success: true });
  } catch (error) {
    if (error.name === 'ZodError') return res.status(400).json({ error: 'Enter a valid email address.' });
    next(error);
  }
});

app.use(express.static(__dirname, { extensions: ['html'] }));

app.use((error, _req, res, _next) => {
  console.error(error);
  if (error.code === 'P2025') return res.status(404).json({ error: 'Record not found.' });
  res.status(500).json({ error: 'The server could not complete this request.' });
});

app.listen(port, () => console.log(`Velvet Crumb is running at http://localhost:${port}`));
