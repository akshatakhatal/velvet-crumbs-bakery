const fs = require('fs');
const vm = require('vm');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

function loadDemoData() {
  const source = fs.readFileSync(require('path').join(__dirname, '..', 'js', 'data.js'), 'utf8');
  const context = { window: {}, console };
  vm.createContext(context);
  vm.runInContext(`${source}\n;globalThis.__demoData = { DEMO_PRODUCTS, CATEGORIES, DEMO_REVIEWS, DEMO_COUPONS, DEMO_CUSTOMERS, DEMO_ORDERS, DEMO_CUSTOM_CAKE_REQUESTS, DEMO_NEWSLETTER, DEFAULT_USERS, DEMO_ADMIN_USER, DEFAULT_SETTINGS_STATE };`, context);
  return context.__demoData;
}

async function main() {
  const demo = loadDemoData();

  await prisma.setting.upsert({
    where: { id: 'bakery' },
    update: {},
    create: {
      id: 'bakery',
      bakeryName: demo.DEFAULT_SETTINGS_STATE.bakeryName,
      email: demo.DEFAULT_SETTINGS_STATE.email,
      phone: demo.DEFAULT_SETTINGS_STATE.phone,
      address: demo.DEFAULT_SETTINGS_STATE.address,
      openingHours: demo.DEFAULT_SETTINGS_STATE.openingHours,
      taxRate: demo.DEFAULT_SETTINGS_STATE.taxRate,
      currency: demo.DEFAULT_SETTINGS_STATE.currency
    }
  });

  for (const category of demo.CATEGORIES) {
    await prisma.category.upsert({
      where: { id: category.id },
      update: { name: category.name, image: category.image || '', enabled: category.enabled !== false },
      create: { id: category.id, name: category.name, image: category.image || '', enabled: category.enabled !== false }
    });
  }

  for (const product of demo.DEMO_PRODUCTS) {
    const category = demo.CATEGORIES.find(item => item.name === product.category) ||
      demo.CATEGORIES.find(item => item.name === 'Custom Cakes');
    await prisma.product.upsert({
      where: { id: product.id },
      update: {
        name: product.name,
        categoryId: category?.id || 'cat-10',
        description: product.description || '',
        price: Number(product.price),
        discount: Number(product.discount || 0),
        rating: Number(product.rating || 5),
        reviewCount: Number(product.reviewCount || 0),
        stock: Number(product.stock || 0),
        availability: product.availability !== false,
        featured: Boolean(product.featured),
        bestSeller: Boolean(product.bestSeller),
        homeBestseller: Boolean(product.homeBestseller),
        ingredients: JSON.stringify(product.ingredients || []),
        allergens: JSON.stringify(product.allergens || []),
        sizes: JSON.stringify(product.sizes || []),
        type: product.type || 'Egg'
      },
      create: {
        id: product.id,
        name: product.name,
        categoryId: category?.id || 'cat-10',
        description: product.description || '',
        price: Number(product.price),
        discount: Number(product.discount || 0),
        rating: Number(product.rating || 5),
        reviewCount: Number(product.reviewCount || 0),
        stock: Number(product.stock || 0),
        availability: product.availability !== false,
        featured: Boolean(product.featured),
        bestSeller: Boolean(product.bestSeller),
        homeBestseller: Boolean(product.homeBestseller),
        ingredients: JSON.stringify(product.ingredients || []),
        allergens: JSON.stringify(product.allergens || []),
        sizes: JSON.stringify(product.sizes || []),
        type: product.type || 'Egg'
      }
    });
    await prisma.productImage.deleteMany({ where: { productId: product.id } });
    await prisma.productImage.createMany({
      data: (product.images || []).map((url, position) => ({ productId: product.id, url, position }))
    });
  }

  for (const coupon of demo.DEMO_COUPONS) {
    await prisma.coupon.upsert({
      where: { id: coupon.id },
      update: {
        code: coupon.code,
        type: coupon.type,
        value: Number(coupon.value),
        minOrder: Number(coupon.minOrder || 0),
        maxDiscount: Number(coupon.maxDiscount || 0),
        startDate: new Date(coupon.startDate),
        expiryDate: new Date(`${coupon.expiryDate}T23:59:59`),
        usageLimit: Number(coupon.usageLimit || 100),
        usedCount: Number(coupon.usedCount || 0),
        description: coupon.description || '',
        active: coupon.active !== false
      },
      create: {
        id: coupon.id,
        code: coupon.code,
        type: coupon.type,
        value: Number(coupon.value),
        minOrder: Number(coupon.minOrder || 0),
        maxDiscount: Number(coupon.maxDiscount || 0),
        startDate: new Date(coupon.startDate),
        expiryDate: new Date(`${coupon.expiryDate}T23:59:59`),
        usageLimit: Number(coupon.usageLimit || 100),
        usedCount: Number(coupon.usedCount || 0),
        description: coupon.description || '',
        active: coupon.active !== false
      }
    });
  }

  for (const review of demo.DEMO_REVIEWS) {
    await prisma.review.upsert({
      where: { id: review.id },
      update: {
        productId: review.productId,
        customerName: review.customerName,
        rating: Number(review.rating),
        title: review.title || '',
        review: review.review || '',
        status: review.status || 'pending'
      },
      create: {
        id: review.id,
        productId: review.productId,
        customerName: review.customerName,
        rating: Number(review.rating),
        title: review.title || '',
        review: review.review || '',
        status: review.status || 'pending',
        createdAt: new Date(review.createdAt)
      }
    });
  }

  for (const customer of demo.DEMO_CUSTOMERS) {
    if (customer.email) {
      const customerId = customer.customerId || `BKY-CUS-${customer.id.replace(/\D/g, '').padStart(5, '0')}`;
      await prisma.user.upsert({
        where: { email: customer.email },
        update: { name: customer.name, phone: customer.phone || '', customerId, status: customer.status || 'active' },
        create: {
          customerId,
          name: customer.name,
          email: customer.email,
          phone: customer.phone || '',
          passwordHash: await bcrypt.hash('demo123', 12),
          role: 'customer',
          status: customer.status || 'active'
        }
      });
    }
  }

  const admin = demo.DEMO_ADMIN_USER;
  await prisma.user.upsert({
    where: { email: admin.email },
    update: { name: admin.name, role: 'admin' },
    create: {
      customerId: 'BKY-CUS-ADMIN',
      name: admin.name,
      email: admin.email,
      phone: '',
      passwordHash: await bcrypt.hash(admin.password, 12),
      role: 'admin'
    }
  });

  console.log('Bakery database seeded successfully.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
