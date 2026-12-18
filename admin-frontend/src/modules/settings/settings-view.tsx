"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Save } from "lucide-react";
import {
  loadSettings as fetchSettings,
  saveSettings,
} from "@/services/settings";
import { useText } from "@/lib/i18n";
import { useAuthStore } from "@/stores/auth-store";
import { NoticeAlert, PageHeader } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "cn";
import type { SettingGroup, SettingItem } from "@/modules/settings/settings.types";

function canManageSettings(roleSlugs: string[]) {
  return roleSlugs.includes("super-admin");
}

export function SettingsView() {
  const t = useText();
  const user = useAuthStore((state) => state.user);
  const roleSlugs = useMemo(
    () => user?.roles?.map((role) => role.slug) ?? [],
    [user]
  );
  const canManage = canManageSettings(roleSlugs);

  const [groups, setGroups] = useState<SettingGroup[]>([]);
  const [activeGroup, setActiveGroup] = useState("general");
  const [values, setValues] = useState<Record<string, string | number | boolean>>(
    {}
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const hydrate = useCallback((payloadGroups: SettingGroup[]) => {
    setGroups(payloadGroups);
    const next: Record<string, string | number | boolean> = {};
    for (const group of payloadGroups) {
      for (const setting of group.settings) {
        next[setting.key] = setting.value;
      }
    }
    setValues(next);
    if (payloadGroups.length > 0) {
      setActiveGroup((current) =>
        payloadGroups.some((group) => group.id === current)
          ? current
          : payloadGroups[0].id
      );
    }
  }, []);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const data = await fetchSettings();
      hydrate(data.groups);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load settings.");
    } finally {
      setLoading(false);
    }
  }, [hydrate]);

  useEffect(() => {
    if (!canManage) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadSettings();
    });
    return () => {
      active = false;
    };
  }, [canManage, loadSettings]);

  const currentGroup = groups.find((group) => group.id === activeGroup);

  function updateValue(setting: SettingItem, raw: string | boolean) {
    if (setting.type === "boolean") {
      setValues((current) => ({ ...current, [setting.key]: Boolean(raw) }));
      return;
    }

    if (setting.type === "number") {
      setValues((current) => ({
        ...current,
        [setting.key]: raw === "" ? "" : Number(raw),
      }));
      return;
    }

    setValues((current) => ({ ...current, [setting.key]: String(raw) }));
  }

  async function onSave() {
    if (!canManage) return;

    setSaving(true);
    setNotice(null);
    setError(null);

    const settings = Object.entries(values).map(([key, value]) => ({
      key,
      value: value === "" ? null : value,
    }));

    try {
      const data = await saveSettings(settings);
      hydrate(data.groups);
      setNotice("Settings saved successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save settings.");
    } finally {
      setSaving(false);
    }
  }

  if (!canManage) {
    return (
      <Card className="p-8">
        <h1 className="text-2xl font-semibold text-foreground">{t("Settings")}</h1>
        <p className="mt-2 text-muted-foreground">
          {t("Only Super Admin can manage store settings.")}
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Settings")}
        description={t("Configure store profile, checkout, notifications, and system options.")}
        actions={
          <Button
            type="button"
            size="sm"
            disabled={saving || loading}
            onClick={() => void onSave()}
          >
            {saving ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="size-4" aria-hidden="true" />
            )}
            {t("Save changes")}
          </Button>
        }
      />

      <NoticeAlert
        message={notice}
        variant="info"
        onDismiss={() => setNotice(null)}
      />
      <NoticeAlert
        message={error}
        variant="destructive"
        onRetry={() => void loadSettings()}
      />

      <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <Card className="h-fit py-3">
          <CardContent className="px-3">
            <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              {t("Sections")}
            </p>
            <div className="space-y-1">
              {groups.map((group) => (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => setActiveGroup(group.id)}
                  className={cn(
                    "flex w-full rounded-md px-3 py-2 text-left text-sm font-medium transition",
                    activeGroup === group.id
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  {t(group.label)}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="py-5 sm:py-6">
          {loading ? (
            <CardContent className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {t("Loading settings...")}
            </CardContent>
          ) : !currentGroup ? (
            <CardContent className="py-16 text-center text-muted-foreground">
              {t("No settings found.")}
            </CardContent>
          ) : (
            <>
              <CardHeader className="px-5 sm:px-6">
                <CardTitle className="text-xl font-semibold">
                  {t(currentGroup.label)}
                </CardTitle>
                <CardDescription>
                  {t("Update values below, then click Save changes.")}
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4 px-5 sm:px-6">
                {currentGroup.settings.map((setting) => (
                  <div
                    key={setting.key}
                    className="rounded-xl border border-border bg-muted/45 p-4"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-foreground">
                          {t(setting.label)}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {t(setting.description)}
                        </p>
                        <p className="mt-2 font-mono text-xs text-muted-foreground">
                          {t("Key")}: {setting.key}
                        </p>
                      </div>

                      <div className="w-full sm:max-w-xs">
                        {setting.type === "boolean" ? (
                          <label className="inline-flex cursor-pointer items-center gap-2.5 pt-1 text-sm font-medium text-foreground">
                            <Switch
                              checked={Boolean(values[setting.key])}
                              onCheckedChange={(checked) =>
                                updateValue(setting, checked)
                              }
                            />
                            {t("Enabled")}
                          </label>
                        ) : (
                          <Input
                            type={setting.type === "number" ? "number" : "text"}
                            step={setting.type === "number" ? "0.01" : undefined}
                            value={
                              values[setting.key] === undefined
                                ? ""
                                : String(values[setting.key])
                            }
                            onChange={(event) =>
                              updateValue(setting, event.target.value)
                            }
                            className="bg-card"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
