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

  const user = (name: string, email: string) =>
    prisma.user.create({ data: { name, email, passwordHash } });
  const owner = await user("Carla Mendes", "dono@festanaagenda.app");
  const staff = await user("Diego Rocha", "staff@festanaagenda.app");

  const org = await prisma.organization.create({
    data: {
      name: "Locadora Alegria",
      slug: "locadora-alegria",
      trialEndsAt: addDays(new Date(), 14),
      plan: forceActive ? "PROFISSIONAL" : "NONE",
      subscriptionStatus: forceActive ? "ACTIVE" : "TRIALING",
    },
  });
  await prisma.membership.createMany({
    data: [
      { userId: owner.id, organizationId: org.id, role: "OWNER" },
      { userId: staff.id, organizationId: org.id, role: "STAFF" },
    ],
  });

  // nome, imagem, descrição, preço do aluguel, prefixo, unidades
  const catalog: [string, string, string, number, string, number][] = [
    ["Mesa redonda", "mesa", "8 lugares, com toalha branca", 4500, "MESA", 12],
    ["Cadeira tiffany", "cadeira", "Dourada, com almofada", 800, "CAD", 40],
    ["Pula-pula 3m", "pulapula", "Com rede de proteção", 18000, "PULA", 3],
    ["Piscina de bolinhas", "piscina", "2 m, com 2 mil bolinhas", 12000, "PISC", 2],
    ["Carrinho de pipoca", "pipoca", "Com panela e insumos para 50", 15000, "PIPO", 2],
    ["Arco de balões", "arco", "Cores à escolha", 9000, "ARCO", 4],
  ];
  const objects = [];
  for (const [name, img, description, price, prefix, units] of catalog) {
    const o = await prisma.rentalObject.create({
      data: {
        organizationId: org.id,
        name,
        description,
        rentPriceCents: price,
        imageUrl: `/catalog/${img}.webp`,
      },
    });
    const items = [];
    for (let i = 1; i <= units; i++) {
      items.push(
        await prisma.inventoryItem.create({
          data: { objectId: o.id, identifier: `${prefix}-${String(i).padStart(2, "0")}` },
        }),
      );
    }
    objects.push({ price, items });
  }

  const clients = [];
  for (const [name, phone] of [
    ["Ana Souza", "(11) 90000-0001"],
    ["Bruno Lima", "(11) 90000-0002"],
    ["Juliana Castro", "(11) 90000-0003"],
    ["Escola Girassol", "(11) 90000-0004"],
  ]) {
    clients.push(
      await prisma.client.create({ data: { organizationId: org.id, name, phone } }),
    );
  }

  // título, cliente, dias a partir de hoje, hora, [tipo, quantidade], situação, valor já pago
  type Line = [number, number];
  const parties: [string, number, number, number, Line[], "RESERVED" | "DELIVERED" | "RETURNED", number][] = [
    ["Aniversário de 7 anos", 0, 2, 14, [[0, 4], [1, 16], [2, 1]], "RESERVED", 20000],
    ["Chá de bebê", 1, 4, 16, [[0, 2], [1, 8], [5, 1]], "RESERVED", 0],
    ["Festa da escola", 3, 6, 9, [[2, 1], [3, 1], [4, 1]], "RESERVED", 45000],
    ["Casamento no sítio", 2, 0, 18, [[0, 3], [1, 8]], "DELIVERED", 10000],
    ["Confraternização", 1, -5, 19, [[0, 2], [1, 6]], "RETURNED", 13800],
  ];
  let used = objects.map(() => 0);
  for (const [title, c, days, hour, lines, status, paid] of parties) {
    const eventDate = addDays(new Date(), days);
    eventDate.setHours(hour, 0, 0, 0);
    const assignments = [];
    for (const [t, qty] of lines) {
      for (let i = 0; i < qty; i++) {
        const item = objects[t].items[used[t] % objects[t].items.length];
        used[t]++;
        assignments.push({ itemId: item.id, status, unitPriceCents: objects[t].price });
        if (status !== "RETURNED") {
          await prisma.inventoryItem.update({ where: { id: item.id }, data: { status: "IN_USE" } });
        }
      }
    }
    const totalCents = assignments.reduce((s, a) => s + a.unitPriceCents, 0);
    await prisma.party.create({
      data: {
        organizationId: org.id,
        clientId: clients[c].id,
        title,
        eventDate,
        totalCents,
        paymentStatus: paid >= totalCents ? "PAID" : paid > 0 ? "PARTIAL" : "UNPAID",
        assignments: { create: assignments },
        ...(paid > 0
          ? { payments: { create: { amountCents: paid, method: "PIX", recordedById: owner.id } } }
          : {}),
      },
    });
  }

  await prisma.maintenanceLog.create({
    data: {
      itemId: objects[1].items[39].id,
      type: "DAMAGE",
      description: "Encosto trincado",
      createdById: staff.id,
    },
  });
  await prisma.inventoryItem.update({
    where: { id: objects[1].items[39].id },
    data: { status: "UNDER_MAINTENANCE" },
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
