import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';
import { createPgPool } from '../src/prisma/pg-pool.util';

const adapter = new PrismaPg(createPgPool(process.env.DATABASE_URL!));
const prisma = new PrismaClient({ adapter });

async function main() {
  const passwordHash = await bcrypt.hash('changeme', 10);

  await prisma.user.upsert({
    where: { email: 'admin@mindmelt.co' },
    create: {
      email: 'admin@mindmelt.co',
      name: 'Super Admin',
      role: 'SUPER_ADMIN',
      passwordHash,
    },
    update: { role: 'SUPER_ADMIN', passwordHash, isActive: true },
  });

  await prisma.user.upsert({
    where: { email: 'manager@mindmelt.co' },
    create: {
      email: 'manager@mindmelt.co',
      name: 'Agency Admin',
      role: 'ADMIN',
      passwordHash,
    },
    update: { role: 'ADMIN', passwordHash, isActive: true },
  });

  await prisma.user.upsert({
    where: { email: 'user@mindmelt.co' },
    create: {
      email: 'user@mindmelt.co',
      name: 'Team User',
      role: 'USER',
      passwordHash,
    },
    update: { role: 'USER', passwordHash, isActive: true },
  });
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
