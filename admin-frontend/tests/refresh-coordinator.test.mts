import test from "node:test";
import assert from "node:assert/strict";
import {
  clearRefreshTokenCache,
  coordinateRefresh,
  invalidateRefreshTokenCache,
  type RefreshOutcome,
} from "../src/server/refresh-coordinator.ts";

test("concurrent refreshes with the same refresh token execute only one rotation", async () => {
  clearRefreshTokenCache();
  let calls = 0;

  const performRefresh = async (): Promise<RefreshOutcome> => {
    calls += 1;
    await new Promise((resolve) => setTimeout(resolve, 25));
    return {
      ok: true,
      tokens: {
        accessToken: "new-access-token",
        refreshToken: "new-refresh-token",
      },
    };
  };

  const results = await Promise.all([
    coordinateRefresh("old-refresh-1", performRefresh),
    coordinateRefresh("old-refresh-1", performRefresh),
    coordinateRefresh("old-refresh-1", performRefresh),
  ]);

  assert.equal(calls, 1);
  for (const outcome of results) {
    assert.equal(outcome.ok, true);
    if (outcome.ok) {
      assert.equal(outcome.tokens.accessToken, "new-access-token");
      assert.equal(outcome.tokens.refreshToken, "new-refresh-token");
    }
  }
});

test("closely-spaced follow-up requests within grace window reuse renewed tokens", async () => {
  clearRefreshTokenCache();
  let calls = 0;

  const performRefresh = async (): Promise<RefreshOutcome> => {
    calls += 1;
    return {
      ok: true,
      tokens: {
        accessToken: `access-${calls}`,
        refreshToken: `refresh-${calls}`,
      },
    };
  };

  const first = await coordinateRefresh("old-refresh-2", performRefresh, 5_000);
  const second = await coordinateRefresh("old-refresh-2", performRefresh, 5_000);

  assert.equal(calls, 1);
  assert.deepEqual(first, second);
});

test("failed refreshes share outcome with in-flight callers and do not stay cached", async () => {
  clearRefreshTokenCache();
  let calls = 0;

  const performRefresh = async (): Promise<RefreshOutcome> => {
    calls += 1;
    await new Promise((resolve) => setTimeout(resolve, 15));
    if (calls === 1) {
      return {
        ok: false,
        status: 401,
        bodyText: '{"success":false,"message":"Invalid or expired refresh session."}',
        contentType: "application/json",
      };
    }
    return {
      ok: true,
      tokens: {
        accessToken: "recovered-access",
        refreshToken: "recovered-refresh",
      },
    };
  };

  const [first, second] = await Promise.all([
    coordinateRefresh("old-refresh-3", performRefresh),
    coordinateRefresh("old-refresh-3", performRefresh),
  ]);

  assert.equal(calls, 1);
  assert.equal(first.ok, false);
  assert.equal(second.ok, false);

  const third = await coordinateRefresh("old-refresh-3", performRefresh);
  assert.equal(calls, 2);
  assert.equal(third.ok, true);
});

test("invalidateRefreshTokenCache evicts cached rotation immediately", async () => {
  clearRefreshTokenCache();
  let calls = 0;

  const performRefresh = async (): Promise<RefreshOutcome> => {
    calls += 1;
    return {
      ok: true,
      tokens: {
        accessToken: `access-${calls}`,
        refreshToken: `refresh-${calls}`,
      },
    };
  };

  await coordinateRefresh("old-refresh-4", performRefresh, 5_000);
  invalidateRefreshTokenCache("old-refresh-4");
  const next = await coordinateRefresh("old-refresh-4", performRefresh, 5_000);

  assert.equal(calls, 2);
  assert.equal(next.ok, true);
  if (next.ok) {
    assert.equal(next.tokens.accessToken, "access-2");
  }
});

test("distinct refresh tokens are coordinated independently", async () => {
  clearRefreshTokenCache();
  let calls = 0;

  const performRefresh = async (token: string): Promise<RefreshOutcome> => {
    calls += 1;
    return {
      ok: true,
      tokens: {
        accessToken: `access-for-${token}`,
        refreshToken: `refresh-for-${token}`,
      },
    };
  };

  const [a, b] = await Promise.all([
    coordinateRefresh("token-a", performRefresh),
    coordinateRefresh("token-b", performRefresh),
  ]);

  assert.equal(calls, 2);
  assert.equal(a.ok && a.tokens.accessToken, "access-for-token-a");
  assert.equal(b.ok && b.tokens.accessToken, "access-for-token-b");
});
