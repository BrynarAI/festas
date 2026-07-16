import { prisma } from "@/lib/db";
import { getEnv } from "@/lib/env";

/** Uma loja na vitrine: slug fixo via env ou primeira organização. */
export async function getStorefrontOrganization() {
  const slug = getEnv().STOREFRONT_ORG_SLUG?.trim();
  if (slug) {
    const org = await prisma.organization.findUnique({ where: { slug } });
    if (!org) throw new Error(`STOREFRONT_ORG_SLUG="${slug}" não encontrado.`);
    return org;
  }
  const org = await prisma.organization.findFirst({ orderBy: { createdAt: "asc" } });
  if (!org) throw new Error("Nenhuma organização para a vitrine /loja.");
  return org;
}
