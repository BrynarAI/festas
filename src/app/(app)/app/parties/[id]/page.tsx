import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/db";
import { formatBRL } from "@/lib/money";
import {
  assignItemAction,
  updateAssignmentStatusAction,
  recordPartyPaymentAction,
} from "@/actions/domain";
import { createPartyStripeCheckout } from "@/actions/party-payments";
import { hasStripeConfig } from "@/lib/env";

export default async function PartyDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ paid?: string; canceled?: string }>;
}) {
  const { org } = await requireOrgAccess();
  const { id } = await params;
  const sp = await searchParams;

  const party = await prisma.party.findFirst({
    where: { id, organizationId: org.id },
    include: {
      client: true,
      assignments: {
        include: { item: { include: { object: true } } },
        orderBy: { createdAt: "asc" },
      },
      payments: { orderBy: { receivedAt: "desc" } },
    },
  });
  if (!party) notFound();

  const objects = await prisma.rentalObject.findMany({
    where: { organizationId: org.id, active: true },
    orderBy: { name: "asc" },
  });
  const paid = party.payments.reduce((s, p) => s + p.amountCents, 0);
  const due = Math.max(0, party.totalCents - paid);
  const stripeOk = hasStripeConfig();

  return (
    <div className="space-y-8">
      <div>
        <Link href="/app/parties" className="text-sm text-muted">
          ← Festas
        </Link>
        <h1 className="mt-2 font-display text-3xl">{party.title || party.client.name}</h1>
        <p className="text-muted">
          {party.client.name} · {party.eventDate.toLocaleString("pt-BR")} ·{" "}
          {party.paymentStatus}
        </p>
      </div>

      {sp.paid && (
        <p className="rounded-xl bg-ok/10 px-4 py-3 text-sm text-ok">
          Pagamento Stripe recebido (sincronize via webhook se ainda não refletir).
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Total" value={formatBRL(party.totalCents)} />
        <Stat label="Pago" value={formatBRL(paid)} />
        <Stat label="Em aberto" value={formatBRL(due)} />
      </div>

      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="font-display text-xl">Itens reservados</h2>
        <ul className="mt-3 space-y-3 text-sm">
          {party.assignments.length === 0 && (
            <li className="text-muted">Nenhum item ainda</li>
          )}
          {party.assignments.map((a) => (
            <li
              key={a.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-2"
            >
              <div>
                <div className="font-medium">
                  {a.item.object.name} · {a.item.identifier}
                </div>
                <div className="text-muted">
                  {formatBRL(a.unitPriceCents)} · {a.status}
                </div>
              </div>
              <form action={updateAssignmentStatusAction} className="flex gap-2">
                <input type="hidden" name="id" value={a.id} />
                <select name="status" defaultValue={a.status} className="rounded border px-2 py-1 text-xs">
                  <option value="RESERVED">RESERVED</option>
                  <option value="DELIVERED">DELIVERED</option>
                  <option value="RETURNED">RETURNED</option>
                  <option value="CANCELED">CANCELED</option>
                </select>
                <button type="submit" className="rounded bg-brand px-2 py-1 text-xs text-white">
                  OK
                </button>
              </form>
            </li>
          ))}
        </ul>
        <form action={assignItemAction} className="mt-4 flex flex-wrap gap-2">
          <input type="hidden" name="partyId" value={party.id} />
          <select name="objectId" required className="rounded-xl border px-3 py-2 text-sm" defaultValue="">
            <option value="" disabled>
              Adicionar tipo disponível
            </option>
            {objects.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} ({formatBRL(o.rentPriceCents)})
              </option>
            ))}
          </select>
          <button type="submit" className="rounded-xl bg-brand px-4 py-2 text-sm text-white">
            Reservar 1 un.
          </button>
        </form>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5">
          <h2 className="font-display text-xl">Pagamentos</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {party.payments.map((p) => (
              <li key={p.id} className="flex justify-between">
                <span>
                  {p.method} · {p.receivedAt.toLocaleDateString("pt-BR")}
                </span>
                <span>{formatBRL(p.amountCents)}</span>
              </li>
            ))}
          </ul>
          <form action={recordPartyPaymentAction} className="mt-4 grid gap-2">
            <input type="hidden" name="partyId" value={party.id} />
            <input name="amount" required placeholder="Valor (ex 200,00)" className="rounded-xl border px-3 py-2 text-sm" />
            <select name="method" className="rounded-xl border px-3 py-2 text-sm" defaultValue="PIX">
              <option value="PIX">PIX</option>
              <option value="CASH">Dinheiro</option>
              <option value="CARD">Cartão</option>
            </select>
            <input name="note" placeholder="Nota" className="rounded-xl border px-3 py-2 text-sm" />
            <button type="submit" className="rounded-xl bg-brand px-4 py-2 text-sm text-white">
              Registrar pagamento
            </button>
          </form>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <h2 className="font-display text-xl">Cobrar no Stripe</h2>
          <p className="mt-2 text-sm text-muted">
            Gera Checkout one-time do valor em aberto ({formatBRL(due)}) para o
            cliente pagar o aluguel online.
          </p>
          <form
            className="mt-4"
            action={async () => {
              "use server";
              await createPartyStripeCheckout(party.id);
            }}
          >
            <button
              type="submit"
              disabled={!stripeOk || due <= 0}
              className="rounded-xl bg-brand px-4 py-2 text-sm text-white disabled:opacity-50"
            >
              Abrir Checkout do aluguel
            </button>
          </form>
          {!stripeOk && (
            <p className="mt-2 text-xs text-muted">Configure STRIPE_* no .env</p>
          )}
        </div>
      </section>

      {party.notes && (
        <p className="text-sm text-muted">Obs: {party.notes}</p>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="text-sm text-muted">{label}</div>
      <div className="mt-1 text-xl font-semibold">{value}</div>
    </div>
  );
}
