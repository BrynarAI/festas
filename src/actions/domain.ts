"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { requireRole, requireOrgAccess } from "@/lib/session";
import { planLimits } from "@/lib/billing";
import { parseMoneyToCents } from "@/lib/money";
import { uploadObjectImage, uploadItemImage } from "@/lib/upload";
import {
  findAvailableItems,
  refreshPartyTotal,
} from "@/lib/availability";

export async function addMemberAction(formData: FormData) {
  const { session, org } = await requireRole(["OWNER", "MANAGER"]);
  const name = String(formData.get("name") || "").trim();
  const email = String(formData.get("email") || "").toLowerCase().trim();
  const password = String(formData.get("password") || "");
  const role = String(formData.get("role") || "STAFF") as "MANAGER" | "STAFF";
  if (name.length < 2 || !email.includes("@") || password.length < 6) {
    throw new Error("Dados inválidos");
  }
  const limits = planLimits(org.plan);
  const count = await prisma.membership.count({ where: { organizationId: org.id } });
  if (count >= limits.members) {
    throw new Error(`Limite de ${limits.members} usuários no plano ${limits.label}.`);
  }
  let user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    user = await prisma.user.create({
      data: { name, email, passwordHash: await bcrypt.hash(password, 10) },
    });
  }
  const existing = await prisma.membership.findUnique({
    where: {
      userId_organizationId: { userId: user.id, organizationId: session.user.organizationId },
    },
  });
  if (existing) throw new Error("Usuário já na organização.");
  await prisma.membership.create({
    data: {
      userId: user.id,
      organizationId: session.user.organizationId,
      role,
    },
  });
  revalidatePath("/app/team");
}

export async function createClientAction(formData: FormData) {
  const { org } = await requireOrgAccess();
  const name = String(formData.get("name") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  const email = String(formData.get("email") || "").trim() || null;
  if (name.length < 2 || phone.length < 8) throw new Error("Nome e telefone obrigatórios.");
  await prisma.client.create({
    data: { organizationId: org.id, name, phone, email },
  });
  revalidatePath("/app/clients");
}

export async function createObjectAction(formData: FormData) {
  const { org } = await requireRole(["OWNER", "MANAGER"]);
  const name = String(formData.get("name") || "").trim();
  const description = String(formData.get("description") || "");
  const price = String(formData.get("rentPrice") || "0");
  if (name.length < 2) throw new Error("Nome obrigatório");
  const limits = planLimits(org.plan);
  const itemCount = await prisma.inventoryItem.count({
    where: { object: { organizationId: org.id } },
  });
  if (itemCount >= limits.items) {
    throw new Error(`Limite de ${limits.items} itens no plano ${limits.label}.`);
  }
  let imageUrl: string | undefined;
  const file = formData.get("image");
  if (file instanceof File && file.size > 0) imageUrl = await uploadObjectImage(file);

  await prisma.rentalObject.create({
    data: {
      organizationId: org.id,
      name,
      description,
      rentPriceCents: parseMoneyToCents(price),
      imageUrl,
    },
  });
  revalidatePath("/app/catalog");
  revalidatePath("/loja");
}

export async function createInventoryItemAction(formData: FormData) {
  const { org } = await requireRole(["OWNER", "MANAGER"]);
  const objectId = String(formData.get("objectId") || "");
  const identifier = String(formData.get("identifier") || "").trim();
  const obj = await prisma.rentalObject.findFirst({
    where: { id: objectId, organizationId: org.id },
  });
  if (!obj || !identifier) throw new Error("Objeto/identificador inválido");
  const limits = planLimits(org.plan);
  const itemCount = await prisma.inventoryItem.count({
    where: { object: { organizationId: org.id } },
  });
  if (itemCount >= limits.items) throw new Error("Limite de itens do plano.");

  let imageUrl: string | undefined;
  const file = formData.get("image");
  if (file instanceof File && file.size > 0) {
    imageUrl = await uploadItemImage(file);
  }

  await prisma.inventoryItem.create({
    data: { objectId, identifier, status: "AVAILABLE", imageUrl },
  });
  revalidatePath("/app/inventory");
  revalidatePath("/app/catalog");
  revalidatePath("/loja");
}

export async function createPartyAction(formData: FormData) {
  const { org } = await requireOrgAccess();
  const clientId = String(formData.get("clientId") || "");
  const title = String(formData.get("title") || "").trim();
  const eventDate = String(formData.get("eventDate") || "");
  const notes = String(formData.get("notes") || "");
  const client = await prisma.client.findFirst({
    where: { id: clientId, organizationId: org.id },
  });
  if (!client || !eventDate) throw new Error("Cliente e data obrigatórios");

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);
  const limits = planLimits(org.plan);
  const partiesThisMonth = await prisma.party.count({
    where: { organizationId: org.id, createdAt: { gte: startOfMonth } },
  });
  if (partiesThisMonth >= limits.partiesPerMonth) {
    throw new Error(`Limite mensal de festas do plano ${limits.label}.`);
  }

  await prisma.party.create({
    data: {
      organizationId: org.id,
      clientId,
      title: title || `Festa ${client.name}`,
      eventDate: new Date(eventDate),
      notes,
    },
  });
  revalidatePath("/app/parties");
  revalidatePath("/app/dashboard");
}

