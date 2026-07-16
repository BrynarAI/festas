"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { z } from "zod";
import { addDays } from "date-fns";
import { prisma } from "@/lib/db";
import { signIn, signOut } from "@/lib/auth";
import { slugify } from "@/lib/money";

export type AuthActionState = { error?: string; success?: boolean };

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  organizationName: z.string().min(2),
});

export async function registerAction(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    organizationName: formData.get("organizationName"),
  });
  if (!parsed.success) return { error: "Preencha os campos corretamente." };

  const email = parsed.data.email.toLowerCase();
  if (await prisma.user.findUnique({ where: { email } })) {
    return { error: "E-mail já cadastrado." };
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  let orgSlug = slugify(parsed.data.organizationName) || "festa";
  let i = 1;
  while (await prisma.organization.findUnique({ where: { slug: orgSlug } })) {
    orgSlug = `${slugify(parsed.data.organizationName)}-${i++}`;
  }

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { name: parsed.data.name, email, passwordHash },
    });
    const org = await tx.organization.create({
      data: {
        name: parsed.data.organizationName,
        slug: orgSlug,
        trialEndsAt: addDays(new Date(), 14),
        plan: "NONE",
        subscriptionStatus: "TRIALING",
      },
    });
    await tx.membership.create({
      data: { userId: user.id, organizationId: org.id, role: "OWNER" },
    });
  });

  try {
    await signIn("credentials", {
      email,
      password: parsed.data.password,
      redirectTo: "/app/dashboard",
    });
  } catch (e) {
    if (e instanceof AuthError) return { error: "Conta criada; falha no login." };
    throw e;
  }
  return { success: true };
}

export async function loginAction(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = String(formData.get("email") || "").toLowerCase();
  const password = String(formData.get("password") || "");
  const callbackUrl = String(formData.get("callbackUrl") || "/app/dashboard");
  if (!email || password.length < 6) return { error: "Credenciais inválidas." };
  try {
    await signIn("credentials", { email, password, redirectTo: callbackUrl });
  } catch (e) {
    if (e instanceof AuthError) return { error: "E-mail ou senha incorretos." };
    throw e;
  }
  return { success: true };
}

export async function logoutAction() {
  await signOut({ redirectTo: "/" });
}
