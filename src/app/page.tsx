import { Brand } from "@/components/brand";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { demoAccount, isDemo } from "@/lib/demo";

export default async function LandingPage() {
  const session = await auth();
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 70% 50% at 15% 10%, #f3d0d8 0%, transparent 55%), radial-gradient(ellipse 50% 40% at 90% 0%, #f0e2b8 0%, transparent 45%), linear-gradient(180deg, #faf6f1 0%, #f3ebe3 100%)",
        }}
      />
      <div className="relative mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <header className="flex items-center justify-between">
          <span className="font-display text-3xl text-brand-dark"><Brand /></span>
          <div className="flex gap-3 text-sm">
            {session ? (
              <Link href="/app/dashboard" className="rounded-full bg-brand px-4 py-2 text-white">
                Abrir app
              </Link>
            ) : (
              <>
                <Link href="/login" className="rounded-full px-4 py-2">
                  Entrar
                </Link>
                <Link href={isDemo ? "/login" : "/register"} className="rounded-full bg-brand px-4 py-2 text-white">
                  {isDemo ? "Ver demonstração" : "Trial 14 dias"}
                </Link>
              </>
            )}
          </div>
        </header>

        <section className="mt-20 max-w-2xl">
          <h1 className="font-display text-5xl leading-tight text-brand-dark sm:text-6xl">
            Itens na festa. Controle na locadora.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted">
            Clientes, catálogo, unidades físicas, reservas por data, manutenção e
            cobrança — assinatura SaaS + Checkout Stripe para o cliente pagar o aluguel.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href={isDemo ? "/login" : "/register"}
              className="rounded-full bg-brand px-6 py-3 text-sm font-medium text-white"
            >
              {isDemo ? "Entrar na demonstração" : "Começar grátis"}
            </Link>
            <a href="#precos" className="rounded-full border border-border bg-card px-6 py-3 text-sm">
              Ver planos
            </a>
            <Link href="/loja" className="rounded-full border border-border bg-card px-6 py-3 text-sm">
              Ver loja
            </Link>
          </div>
          {isDemo && (
            <p className="mt-4 text-sm text-muted">
              Demonstração somente leitura: {demoAccount.email} · senha {demoAccount.password}
            </p>
          )}
        </section>

        <section className="mt-24 grid gap-6 sm:grid-cols-3">
          {[
            ["Reservas por data", "Item só entra na festa se estiver livre no calendário."],
            ["Entrega e devolução", "RESERVED → DELIVERED → RETURNED, com status do estoque."],
            ["Dois Stripes", "Assinatura da locadora + link de pagamento do aluguel."],
          ].map(([t, d]) => (
            <div key={t} className="rounded-2xl border border-border bg-card/80 p-5">
              <h2 className="font-display text-xl">{t}</h2>
              <p className="mt-2 text-sm text-muted">{d}</p>
            </div>
          ))}
        </section>

        <section id="precos" className="mt-24 pb-24">
          <h2 className="font-display text-3xl text-brand-dark">Planos</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <PlanCard
              name="Essencial"
              price="R$ 129"
              items={["Até 200 itens", "5 usuários", "80 festas/mês", "Stripe aluguel"]}
            />
            <PlanCard
              name="Profissional"
              price="R$ 249"
              highlight
              items={["Até 2000 itens", "30 usuários", "500 festas/mês", "Multi-equipe"]}
            />
          </div>
        </section>
      </div>
    </div>
  );
}

function PlanCard({
  name,
  price,
  items,
  highlight,
}: {
  name: string;
  price: string;
  items: string[];
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-6 ${
        highlight ? "border-accent bg-card" : "border-border bg-card/80"
      }`}
    >
      <h3 className="font-display text-2xl">{name}</h3>
      <p className="mt-2 text-3xl font-semibold">
        {price}
        <span className="text-base font-normal text-muted">/mês</span>
      </p>
      <ul className="mt-4 space-y-2 text-sm text-muted">
        {items.map((i) => (
          <li key={i}>• {i}</li>
        ))}
      </ul>
      <Link
        href={isDemo ? "/login" : "/register"}
        className="mt-6 inline-block rounded-full bg-brand px-5 py-2.5 text-sm text-white"
      >
        {isDemo ? "Ver demonstração" : "Trial"}
      </Link>
    </div>
  );
}
