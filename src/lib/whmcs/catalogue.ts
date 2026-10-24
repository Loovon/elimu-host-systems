"server only";
/**
 * Catalogue helpers — merge live WHMCS products with the static plan
 * definitions in src/lib/plans.ts.
 *
 * Rules:
 * - Match by whmcsProductId on the Plan record.
 * - When WHMCS returns a price, use it; otherwise keep "Pricing to be confirmed".
 * - If WHMCS is unreachable, fall back to the static plans silently.
 * - Cache is shared (no user data) — 5-minute revalidate window.
 */

import { getProducts, type WhmcsProduct } from "./actions";
import { plans, type Plan } from "@/lib/plans";
import { cacheLife, cacheTag } from "next/cache";

export interface LivePlan extends Plan {
  /** Price formatted for display, e.g. "KES 1,200 / month" */
  livePrice: string | null;
  /** Available billing cycles from WHMCS */
  billingCycles: string[];
  /** Whether WHMCS confirmed this product exists */
  whmcsLive: boolean;
}

function extractPrice(product: WhmcsProduct): { display: string | null; cycles: string[] } {
  const cycles: string[] = [];
  let display: string | null = null;

  // WHMCS pricing is keyed by currency code, e.g. { KES: { monthly: "1200.00" } }
  for (const [, prices] of Object.entries(product.pricing ?? {})) {
    for (const [cycle, raw] of Object.entries(prices ?? {})) {
      if (!raw || raw === "-1.00" || raw === "0.00") continue;
      const amount = parseFloat(raw);
      if (isNaN(amount) || amount <= 0) continue;
      cycles.push(cycle);
      // Use the first valid cycle we find as the display price
      if (!display) {
        const formatted = new Intl.NumberFormat("en-KE", {
          style:    "currency",
          currency: "KES",
          maximumFractionDigits: 0,
        }).format(amount);
        display = `${formatted} / ${cycle}`;
      }
    }
    if (display) break; // prefer the first matching currency
  }

  return { display, cycles };
}

export async function getLivePlans(): Promise<LivePlan[]> {
  "use cache";
  cacheLife({ revalidate: 300, stale: 600, expire: 3600 });
  cacheTag("whmcs-products");

  const result = await getProducts();

  // Build a pid → WhmcsProduct map
  const productMap = new Map<number, WhmcsProduct>();
  if (result.success) {
    const raw = result.data.products?.product;
    const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
    for (const p of list) {
      productMap.set(p.pid, p);
    }
  }

  return plans.map((plan): LivePlan => {
    if (plan.whmcsProductId == null) {
      return { ...plan, livePrice: null, billingCycles: [], whmcsLive: false };
    }

    const wp = productMap.get(plan.whmcsProductId);
    if (!wp) {
      return { ...plan, livePrice: null, billingCycles: [], whmcsLive: false };
    }

    const { display, cycles } = extractPrice(wp);
    return {
      ...plan,
      // Override name/description with live WHMCS data if available
      name:          wp.name || plan.name,
      description:   wp.description || plan.description,
      priceLabel:    display ?? plan.priceLabel,
      livePrice:     display,
      billingCycles: cycles,
      whmcsLive:     true,
    };
  });
}
