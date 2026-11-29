import { useEffect, useRef, useState } from "react";
import type { Shed } from "../api/types.js";

export const LAST_SELECTED_SHED_STORAGE_KEY = "pms_last_selected_shed_id";
export const LAST_SELECTED_SHED_FARM_STORAGE_KEY = "pms_last_selected_shed_farm_id";

/**
 * Reads the shed ID the user last picked while marking attendance.
 */
export function getLastSelectedShedId(): string {
  try {
    return localStorage.getItem(LAST_SELECTED_SHED_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

/**
 * Reads the farm the stored shed belongs to, so a stored shed from one farm is
 * never applied to another farm's list/dialog.
 */
export function getLastSelectedShedFarmId(): string {
  try {
    return localStorage.getItem(LAST_SELECTED_SHED_FARM_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

/**
 * Persists the shed selected while marking attendance, along with its farm so
 * the value can be validated against the active farm later.
 */
export function setLastSelectedShedId(shedId: string, farmId: string): void {
  try {
    if (shedId && farmId) {
      localStorage.setItem(LAST_SELECTED_SHED_STORAGE_KEY, shedId);
      localStorage.setItem(LAST_SELECTED_SHED_FARM_STORAGE_KEY, farmId);
    } else {
      localStorage.removeItem(LAST_SELECTED_SHED_STORAGE_KEY);
      localStorage.removeItem(LAST_SELECTED_SHED_FARM_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or disabled localStorage exceptions
  }
}

/**
 * Hook that drives the shed <select> in the marking dialogs.
 *
 * - Pre-selects the user's last used shed for the active farm once the farm is
 *   resolved and its shed list has loaded (only if it still exists on that farm).
 * - Resets the selection when the farm changes so a shed from another farm is
 *   never carried over.
 *
 * @param farmId The currently active farm (may start empty and resolve async)
 * @param shedList The farm's shed options
 */
export function useLastShedPreference(farmId: string, shedList: Shed[]) {
  const [shedId, setShedId] = useState("");
  const prevFarmRef = useRef<string | null>(null);

  useEffect(() => {
    const prevFarm = prevFarmRef.current;
    prevFarmRef.current = farmId || null;
    if (prevFarm !== farmId) {
      // Farm changed: clear any selection inherited from another farm first.
      setShedId("");
    }
    if (!farmId) return;
    if (prevFarm === farmId) return;

    const storedFarm = getLastSelectedShedFarmId();
    const storedShed = getLastSelectedShedId();
    if (storedFarm && storedFarm === farmId && storedShed) {
      const valid = shedList.some((s) => s.id === storedShed);
      if (valid) {
        setShedId(storedShed);
      }
    }
  }, [farmId, shedList]);

  return { shedId, setShedId };
}
