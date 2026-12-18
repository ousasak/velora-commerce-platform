import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomersManager } from "@/modules/customers/customers-manager";

export const metadata: Metadata = {
  title: "Customers",
};

export default function Page() {
  return (
    <Suspense>
      <CustomersManager />
    </Suspense>
  );
}
