// prisma/seed.ts
import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const SALT_ROUNDS = 10;

async function main() {
  const adminEmail = 'admin@tack.com';
  const adminUsername = 'tackadmin';
  const adminPassword = 'Admin@1234';

  const existing = await prisma.user.findUnique({
    where: { email: adminEmail },
  });

  if (existing) {
    console.log(`Admin user already exists (${adminEmail}), skipping.`);
    return;
  }

  const passwordHash = await bcrypt.hash(adminPassword, SALT_ROUNDS);

  const admin = await prisma.user.create({
    data: {
      email: adminEmail,
      username: adminUsername,
      passwordHash,
      displayName: 'Tack Admin',
      role: Role.ADMIN,
    },
  });

  console.log(`Admin user created successfully:`);
  console.log(`  Email:    ${admin.email}`);
  console.log(`  Username: ${admin.username}`);
  console.log(`  Role:     ${admin.role}`);
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
