import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Festas — aluguel de itens para eventos",
  description:
    "SaaS para locadoras de festa: clientes, estoque, reservas, manutenção e cobrança Stripe.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className="h-full">
      <body className="min-h-full antialiased">{children}</body>
    </html>
  );
}
