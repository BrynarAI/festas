import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      organizationId: string;
      role: "OWNER" | "MANAGER" | "STAFF";
    };
  }
  interface User {
    organizationId: string;
    role: "OWNER" | "MANAGER" | "STAFF";
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    organizationId?: string;
    role?: string;
  }
}
