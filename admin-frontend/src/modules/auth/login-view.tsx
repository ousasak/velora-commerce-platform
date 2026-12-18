"use client";

import Image from "next/image";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { LanguageSelector } from "@/components/layout/language-selector";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { FormField, NoticeAlert } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useText } from "@/lib/i18n";
import { useAuthStore } from "@/stores/auth-store";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginView() {
  const t = useText();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });


  useEffect(() => {
    if (user) {
      router.replace("/dashboard");
    }
  }, [user, router]);

  async function onSubmit(values: LoginFormValues) {
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        credentials: "include",
        body: JSON.stringify(values),
      });

      const payload = await response.json();

      if (!response.ok || !payload.success) {
        const message =
          payload?.errors?.email?.[0] ??
          payload?.message ??
          "Unable to sign in with these credentials.";
        setError("root", { message });
        return;
      }

      setUser(payload.data.user);
      router.replace("/dashboard");
    } catch {
      setError("root", { message: "Unable to reach the authentication server." });
    }
  }

  if (user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">{t("Redirecting to dashboard...")}</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <div className="flex items-center justify-end gap-2 px-4 pt-4 sm:px-6">
        <ThemeToggle />
        <LanguageSelector />
      </div>

      <main className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-[420px] space-y-6">
          <div className="flex justify-start">
            <Image
              src="/assets/logo/logo-full.png?v=4"
              alt="Velora Store"
              width={166}
              height={56}
              priority
              unoptimized
              className="h-14 w-auto object-contain"
            />
          </div>

          <div className="text-center">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-[26px]">
              {t("Admin sign in")}
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {t("Sign in to your staff account")}
            </p>
          </div>

          <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
            <FormField
              label="Email"
              htmlFor="email"
              error={errors.email?.message}
            >
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                className="h-10"
                aria-invalid={Boolean(errors.email)}
                {...register("email")}
              />
            </FormField>

            <FormField
              label="Password"
              htmlFor="password"
              error={errors.password?.message}
            >
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                className="h-10"
                aria-invalid={Boolean(errors.password)}
                {...register("password")}
              />
            </FormField>

            <NoticeAlert
              variant="destructive"
              message={errors.root?.message}
            />

            <Button
              type="submit"
              size="lg"
              disabled={isSubmitting}
              className="w-full font-medium"
            >
              {isSubmitting ? t("Signing in...") : t("Sign in")}
            </Button>
          </form>
        </div>
      </main>

      <footer className="flex justify-center px-4 pb-6 text-xs text-muted-foreground">
        Velora Store · {t("Admin portal")}
      </footer>
    </div>
  );
}