export async function assignItemAction(formData: FormData) {
  const { org } = await requireOrgAccess();
  const partyId = String(formData.get("partyId") || "");
  const objectId = String(formData.get("objectId") || "");
  const party = await prisma.party.findFirst({
    where: { id: partyId, organizationId: org.id },
    include: { assignments: true },
  });
  const obj = await prisma.rentalObject.findFirst({
    where: { id: objectId, organizationId: org.id },
  });
  if (!party || !obj) throw new Error("Festa ou objeto inválido");

  const available = await findAvailableItems({
    objectId,
    eventDate: party.eventDate,
    eventEnd: party.eventEnd,
    excludePartyId: party.id,
  });
  if (available.length === 0) throw new Error("Nenhum item disponível nessa data.");

  const item = available[0];
  await prisma.$transaction(async (tx) => {
    await tx.itemAssignment.create({
      data: {
        itemId: item.id,
        partyId: party.id,
        status: "RESERVED",
        unitPriceCents: obj.rentPriceCents,
      },
    });
    await tx.inventoryItem.update({
      where: { id: item.id },
      data: { status: "IN_USE" },
    });
  });
  await refreshPartyTotal(party.id);
  revalidatePath(`/app/parties/${party.id}`);
  revalidatePath("/app/inventory");
}

export async function updateAssignmentStatusAction(formData: FormData) {
  const { org } = await requireOrgAccess();
  const id = String(formData.get("id") || "");
  const status = String(formData.get("status") || "") as
    | "RESERVED"
    | "DELIVERED"
    | "RETURNED"
    | "CANCELED";
  const assignment = await prisma.itemAssignment.findFirst({
    where: { id, party: { organizationId: org.id } },
  });
  if (!assignment) throw new Error("Assignment inválido");

  await prisma.$transaction(async (tx) => {
    await tx.itemAssignment.update({ where: { id }, data: { status } });
    if (status === "RETURNED" || status === "CANCELED") {
      await tx.inventoryItem.update({
        where: { id: assignment.itemId },
        data: { status: "AVAILABLE" },
      });
    }
    if (status === "DELIVERED" || status === "RESERVED") {
      await tx.inventoryItem.update({
        where: { id: assignment.itemId },
        data: { status: "IN_USE" },
      });
    }
  });
  await refreshPartyTotal(assignment.partyId);
  revalidatePath(`/app/parties/${assignment.partyId}`);
  revalidatePath("/app/inventory");
}

export async function createMaintenanceAction(formData: FormData) {
  const { session, org } = await requireOrgAccess();
  const itemId = String(formData.get("itemId") || "");
  const description = String(formData.get("description") || "").trim();
  const type = String(formData.get("type") || "OTHER") as
    | "DAMAGE"
    | "CLEANING"
    | "MISSING_PART"
    | "OTHER";
  const item = await prisma.inventoryItem.findFirst({
    where: { id: itemId, object: { organizationId: org.id } },
  });
  if (!item || !description) throw new Error("Dados inválidos");

  await prisma.$transaction(async (tx) => {
    await tx.maintenanceLog.create({
      data: {
        itemId,
        description,
        type,
        status: "PENDING",
        createdById: session.user.id,
      },
    });
    await tx.inventoryItem.update({
      where: { id: itemId },
      data: { status: "UNDER_MAINTENANCE" },
    });
  });
  revalidatePath("/app/maintenance");
  revalidatePath("/app/inventory");
}

export async function completeMaintenanceAction(id: string) {
  const { org } = await requireRole(["OWNER", "MANAGER"]);
  const log = await prisma.maintenanceLog.findFirst({
    where: { id, item: { object: { organizationId: org.id } } },
  });
  if (!log) throw new Error("Log inválido");
  await prisma.$transaction(async (tx) => {
    await tx.maintenanceLog.update({
      where: { id },
      data: { status: "COMPLETED", resolvedAt: new Date() },
    });
    await tx.inventoryItem.update({
      where: { id: log.itemId },
      data: { status: "AVAILABLE" },
    });
  });
  revalidatePath("/app/maintenance");
  revalidatePath("/app/inventory");
}

export async function recordPartyPaymentAction(formData: FormData) {
  const { session, org } = await requireOrgAccess();
  const partyId = String(formData.get("partyId") || "");
  const amount = String(formData.get("amount") || "0");
  const method = String(formData.get("method") || "PIX") as "CASH" | "PIX" | "CARD";
  const note = String(formData.get("note") || "");
  const party = await prisma.party.findFirst({
    where: { id: partyId, organizationId: org.id },
  });
  if (!party) throw new Error("Festa inválida");
  const amountCents = parseMoneyToCents(amount);
  if (amountCents <= 0) throw new Error("Valor inválido");

  await prisma.partyPayment.create({
    data: {
      partyId,
      amountCents,
      method,
      note,
      recordedById: session.user.id,
    },
  });
  await refreshPartyTotal(partyId);
  revalidatePath(`/app/parties/${partyId}`);
  revalidatePath("/app/dashboard");
}
