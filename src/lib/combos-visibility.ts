import { kvGet, kvPut } from "./kv-store";

/**
 * Master switch for the whole Combos feature on the storefront (Homepage section + Shop combos).
 * Stored in the shared key/value store. Defaults to ON when never set.
 */
const COLLECTION = "site_settings";
const ID = "combos_visibility";

export async function getCombosVisible(): Promise<boolean> {
  try {
    const doc = await kvGet<{ id: string; visible?: boolean }>(COLLECTION, ID);
    return doc?.visible !== false;
  } catch {
    return true; // never hide combos because of a read error
  }
}

export async function setCombosVisible(visible: boolean): Promise<boolean> {
  await kvPut(COLLECTION, { id: ID, visible });
  return visible;
}
