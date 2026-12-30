import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.AUTH_URL ?? "https://festanaagenda.jezreel.dev"),
  title: "Festa na Agenda — sistema para locadora de festa",
  alternates: { canonical: "/" },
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
