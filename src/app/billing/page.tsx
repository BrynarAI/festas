import { Brand } from "@/components/brand";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import {
  canAccessApp,
  trialDaysLeft,
  planLimits,
  accessReason,
} from "@/lib/billing";
import { createCheckoutSession, createPortalSession } from "@/actions/billing";
import { hasStripeConfig } from "@/lib/env";
import { logoutAction } from "@/actions/auth";

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; canceled?: string }>;
}) {
  const session = await requireSession();
  const sp = await searchParams;
  const org = await prisma.organization.findUniqueOrThrow({
    where: { id: session.user.organizationId },
  });
  const stripeOk = hasStripeConfig();
  const limits = planLimits(org.plan);
  const days = trialDaysLeft(org);
  const ok = canAccessApp(org);
  const reason = accessReason(org);

  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center justify-between border-b border-border bg-card px-4 py-4 sm:px-8">
        <Link href={ok ? "/app/dashboard" : "/"} className="font-display text-2xl text-brand-dark">
          <Brand />
        </Link>
        <div className="flex gap-4 text-sm">
          {ok && (
            <Link href="/app/dashboard" className="text-brand">
              App
            </Link>
          )}
          <form action={logoutAction}>
            <button type="submit" className="text-muted">
              Sair
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="font-display text-4xl">Assinatura SaaS</h1>
        <p className="mt-2 text-muted">
          {org.name} · {org.subscriptionStatus} · {limits.label}
          {(org.subscriptionStatus === "TRIALING" || org.subscriptionStatus === "NONE") &&
            days > 0 &&
            ` · trial ${days}d`}
        </p>
        {sp.success && (
          <p className="mt-4 rounded-xl bg-ok/10 px-4 py-3 text-sm text-ok">
            Assinatura confirmada (aguarde webhook).
          </p>
        )}
        {!ok && (
          <p className="mt-4 rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">
            {reason === "trial_expired"
              ? "Trial expirado. Escolha um plano."
              : "Assinatura inativa."}
          </p>
        )}
        {!stripeOk && (
          <p className="mt-4 rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted">
            Stripe placeholder — configure STRIPE_* no .env.
          </p>
        )}
        {session.user.role === "OWNER" && (
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <form
              action={async () => {
                "use server";
                await createCheckoutSession("ESSENCIAL");
              }}
            >
              <button
                type="submit"
                disabled={!stripeOk}
                className="w-full rounded-2xl border border-border bg-card p-5 text-left disabled:opacity-50"
              >
                <div className="font-display text-xl">Essencial</div>
                <div className="mt-1 text-2xl font-semibold">R$ 129/mês</div>
              </button>
            </form>
            <form
              action={async () => {
                "use server";
                await createCheckoutSession("PROFISSIONAL");
              }}
            >
              <button
                type="submit"
                disabled={!stripeOk}
                className="w-full rounded-2xl border border-accent bg-card p-5 text-left disabled:opacity-50"
              >
                <div className="font-display text-xl">Profissional</div>
                <div className="mt-1 text-2xl font-semibold">R$ 249/mês</div>
              </button>
            </form>
          </div>
        )}
        {session.user.role === "OWNER" && org.stripeCustomerId && stripeOk && (
          <form
            className="mt-6"
            action={async () => {
              "use server";
              await createPortalSession();
            }}
          >
            <button type="submit" className="rounded-xl border border-border px-4 py-2 text-sm">
              Portal Stripe
            </button>
          </form>
        )}
        <p className="mt-8 text-sm text-muted">
          Separado: na festa você gera Checkout one-time para o cliente pagar o aluguel.
        </p>
      </main>
    </div>
  );
}
