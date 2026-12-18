import type { Metadata } from "next";
import { LoginForm } from "@/modules/auth/login-form";

export const metadata: Metadata = {
  title: "Account",
  description: "Manage your Velora Store customer account, orders, and addresses.",
};

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const { mode } = await searchParams;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col px-4 py-10 sm:px-6 sm:py-14">
      <LoginForm initialMode={mode === "register" ? "register" : "login"} />
    </div>
  );
}
