import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting Boona Sales AI Phase 1 Seed (Development Environment)...');

  const defaultPasswordHash = await bcrypt.hash('Password123!', 10);

  // 1. Seed Development Users
  const repUser = await prisma.user.upsert({
    where: { email: 'salesrep@boonafm.ug' },
    update: {},
    create: {
      email: 'salesrep@boonafm.ug',
      name: 'Willis Karugaba (Dev Sales Rep)',
      role: Role.SALES_REP,
      passwordHash: defaultPasswordHash,
      phone: '+256772100200',
      monthlyQuotaUGX: BigInt(15000000), // 15M UGX
      isActive: true,
    },
  });

  const managerUser = await prisma.user.upsert({
    where: { email: 'manager@boonafm.ug' },
    update: {},
    create: {
      email: 'manager@boonafm.ug',
      name: 'Allen Kemigisha (Dev Sales Manager)',
      role: Role.SALES_MANAGER,
      passwordHash: defaultPasswordHash,
      phone: '+256782300400',
      monthlyQuotaUGX: BigInt(45000000), // 45M UGX
      isActive: true,
    },
  });

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@boonafm.ug' },
    update: {},
    create: {
      email: 'admin@boonafm.ug',
      name: 'Station Admin (Dev Administrator)',
      role: Role.ADMIN,
      passwordHash: defaultPasswordHash,
      phone: '+256700500600',
      monthlyQuotaUGX: BigInt(0),
      isActive: true,
    },
  });

  console.log(`✅ Seeded 3 Foundation Users:`);
  console.log(`   - Sales Rep: ${repUser.email} (ID: ${repUser.id})`);
  console.log(`   - Sales Manager: ${managerUser.email} (ID: ${managerUser.id})`);
  console.log(`   - Station Admin: ${adminUser.email} (ID: ${adminUser.id})`);

  // 2. Seed 1 Sample Company (Clearly labeled as Demo / Development Data)
  const sampleCompany = await prisma.company.create({
    data: {
      name: 'Ankole Tea Estates [DEMO DATA]',
      normalizedName: 'ankole tea estates',
      industry: 'Agribusiness',
      website: 'https://example.com/ankole-tea-demo',
      headquarters: 'Bushenyi District',
      annualBudgetEstUGX: BigInt(25000000),
      contacts: {
        create: [
          {
            name: 'Patrick Muhumuza [DEMO CONTACT]',
            jobTitle: 'Commercial & Estate Director',
            phone: '+256772990011',
            normalizedPhone: '+256772990011',
            email: 'patrick.demo@ankoletea.example.com',
            whatsapp: '+256772990011',
            preferredLanguage: 'Runyankore-Rukiga',
          },
        ],
      },
    },
  });

  console.log(`✅ Seeded 1 Sample Foundation Company: ${sampleCompany.name} (ID: ${sampleCompany.id})`);

  // 3. Initial Audit Log
  await prisma.auditLog.create({
    data: {
      userId: adminUser.id,
      entityType: 'SYSTEM',
      entityId: 'seed_init',
      action: 'SEED_INITIALIZED',
      newState: { env: 'development', timestamp: new Date().toISOString() },
    },
  });

  console.log('🎉 Phase 1 Development Database Seeding Completed Successfully.');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
