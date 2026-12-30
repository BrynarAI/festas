import { Brand } from "@/components/brand";
import Link from "next/link";
import { logoutAction } from "@/actions/auth";
import type { MembershipRole } from "@/generated/prisma/client";

const links: { href: string; label: string; roles: MembershipRole[] }[] = [
  { href: "/app/dashboard", label: "Dashboard", roles: ["OWNER", "MANAGER", "STAFF"] },
  { href: "/app/parties", label: "Festas", roles: ["OWNER", "MANAGER", "STAFF"] },
  { href: "/app/clients", label: "Clientes", roles: ["OWNER", "MANAGER", "STAFF"] },
  { href: "/app/catalog", label: "Catálogo", roles: ["OWNER", "MANAGER"] },
  { href: "/app/inventory", label: "Estoque", roles: ["OWNER", "MANAGER", "STAFF"] },
  { href: "/app/maintenance", label: "Manutenção", roles: ["OWNER", "MANAGER", "STAFF"] },
  { href: "/app/team", label: "Equipe", roles: ["OWNER", "MANAGER"] },
  { href: "/billing", label: "Assinatura", roles: ["OWNER"] },
];

export function AppShell({
  children,
  role,
  orgName,
  banner,
}: {
  children: React.ReactNode;
  role: MembershipRole;
  orgName: string;
  banner?: React.ReactNode;
}) {
  const nav = links.filter((l) => l.roles.includes(role));
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-b border-border bg-brand-dark text-white lg:border-b-0">
        <div className="px-5 py-6">
          <Link href="/app/dashboard" className="font-display text-2xl tracking-tight">
            <Brand />
          </Link>
          <p className="mt-1 truncate text-sm text-white/70">{orgName}</p>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-4 lg:flex-col">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap rounded-lg px-3 py-2 text-sm text-white/90 hover:bg-white/10"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <form action={logoutAction} className="hidden px-5 pb-6 lg:block">
          <button type="submit" className="text-sm text-white/60 hover:text-white">
            Sair
          </button>
        </form>
      </aside>
      <div className="flex min-h-screen flex-col">
        <header className="flex items-center justify-between border-b border-border bg-card px-4 py-3 sm:px-6">
          <span className="text-sm text-muted">Locadora de festa</span>
          <form action={logoutAction} className="lg:hidden">
            <button type="submit" className="text-sm text-muted">
              Sair
            </button>
          </form>
        </header>
        {banner}
        <main className="flex-1 px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
