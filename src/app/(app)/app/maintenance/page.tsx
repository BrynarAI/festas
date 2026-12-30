import { maintenanceStatusLabel, maintenanceTypeLabel } from "@/lib/labels";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/db";
import {
  createMaintenanceAction,
  completeMaintenanceAction,
} from "@/actions/domain";

export default async function MaintenancePage() {
  const { org } = await requireOrgAccess();
  const [logs, items] = await Promise.all([
    prisma.maintenanceLog.findMany({
      where: { item: { object: { organizationId: org.id } } },
      include: { item: { include: { object: true } }, createdBy: true },
      orderBy: { loggedAt: "desc" },
      take: 50,
    }),
    prisma.inventoryItem.findMany({
      where: { object: { organizationId: org.id } },
      include: { object: true },
      orderBy: { identifier: "asc" },
    }),
  ]);

  return (
    <div className="space-y-8">
      <h1 className="font-display text-3xl">Manutenção</h1>
      <ul className="space-y-2">
        {logs.map((l) => (
          <li
            key={l.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm"
          >
            <div>
              <div className="font-medium">
                {l.item.object.name} · {l.item.identifier}
              </div>
              <div className="text-muted">
                {maintenanceTypeLabel[l.type]} · {maintenanceStatusLabel[l.status]} · {l.description}
              </div>
            </div>
            {l.status !== "COMPLETED" && (
              <form
                action={async () => {
                  "use server";
                  await completeMaintenanceAction(l.id);
                }}
              >
                <button type="submit" className="text-ok">
                  Concluir
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
      <form action={createMaintenanceAction} className="grid max-w-md gap-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="font-display text-xl">Registrar problema</h2>
        <select name="itemId" required className="rounded-xl border px-3 py-2 text-sm" defaultValue="">
          <option value="" disabled>
            Item
          </option>
          {items.map((i) => (
            <option key={i.id} value={i.id}>
              {i.object.name} · {i.identifier}
            </option>
          ))}
        </select>
        <select name="type" className="rounded-xl border px-3 py-2 text-sm" defaultValue="DAMAGE">
          <option value="DAMAGE">Dano</option>
          <option value="CLEANING">Limpeza</option>
          <option value="MISSING_PART">Peça faltando</option>
          <option value="OTHER">Outro</option>
        </select>
        <textarea name="description" required placeholder="Descrição" className="rounded-xl border px-3 py-2 text-sm" />
        <button type="submit" className="rounded-xl bg-brand px-4 py-2 text-sm text-white">
          Registrar
        </button>
      </form>
    </div>
  );
}
