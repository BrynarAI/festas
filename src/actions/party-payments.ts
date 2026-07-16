"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireOrgAccess } from "@/lib/session";
import { getStripe } from "@/lib/stripe";
import { hasStripeConfig } from "@/lib/env";
import { refreshPartyTotal } from "@/lib/availability";

/** Checkout Stripe one-time para o cliente pagar o aluguel da festa. */
export async function createPartyStripeCheckout(partyId: string) {
  const { org } = await requireOrgAccess();
  if (!hasStripeConfig()) {
    throw new Error("Configure Stripe no .env para cobrar o cliente online.");
  }

  const party = await prisma.party.findFirst({
    where: { id: partyId, organizationId: org.id },
    include: { client: true, payments: true },
  });
  if (!party) throw new Error("Festa não encontrada");

  const paid = party.payments.reduce((s, p) => s + p.amountCents, 0);
  const due = Math.max(0, party.totalCents - paid);
  if (due <= 0) throw new Error("Nada a cobrar — festa já quitada.");

  const stripe = getStripe();
  const origin =
    (await headers()).get("origin") || process.env.AUTH_URL || "http://localhost:3000";

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: party.client.email || undefined,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "brl",
          unit_amount: due,
          product_data: {
            name: `Aluguel — ${party.title || "Festa"}`,
            description: `Cliente: ${party.client.name} · ${party.eventDate.toLocaleDateString("pt-BR")}`,
          },
        },
      },
    ],
    success_url: `${origin}/app/parties/${party.id}?paid=1`,
    cancel_url: `${origin}/app/parties/${party.id}?canceled=1`,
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

  if (!session.url) throw new Error("Falha ao criar Checkout da festa");
  redirect(session.url);
}

export async function markPartyPaidFromStripe(params: {
  partyId: string;
  amountCents: number;
  stripePaymentId?: string | null;
}) {
  await prisma.partyPayment.create({
    data: {
      partyId: params.partyId,
      amountCents: params.amountCents,
      method: "STRIPE",
      note: "Pagamento online Stripe",
      stripePaymentId: params.stripePaymentId || undefined,
    },
  });
  await refreshPartyTotal(params.partyId);
}
