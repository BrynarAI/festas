import "dotenv/config";
import bcrypt from "bcryptjs";
import { addDays } from "date-fns";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
  await prisma.partyPayment.deleteMany();
  await prisma.itemAssignment.deleteMany();
  await prisma.maintenanceLog.deleteMany();
  await prisma.party.deleteMany();
  await prisma.inventoryItem.deleteMany();
  await prisma.rentalObject.deleteMany();
  await prisma.client.deleteMany();
  await prisma.membership.deleteMany();
  await prisma.organization.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash("demo1234", 10);
  const forceActive = process.env.SEED_FORCE_ACTIVE === "1";

  const owner = await prisma.user.create({
    data: {
      name: "Dona Festa",
      email: "dono@festanaagenda.app",
      passwordHash,
    },
  });
  const staff = await prisma.user.create({
    data: {
      name: "Staff Entrega",
      email: "staff@festanaagenda.app",
      passwordHash,
    },
  });

  const org = await prisma.organization.create({
    data: {
      name: "Locadora Alegria",
      slug: "locadora-alegria",
      trialEndsAt: addDays(new Date(), 14),
      plan: forceActive ? "ESSENCIAL" : "NONE",
      subscriptionStatus: forceActive ? "ACTIVE" : "TRIALING",
    },
  });

  await prisma.membership.createMany({
    data: [
      { userId: owner.id, organizationId: org.id, role: "OWNER" },
      { userId: staff.id, organizationId: org.id, role: "STAFF" },
    ],
  });

  const client = await prisma.client.create({
    data: {
      organizationId: org.id,
      name: "Ana Souza",
      phone: "83999990000",
      email: "ana@example.com",
    },
  });

  const mesa = await prisma.rentalObject.create({
    data: {
      organizationId: org.id,
      name: "Mesa redonda",
      description: "Mesa 8 lugares",
      rentPriceCents: 4500,
    },
  });
  const cadeira = await prisma.rentalObject.create({
    data: {
      organizationId: org.id,
      name: "Cadeira tiffany",
      description: "Branca",
      rentPriceCents: 800,
    },
  });

  const mesa1 = await prisma.inventoryItem.create({
    data: { objectId: mesa.id, identifier: "MESA-01", status: "AVAILABLE" },
  });
  await prisma.inventoryItem.create({
    data: { objectId: mesa.id, identifier: "MESA-02", status: "AVAILABLE" },
  });
  await prisma.inventoryItem.create({
    data: { objectId: cadeira.id, identifier: "CAD-01", status: "AVAILABLE" },
  });
  await prisma.inventoryItem.create({
    data: { objectId: cadeira.id, identifier: "CAD-02", status: "AVAILABLE" },
  });

  const party = await prisma.party.create({
    data: {
      organizationId: org.id,
      clientId: client.id,
      title: "Aniversário 7 anos",
      eventDate: addDays(new Date(), 3),
      notes: "Entregar pela manhã",
    },
  });

  await prisma.itemAssignment.create({
    data: {
      itemId: mesa1.id,
      partyId: party.id,
      status: "RESERVED",
      unitPriceCents: mesa.rentPriceCents,
    },
  });
  await prisma.inventoryItem.update({
    where: { id: mesa1.id },
    data: { status: "IN_USE" },
  });
  await prisma.party.update({
    where: { id: party.id },
    data: { totalCents: mesa.rentPriceCents, paymentStatus: "UNPAID" },
  });

  console.log("Seed OK");
  console.log("  dono@festanaagenda.app / demo1234 (OWNER)");
  console.log("  staff@festanaagenda.app / demo1234 (STAFF)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
