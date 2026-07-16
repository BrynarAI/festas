import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { createObjectAction } from "@/actions/domain";
import { formatBRL } from "@/lib/money";

export default async function CatalogPage() {
  const { org } = await requireRole(["OWNER", "MANAGER"]);
  const objects = await prisma.rentalObject.findMany({
    where: { organizationId: org.id },
    include: { _count: { select: { items: true } } },
    orderBy: { name: "asc" },
  });

  return (
    <div className="space-y-8">
      <h1 className="font-display text-3xl">Catálogo</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {objects.map((o) => (
          <div key={o.id} className="rounded-2xl border border-border bg-card p-4">
            {o.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={o.imageUrl} alt="" className="mb-3 h-32 w-full rounded-xl object-cover" />
            ) : (
              <div className="mb-3 flex h-32 items-center justify-center rounded-xl bg-background text-sm text-muted">
                Sem foto
              </div>
            )}
            <div className="font-medium">{o.name}</div>
            <div className="text-sm text-muted">
              {formatBRL(o.rentPriceCents)} · {o._count.items} un.
            </div>
          </div>
        ))}
      </div>
      <form
        action={createObjectAction}
        encType="multipart/form-data"
        className="grid max-w-md gap-3 rounded-2xl border border-border bg-card p-5"
      >
        <h2 className="font-display text-xl">Novo tipo</h2>
        <input name="name" required placeholder="Nome (ex. Mesa redonda)" className="rounded-xl border px-3 py-2 text-sm" />
        <textarea name="description" placeholder="Descrição" className="rounded-xl border px-3 py-2 text-sm" />
        <input name="rentPrice" required placeholder="Preço aluguel (ex 150,00)" className="rounded-xl border px-3 py-2 text-sm" />
        <input name="image" type="file" accept="image/jpeg,image/png,image/webp" className="text-sm" />
        <button type="submit" className="rounded-xl bg-brand px-4 py-2 text-sm text-white">
          Criar
        </button>
      </form>
    </div>
  );
}
