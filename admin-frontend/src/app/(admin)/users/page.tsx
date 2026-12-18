import type { Metadata } from "next";
import { Suspense } from "react";
import { UsersManager } from "@/modules/users/users-manager";

export const metadata: Metadata = {
  title: "Users & Roles",
};

export default function Page() {
  return (
    <Suspense>
      <UsersManager />
    </Suspense>
  );
}
