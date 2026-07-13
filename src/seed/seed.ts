import { connectDB, disconnectDB } from '@config/db';
import { logger } from '@config/logger';
import { User } from '@models/User';
import { Category } from '@models/Category';
import { Item } from '@models/Item';

const run = async () => {
  await connectDB();

  const adminEmail = 'admin@eom.local';
  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({
      name: 'Super Admin',
      email: adminEmail,
      password: 'Admin@12345',
      role: 'admin',
    });
    logger.info(`Created admin user: ${adminEmail} / Admin@12345`);
  } else {
    logger.info('Admin user already exists, skipping.');
  }

  const categoriesData = [
    { name: 'Electronics', description: 'Phones, laptops, gadgets and accessories' },
    { name: 'Fashion', description: 'Clothing, footwear and accessories' },
    { name: 'Home & Kitchen', description: 'Appliances, furniture and kitchenware' },
  ];

  const categories = [];
  for (const c of categoriesData) {
    let category = await Category.findOne({ name: c.name });
    if (!category) {
      category = await Category.create(c);
    }
    categories.push(category);
  }
  logger.info(`Ensured ${categories.length} categories exist.`);

  const sampleItems = [
    {
      name: 'Wireless Bluetooth Headphones',
      description: 'Over-ear wireless headphones with active noise cancellation and 30h battery life.',
      price: 2999,
      discountPrice: 2499,
      category: categories[0]._id,
      brand: 'SoundCore',
      sku: 'ELEC-HEAD-001',
      stock: 50,
      images: ['https://picsum.photos/seed/headphones/600/600'],
    },
    {
      name: 'Smart Fitness Watch',
      description: 'Track your heart rate, steps, sleep and workouts with this waterproof smart watch.',
      price: 4999,
      category: categories[0]._id,
      brand: 'FitPro',
      sku: 'ELEC-WATCH-001',
      stock: 30,
      images: ['https://picsum.photos/seed/watch/600/600'],
    },
    {
      name: "Men's Cotton Casual Shirt",
      description: 'Breathable 100% cotton casual shirt, available in multiple colors.',
      price: 899,
      category: categories[1]._id,
      brand: 'UrbanStyle',
      sku: 'FASH-SHIRT-001',
      stock: 100,
      images: ['https://picsum.photos/seed/shirt/600/600'],
    },
    {
      name: 'Non-Stick Cookware Set (5 Pcs)',
      description: 'Durable non-stick cookware set including pans, pot and utensils.',
      price: 1999,
      category: categories[2]._id,
      brand: 'HomeChef',
      sku: 'HOME-COOK-001',
      stock: 25,
      images: ['https://picsum.photos/seed/cookware/600/600'],
    },
  ];

  for (const itemData of sampleItems) {
    const exists = await Item.findOne({ sku: itemData.sku });
    if (!exists) {
      await Item.create({ ...itemData, createdBy: admin._id });
    }
  }
  logger.info(`Ensured ${sampleItems.length} sample items exist.`);

  logger.info('Seeding complete.');
  await disconnectDB();
  process.exit(0);
};

run().catch(async (err) => {
  logger.error(`Seeding failed: ${err.message}`);
  await disconnectDB();
  process.exit(1);
});
