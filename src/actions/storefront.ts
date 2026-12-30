"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { prisma } from "@/lib/db";
import { getStorefrontOrganization } from "@/lib/storefront";
import { findAvailableItems, refreshPartyTotal } from "@/lib/availability";
import { getStripe } from "@/lib/stripe";
import { hasStripeConfig } from "@/lib/env";
import { planLimits, canAccessApp } from "@/lib/billing";

/**
 * Pedido público na vitrine /loja:
 * cria/reusa Client, Party, reserva 1 unidade por tipo, opcionalmente Checkout Stripe.
 */
export async function placeStorefrontOrder(formData: FormData) {
  const org = await getStorefrontOrganization();
  if (!canAccessApp(org)) {
    throw new Error("Loja temporariamente indisponível (assinatura).");
  }

  const name = String(formData.get("name") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  const email = String(formData.get("email") || "").trim() || null;
  const eventDate = String(formData.get("eventDate") || "");
  const notes = String(formData.get("notes") || "");
  const objectIds = formData.getAll("objectId").map(String).filter(Boolean);

  if (name.length < 2 || phone.length < 8 || !eventDate) {
    throw new Error("Nome, telefone e data da festa são obrigatórios.");
  }
  if (objectIds.length === 0) throw new Error("Selecione ao menos um item.");

  const limits = planLimits(org.plan);
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);
  const partiesThisMonth = await prisma.party.count({
    where: { organizationId: org.id, createdAt: { gte: startOfMonth } },
  });
  if (partiesThisMonth >= limits.partiesPerMonth) {
    throw new Error("Loja atingiu o limite mensal de reservas.");
  }

  const date = new Date(eventDate);

  const client = await prisma.client.create({
    data: { organizationId: org.id, name, phone, email },
  });

  const party = await prisma.party.create({
    data: {
      organizationId: org.id,
      clientId: client.id,
      title: `Pedido da loja — ${name}`,
      eventDate: date,
      notes: notes || "Pedido feito pela loja online",
    },
  });

  for (const objectId of objectIds) {
    const obj = await prisma.rentalObject.findFirst({
      where: { id: objectId, organizationId: org.id, active: true },
    });
    if (!obj) continue;
    const available = await findAvailableItems({
      objectId,
      eventDate: date,
      excludePartyId: party.id,
    });
    if (available.length === 0) {
      throw new Error(`Sem disponibilidade: ${obj.name} nesta data.`);
    }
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
  }

  await refreshPartyTotal(party.id);
  const updated = await prisma.party.findUniqueOrThrow({ where: { id: party.id } });

  const payOnline = formData.get("payOnline") === "1";
  if (payOnline && hasStripeConfig() && updated.totalCents > 0) {
    const stripe = getStripe();
    const origin =
      (await headers()).get("origin") || process.env.AUTH_URL || "http://localhost:3000";
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: email || undefined,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "brl",
            unit_amount: updated.totalCents,
            product_data: {
              name: `Aluguel — ${updated.title}`,
              description: `Evento ${date.toLocaleDateString("pt-BR")}`,
            },
          },
        },
      ],
      success_url: `${origin}/loja/pedido/${party.id}?paid=1`,
      cancel_url: `${origin}/loja/pedido/${party.id}?canceled=1`,
      metadata: {
        kind: "party_rental",
        partyId: party.id,
        organizationId: org.id,
      },
    });
    await prisma.party.update({
      where: { id: party.id },
      data: { stripeSessionId: session.id },
    });
    if (!session.url) throw new Error("Falha no Checkout");
    redirect(session.url);
  }

  redirect(`/loja/pedido/${party.id}`);
}
