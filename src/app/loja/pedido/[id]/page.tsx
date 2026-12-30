import { paymentStatusLabel } from "@/lib/labels";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getStorefrontOrganization } from "@/lib/storefront";
import { formatBRL } from "@/lib/money";

export default async function PedidoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ paid?: string; canceled?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const org = await getStorefrontOrganization();
  const party = await prisma.party.findFirst({
    where: { id, organizationId: org.id },
    include: {
      client: true,
      assignments: { include: { item: { include: { object: true } } } },
      payments: true,
    },
  });
  if (!party) notFound();

  const paid = party.payments.reduce((s, p) => s + p.amountCents, 0);

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-lg px-4 py-12">
        <Link href="/loja" className="text-sm text-muted">
          ← Voltar à loja
        </Link>
        <h1 className="mt-4 font-display text-3xl">Pedido recebido</h1>
        {sp.paid && (
          <p className="mt-3 rounded-xl bg-ok/10 px-4 py-3 text-sm text-ok">
            Pagamento confirmado.
          </p>
        )}
        {sp.canceled && (
          <p className="mt-3 rounded-xl bg-accent/10 px-4 py-3 text-sm text-accent">
            Pagamento cancelado. A reserva continua e a locadora pode cobrar depois.
          </p>
        )}
        <div className="mt-6 rounded-2xl border border-border bg-card p-5 text-sm">
          <p>
            <strong>{party.client.name}</strong> · {party.client.phone}
          </p>
          <p className="text-muted">
            Evento: {party.eventDate.toLocaleString("pt-BR")}
          </p>
          <p className="mt-3">
            Total {formatBRL(party.totalCents)} · Pago {formatBRL(paid)} ·{" "}
            {paymentStatusLabel[party.paymentStatus]}
          </p>
          <ul className="mt-4 space-y-2">
            {party.assignments.map((a) => (
              <li key={a.id} className="flex justify-between gap-2">
                <span>
                  {a.item.object.name} ({a.item.identifier})
                </span>
                <span>{formatBRL(a.unitPriceCents)}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-6 text-sm text-muted">
          A locadora já recebeu o seu pedido e vai entrar em contato.
        </p>
      </div>
    </div>
  );
}
