import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/db";
import { createClientAction } from "@/actions/domain";

export default async function ClientsPage() {
  const { org } = await requireOrgAccess();
  const clients = await prisma.client.findMany({
    where: { organizationId: org.id },
    orderBy: { name: "asc" },
  });

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl">Clientes</h1>
      <ul className="space-y-2">
        {clients.map((c) => (
          <li key={c.id} className="rounded-xl border border-border bg-card px-4 py-3">
            <div className="font-medium">{c.name}</div>
            <div className="text-sm text-muted">
              {c.phone}
              {c.email ? ` · ${c.email}` : ""}
            </div>
          </li>
        ))}
      </ul>
      <form action={createClientAction} className="grid max-w-md gap-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="font-display text-xl">Novo cliente</h2>
        <input name="name" required placeholder="Nome" className="rounded-xl border px-3 py-2 text-sm" />
        <input name="phone" required placeholder="Telefone" className="rounded-xl border px-3 py-2 text-sm" />
        <input name="email" type="email" placeholder="E-mail (p/ Stripe)" className="rounded-xl border px-3 py-2 text-sm" />
        <button type="submit" className="rounded-xl bg-brand px-4 py-2 text-sm text-white">
          Salvar
        </button>
      </form>
    </div>
  );
}
