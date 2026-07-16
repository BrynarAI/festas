"use client";

import { useMemo, useState, useTransition } from "react";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { placeStorefrontOrder } from "@/actions/storefront";
import { formatBRL } from "@/lib/money";

export type StoreProduct = {
  id: string;
  name: string;
  description: string;
  rentPriceCents: number;
  imageUrl: string | null;
  availableCount: number;
};

export function StorefrontShop({
  orgName,
  products,
}: {
  orgName: string;
  products: StoreProduct[];
}) {
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const chosen = useMemo(
    () => products.filter((p) => selected[p.id]),
    [products, selected],
  );
  const total = chosen.reduce((s, p) => s + p.rentPriceCents, 0);

  function toggle(id: string) {
    setSelected((s) => ({ ...s, [id]: !s[id] }));
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <header className="mb-10">
        <p className="text-sm uppercase tracking-wide text-muted">Loja</p>
        <h1 className="font-display text-4xl text-brand-dark">{orgName}</h1>
        <p className="mt-2 max-w-xl text-muted">
          Escolha a data da festa, selecione os itens disponíveis e finalize o pedido.
          URL fixa: <code className="text-foreground">/loja</code>
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <section className="grid gap-4 sm:grid-cols-2">
          {products.map((p) => {
            const disabled = p.availableCount <= 0;
            const on = !!selected[p.id];
            return (
              <button
                key={p.id}
                type="button"
                disabled={disabled}
                onClick={() => toggle(p.id)}
                className={`rounded-2xl border p-3 text-left transition ${
                  on ? "border-brand bg-card ring-2 ring-brand/30" : "border-border bg-card"
                } disabled:opacity-40`}
              >
                {p.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.imageUrl}
                    alt=""
                    className="mb-3 h-40 w-full rounded-xl object-cover"
                  />
                ) : (
                  <div className="mb-3 flex h-40 items-center justify-center rounded-xl bg-background text-sm text-muted">
                    Sem foto
                  </div>
                )}
                <div className="font-medium">{p.name}</div>
                <div className="text-sm text-muted line-clamp-2">{p.description}</div>
                <div className="mt-2 text-sm">
                  {formatBRL(p.rentPriceCents)} · {p.availableCount} disp.
                </div>
              </button>
            );
          })}
        </section>

        <aside className="h-fit rounded-2xl border border-border bg-card p-5 lg:sticky lg:top-4">
          <h2 className="font-display text-xl">Seu pedido</h2>
          <ul className="mt-3 space-y-1 text-sm">
            {chosen.length === 0 && <li className="text-muted">Nenhum item</li>}
            {chosen.map((p) => (
              <li key={p.id} className="flex justify-between gap-2">
                <span>{p.name}</span>
                <span>{formatBRL(p.rentPriceCents)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 border-t border-border pt-3 font-semibold">
            Total {formatBRL(total)}
          </div>

          <form
            className="mt-4 grid gap-3"
            action={(fd) => {
              setError(null);
              start(async () => {
                try {
                  await placeStorefrontOrder(fd);
                } catch (e) {
                  if (isRedirectError(e)) throw e;
                  setError(e instanceof Error ? e.message : "Erro no pedido");
                }
              });
            }}
          >
            {chosen.map((p) => (
              <input key={p.id} type="hidden" name="objectId" value={p.id} />
            ))}
            <input
              name="eventDate"
              type="datetime-local"
              required
              className="rounded-xl border px-3 py-2 text-sm"
            />
            <input
              name="name"
              required
              placeholder="Seu nome"
              className="rounded-xl border px-3 py-2 text-sm"
            />
            <input
              name="phone"
              required
              placeholder="Telefone / WhatsApp"
              className="rounded-xl border px-3 py-2 text-sm"
            />
            <input
              name="email"
              type="email"
              placeholder="E-mail (para recibimento Stripe)"
              className="rounded-xl border px-3 py-2 text-sm"
            />
            <textarea
              name="notes"
              placeholder="Observações"
              className="rounded-xl border px-3 py-2 text-sm"
            />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="payOnline" value="1" defaultChecked />
              Pagar agora com Stripe (se configurado)
            </label>
            {error && <p className="text-sm text-danger">{error}</p>}
            <button
              type="submit"
              disabled={pending || chosen.length === 0}
              className="rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
            >
              {pending ? "Enviando…" : "Confirmar pedido"}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
