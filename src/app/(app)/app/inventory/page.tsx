import { itemStatusLabel } from "@/lib/labels";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/db";
import { createInventoryItemAction } from "@/actions/domain";

export default async function InventoryPage() {
  const { org } = await requireOrgAccess();
  const [items, objects] = await Promise.all([
    prisma.inventoryItem.findMany({
      where: { object: { organizationId: org.id } },
      include: { object: true },
      orderBy: [{ status: "asc" }, { identifier: "asc" }],
    }),
    prisma.rentalObject.findMany({
      where: { organizationId: org.id },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-8">
      <h1 className="font-display text-3xl">Estoque físico</h1>
      <p className="text-sm text-muted">
        Foto da unidade é opcional — se vazia, a vitrine usa a foto do tipo no catálogo.
      </p>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-border text-muted">
            <tr>
              <th className="px-4 py-3">Foto</th>
              <th className="px-4 py-3">Código</th>
              <th className="px-4 py-3">Tipo</th>
              <th className="px-4 py-3">Situação</th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => {
              const img = i.imageUrl || i.object.imageUrl;
              return (
                <tr key={i.id} className="border-b border-border/60">
                  <td className="px-4 py-3">
                    {img ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={img} alt="" className="h-12 w-12 rounded-lg object-cover" />
                    ) : (
                      <div className="h-12 w-12 rounded-lg bg-background" />
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{i.identifier}</td>
                  <td className="px-4 py-3">{i.object.name}</td>
                  <td className="px-4 py-3">{itemStatusLabel[i.status]}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <form
        action={createInventoryItemAction}
        encType="multipart/form-data"
        className="grid max-w-md gap-3 rounded-2xl border border-border bg-card p-5"
      >
        <h2 className="font-display text-xl">Nova unidade</h2>
        <select name="objectId" required className="rounded-xl border px-3 py-2 text-sm" defaultValue="">
          <option value="" disabled>
            Tipo do catálogo
          </option>
          {objects.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
        <input
          name="identifier"
          required
          placeholder="Identificador (ex MESA-01)"
          className="rounded-xl border px-3 py-2 text-sm"
        />
        <label className="text-sm text-muted">
          Foto da unidade (opcional)
          <input
            name="image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="mt-1 block w-full text-sm"
          />
        </label>
        <button type="submit" className="rounded-xl bg-brand px-4 py-2 text-sm text-white">
          Adicionar
        </button>
      </form>
    </div>
  );
}
