import { paymentStatusLabel } from "@/lib/labels";
import Link from "next/link";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/db";
import { createPartyAction } from "@/actions/domain";
import { formatBRL } from "@/lib/money";

export default async function PartiesPage() {
  const { org } = await requireOrgAccess();
  const [parties, clients] = await Promise.all([
    prisma.party.findMany({
      where: { organizationId: org.id },
      include: { client: true, _count: { select: { assignments: true } } },
      orderBy: { eventDate: "desc" },
    }),
    prisma.client.findMany({
      where: { organizationId: org.id },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-8">
      <h1 className="font-display text-3xl">Festas</h1>
      <ul className="space-y-2">
        {parties.map((p) => (
          <li key={p.id}>
            <Link
              href={`/app/parties/${p.id}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 hover:border-brand"
            >
              <div>
                <div className="font-medium">{p.title || p.client.name}</div>
                <div className="text-sm text-muted">
                  {p.client.name} · {p.eventDate.toLocaleDateString("pt-BR")} ·{" "}
                  {p._count.assignments} itens
                </div>
              </div>
              <div className="text-sm">
                {formatBRL(p.totalCents)} · {paymentStatusLabel[p.paymentStatus]}
              </div>
            </Link>
          </li>
        ))}
      </ul>
      <form action={createPartyAction} className="grid max-w-md gap-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="font-display text-xl">Nova festa</h2>
        <select name="clientId" required className="rounded-xl border px-3 py-2 text-sm" defaultValue="">
          <option value="" disabled>
            Cliente
          </option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input name="title" placeholder="Título (opcional)" className="rounded-xl border px-3 py-2 text-sm" />
        <input name="eventDate" type="datetime-local" required className="rounded-xl border px-3 py-2 text-sm" />
        <textarea name="notes" placeholder="Observações" className="rounded-xl border px-3 py-2 text-sm" />
        <button type="submit" className="rounded-xl bg-brand px-4 py-2 text-sm text-white">
          Criar
        </button>
      </form>
    </div>
  );
}
