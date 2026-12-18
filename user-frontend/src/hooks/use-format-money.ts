"use client";

import { useCallback } from "react";
import {
  formatMoneyForRegion,
  REGION_PRESETS,
  useRegionStore,
} from "@/stores/region-store";

export function useFormatMoney() {
  const regionId = useRegionStore((state) => state.regionId);

  return useCallback(
    (amount: number) => {
      const preset =
        REGION_PRESETS.find((item) => item.id === regionId) ?? REGION_PRESETS[0];
      return formatMoneyForRegion(amount, preset);
    },
    [regionId]
  );
}
