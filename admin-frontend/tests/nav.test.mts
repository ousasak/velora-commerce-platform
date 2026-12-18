import test from "node:test";
import assert from "node:assert/strict";
import {
  NAV_ITEMS,
  canAccessNavItem,
  getNavForUser,
  primaryRoleLabel,
} from "../src/config/navigation.ts";

test("super-admin has access to every navigation module", () => {
  const superAdmin = {
    id: 1,
    name: "Owner",
    email: "owner@velorastore.test",
    is_active: true,
    roles: [{ id: 1, name: "Super Admin", slug: "super-admin" }],
  };

  assert.equal(getNavForUser(superAdmin).length, NAV_ITEMS.length);
  assert.equal(primaryRoleLabel(superAdmin), "Super Admin");
});

test("staff cannot access restricted super-admin modules", () => {
  const staff = {
    id: 2,
    name: "Staff",
    email: "staff@velorastore.test",
    is_active: true,
    roles: [{ id: 3, name: "Staff", slug: "staff" }],
  };

  const usersNav = NAV_ITEMS.find((item) => item.href === "/users");
  assert.ok(usersNav);
  assert.equal(canAccessNavItem(staff, usersNav), false);
});
