import { requestData } from "@/lib/api";
import type { AdminCustomer, CustomersListData } from "@/modules/customers/customers.types";

export async function loadCustomers(
  params: URLSearchParams
): Promise<CustomersListData> {
  return requestData<CustomersListData>(
    `/admin/customers?${params.toString()}`,
    undefined,
    "Unable to load customers."
  );
}

export async function loadCustomer(id: number): Promise<AdminCustomer> {
  const result = await requestData<{ customer: AdminCustomer }>(
    `/admin/customers/${id}`,
    undefined,
    "Unable to load customer details."
  );
  return result.customer;
}

export async function updateCustomer(
  id: number,
  body: {
    name?: string;
    email?: string;
    phone?: string | null;
    is_active?: boolean;
  }
): Promise<AdminCustomer> {
  const result = await requestData<{ customer: AdminCustomer }>(
    `/admin/customers/${id}`,
    {
      method: "PATCH",
      body: JSON.stringify(body),
    },
    "Unable to update customer."
  );
  return result.customer;
}
