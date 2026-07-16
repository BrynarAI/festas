import { prisma } from "@/lib/db";
import type { AssignmentStatus } from "@/generated/prisma/client";

const BLOCKING: AssignmentStatus[] = ["RESERVED", "DELIVERED"];

/** Item livre para a data se não houver assignment ativo em festa que sobreponha o dia. */
export async function findAvailableItems(params: {
  objectId: string;
  eventDate: Date;
  eventEnd?: Date | null;
  excludePartyId?: string;
}) {
  const start = params.eventDate;
  const end = params.eventEnd ?? params.eventDate;

  const items = await prisma.inventoryItem.findMany({
    where: {
      objectId: params.objectId,
      status: { in: ["AVAILABLE", "IN_USE"] },
    },
    include: {
      assignments: {
        where: {
          status: { in: BLOCKING },
          ...(params.excludePartyId
            ? { partyId: { not: params.excludePartyId } }
            : {}),
          party: {
            AND: [{ eventDate: { lte: end } }, { OR: [{ eventEnd: null }, { eventEnd: { gte: start } }] }],
          },
        },
      },
    },
  });

  return items.filter((i) => i.assignments.length === 0 && i.status !== "UNDER_MAINTENANCE");
}

export async function refreshPartyTotal(partyId: string) {
  const assignments = await prisma.itemAssignment.findMany({
    where: { partyId, status: { not: "CANCELED" } },
  });
  const totalCents = assignments.reduce((s, a) => s + a.unitPriceCents, 0);
  const payments = await prisma.partyPayment.findMany({ where: { partyId } });
  const paid = payments.reduce((s, p) => s + p.amountCents, 0);
  let paymentStatus: "UNPAID" | "PARTIAL" | "PAID" = "UNPAID";
  if (totalCents > 0 && paid >= totalCents) paymentStatus = "PAID";
  else if (paid > 0) paymentStatus = "PARTIAL";

  return prisma.party.update({
    where: { id: partyId },
    data: { totalCents, paymentStatus },
  });
}
