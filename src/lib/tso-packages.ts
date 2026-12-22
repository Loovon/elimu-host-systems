export const TSO_PACKAGES = {
  core: { name: "Core", productId: 4, annual: 35000 },
  growth: { name: "Growth", productId: 5, annual: 50000 },
  excellence: { name: "Excellence", productId: 7, annual: 75000 },
} as const;

export type TsoPackage = keyof typeof TSO_PACKAGES;
export type TsoPaymentPlan = "annual" | "termly" | "monthly";
export type TsoPaymentPreference = "pay_now" | "arrange_later";

export function isTsoPackage(value: unknown): value is TsoPackage {
  return typeof value === "string" && value in TSO_PACKAGES;
}

export function isTsoPaymentPlan(value: unknown): value is TsoPaymentPlan {
  return value === "annual" || value === "termly" || value === "monthly";
}

export function tsoInstallmentAmount(pkg: TsoPackage, plan: TsoPaymentPlan): number {
  const annual = TSO_PACKAGES[pkg].annual;
  if (plan === "annual") return annual;
  if (plan === "termly") return Math.round((annual / 3) / 100) * 100;
  return Math.round((annual / 12) / 100) * 100;
}
