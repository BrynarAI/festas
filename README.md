# Festa na Agenda

**Gestão para locadoras de festa: catálogo, estoque, manutenção e vitrine para pedidos por data.**

[Abrir a demo](https://festanaagenda.jezreel.dev) · [Sobre o projeto](https://jezreel.dev/projetos/festas)

> Em desenvolvimento: parte dos recursos ainda é simulada ou está incompleta.

![Demonstração do Festa na Agenda](docs/demo.gif)

SaaS para **locadoras de festa** + vitrine pública em **`/loja`** (URL fixa, uma loja).

## Duas faces

| URL | Quem | Função |
|-----|------|--------|
| `/app/*` | Locadora | Admin: catálogo, estoque, festas, manutenção, equipe |
| `/loja` | Cliente final | Ecommerce de aluguel: escolher data, itens, pedido (+ Stripe) |
| `/billing` | OWNER | Assinatura SaaS do Festa na Agenda |

`STOREFRONT_ORG_SLUG` no `.env` aponta qual Organization alimenta `/loja` (ex.: `locadora-alegria`).

## Imagens

- **Catálogo (`RentalObject`)**: 1 foto (capa) — obrigatória para boa vitrine
- **Unidade (`InventoryItem`)**: 1 foto **opcional** — se vazia, usa a do tipo
- Storage: **MinIO** (S3-compatible) via `UPLOAD_DRIVER=s3`

## MinIO

```bash
docker compose up -d
# API :9000  · console :9001  · user/pass: festas / festassecret
# bucket público de leitura: festas
```

Env:

```
UPLOAD_DRIVER=s3
S3_ENDPOINT=http://127.0.0.1:9000
S3_ACCESS_KEY=festas
S3_SECRET_KEY=festassecret
S3_BUCKET=festas
S3_PUBLIC_URL=http://127.0.0.1:9000/festas
```

## Stripe (dois fluxos)

1. **SaaS** — locadora assina Essencial/Profissional em `/billing` (subscription + webhook `kind` implícito via subscription)
2. **Aluguel** — cliente em `/loja` ou admin na festa gera Checkout `mode=payment` com `metadata.kind=party_rental`

## Setup

```bash
cp .env.example .env
docker compose up -d          # MinIO
npx prisma dev --name festas -d
npx prisma db push
npm run db:seed
npm run dev
```

Demo: `dono@festanaagenda.app` / `demo1234` · vitrine: http://localhost:3000/loja
