import { hasStripeConfig } from "@/lib/env";
import { Brand } from "@/components/brand";
import Link from "next/link";
import { getStorefrontOrganization } from "@/lib/storefront";
import { prisma } from "@/lib/db";
import { findAvailableItems } from "@/lib/availability";
import { StorefrontShop } from "@/components/storefront-shop";
import { addDays, startOfDay } from "date-fns";

export const dynamic = "force-dynamic";

export default async function LojaPage() {
  const org = await getStorefrontOrganization();
  const objects = await prisma.rentalObject.findMany({
    where: { organizationId: org.id, active: true },
    include: { items: true },
    orderBy: { name: "asc" },
  });

  // Disponibilidade “hoje + 7 dias” como preview; o pedido usa a data escolhida no form
  const previewDate = startOfDay(addDays(new Date(), 7));

  const products = await Promise.all(
    objects.map(async (o) => {
      const available = await findAvailableItems({
        objectId: o.id,
        eventDate: previewDate,
      });
      const cover =
        o.imageUrl ||
        o.items.find((i) => i.imageUrl)?.imageUrl ||
        null;
      return {
        id: o.id,
        name: o.name,
        description: o.description,
        rentPriceCents: o.rentPriceCents,
        imageUrl: cover,
        availableCount: available.length,
      };
    }),
  );

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <Link href="/" className="font-display text-2xl text-brand-dark">
            <Brand />
          </Link>
          <Link href="/login" className="text-sm text-muted">
            Área da locadora
          </Link>
        </div>
      </div>
      <StorefrontShop orgName={org.name} products={products} payOnline={hasStripeConfig()} />
    </div>
  );
}
