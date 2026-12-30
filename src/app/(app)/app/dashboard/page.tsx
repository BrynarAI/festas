import { paymentStatusLabel } from "@/lib/labels";
import Link from "next/link";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/db";
import { formatBRL } from "@/lib/money";
import { startOfDay, addDays } from "date-fns";

export default async function DashboardPage() {
  const { org } = await requireOrgAccess();
  const today = startOfDay(new Date());
  const week = addDays(today, 7);

  const [partiesWeek, items, maintenance, unpaid] = await Promise.all([
    prisma.party.findMany({
      where: {
        organizationId: org.id,
        eventDate: { gte: today, lte: week },
      },
      include: { client: true },
      orderBy: { eventDate: "asc" },
      take: 8,
    }),
    prisma.inventoryItem.groupBy({
      by: ["status"],
      where: { object: { organizationId: org.id } },
      _count: true,
    }),
    prisma.maintenanceLog.count({
      where: {
        status: { in: ["PENDING", "IN_PROGRESS"] },
        item: { object: { organizationId: org.id } },
      },
    }),
    prisma.party.findMany({
      where: {
        organizationId: org.id,
        paymentStatus: { in: ["UNPAID", "PARTIAL"] },
      },
      take: 5,
      orderBy: { eventDate: "asc" },
      include: { client: true },
    }),
  ]);

  const statusMap = Object.fromEntries(items.map((i) => [i.status, i._count]));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl">Painel</h1>
        <p className="text-muted">{org.name}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Disponíveis" value={String(statusMap.AVAILABLE ?? 0)} />
        <Stat label="Reservados" value={String(statusMap.IN_USE ?? 0)} />
        <Stat label="Manutenção" value={String(statusMap.UNDER_MAINTENANCE ?? 0)} />
        <Stat label="Consertos pendentes" value={String(maintenance)} />
      </div>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5">
          <h2 className="font-display text-xl">Festas (7 dias)</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {partiesWeek.length === 0 && <li className="text-muted">Nenhuma</li>}
            {partiesWeek.map((p) => (
              <li key={p.id} className="flex justify-between gap-2">
                <Link href={`/app/parties/${p.id}`} className="text-brand underline">
                  {p.title || p.client.name}
                </Link>
                <span className="text-muted">
                  {p.eventDate.toLocaleDateString("pt-BR")}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <h2 className="font-display text-xl">A receber</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {unpaid.length === 0 && <li className="text-muted">Em dia</li>}
            {unpaid.map((p) => (
              <li key={p.id} className="flex justify-between gap-2">
                <Link href={`/app/parties/${p.id}`} className="underline">
                  {p.client.name}
                </Link>
                <span>
                  {formatBRL(p.totalCents)} · {paymentStatusLabel[p.paymentStatus]}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="text-sm text-muted">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
    </div>
  );
}
