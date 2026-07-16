import type { Organization, Plan, SubscriptionStatus } from "@/generated/prisma/client";

const PLAN_LIMITS: Record<
  Plan,
  { partiesPerMonth: number; items: number; members: number; label: string; priceLabel: string }
> = {
  NONE: { partiesPerMonth: 20, items: 50, members: 3, label: "Trial", priceLabel: "Grátis" },
  ESSENCIAL: { partiesPerMonth: 80, items: 200, members: 5, label: "Essencial", priceLabel: "R$ 129/mês" },
  PROFISSIONAL: { partiesPerMonth: 500, items: 2000, members: 30, label: "Profissional", priceLabel: "R$ 249/mês" },
};

export function planLimits(plan: Plan) {
  return PLAN_LIMITS[plan];
}

export function isTrialActive(org: Pick<Organization, "trialEndsAt">): boolean {
  return org.trialEndsAt.getTime() > Date.now();
}

export function canAccessApp(
  org: Pick<Organization, "trialEndsAt" | "subscriptionStatus" | "plan">,
): boolean {
  const status = org.subscriptionStatus as SubscriptionStatus;
  if (status === "ACTIVE" || status === "TRIALING" || status === "PAST_DUE") return true;
  if (status === "NONE" || status === "CANCELED") return isTrialActive(org);
  return isTrialActive(org);
}

export function trialDaysLeft(org: Pick<Organization, "trialEndsAt">): number {
  return Math.max(0, Math.ceil((org.trialEndsAt.getTime() - Date.now()) / 86400000));
}

export type AccessReason = "ok" | "trial_expired" | "subscription_canceled" | "no_access";

export function accessReason(
  org: Pick<Organization, "trialEndsAt" | "subscriptionStatus" | "plan">,
): AccessReason {
  if (canAccessApp(org)) return "ok";
  if (org.subscriptionStatus === "CANCELED") return "subscription_canceled";
  if (!isTrialActive(org)) return "trial_expired";
  return "no_access";
}
