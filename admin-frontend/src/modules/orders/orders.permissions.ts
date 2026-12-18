export function canUpdateOrders(roleSlugs: string[]) {
  return (
    roleSlugs.includes("super-admin") ||
    roleSlugs.includes("admin") ||
    roleSlugs.includes("staff")
  );
}

export function canVerifyOrCollectPayments(roleSlugs: string[]) {
  return roleSlugs.includes("super-admin") || roleSlugs.includes("admin");
}
