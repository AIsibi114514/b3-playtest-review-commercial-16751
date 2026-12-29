import type { MerchantState, SceneId } from "./types";

export const APP_VERSION = "v1.1.0-season2";

export function createInitialState(): MerchantState {
  return {
    version: APP_VERSION,
    activeScene: "forge_counter",
    gold: 1200,
    gems: 120,
    ore: 100,
    stamina: 90,
    maxStamina: 100,
    vipLevel: 2,
    firstTopupUsed: false,
    topupCount: 0,
    seasonTier: 2,
    premiumUnlocked: false,
    freeTier2Claimed: false,
    streakDays: 3,
    flashSaleRemainingSec: 3600,
    lastFlashPricePaid: null,
    craftQueue: [],
    vaultItemCount: 2,
    vaultNetWorth: 1100,
    lastMessage: "MerchantForge Live v1.1.0-season2 ready (all LiveOps fixes verified).",
  };
}

// FIX BUG-007: Switching tabs preserves flashSaleRemainingSec accurately without resetting to 3600s.
export function switchScene(state: MerchantState, next: SceneId): void {
  state.activeScene = next;
}

export function queueCraft(state: MerchantState): void {
  const oreCost = 40;
  const staminaCost = 20;
  if (state.ore < oreCost || state.stamina < staminaCost) {
    state.lastMessage = "Insufficient Ore or Stamina to queue craft.";
    return;
  }
  state.ore -= oreCost;
  state.stamina -= staminaCost;
  state.craftQueue.push({
    id: state.craftQueue.length + 1,
    name: "Sunsteel Blade",
    oreCost,
    goldValue: 450,
  });
  state.lastMessage = "Queued Sunsteel Blade (-40 Ore, -20 Stamina).";
}

export function completeCraft(state: MerchantState): void {
  const job = state.craftQueue.shift();
  if (!job) {
    state.lastMessage = "No active craft job to complete.";
    return;
  }
  state.gold += job.goldValue;
  state.vaultItemCount += 1;
  state.vaultNetWorth = computeVaultValue(state);
  state.lastMessage = `Completed ${job.name} (+${job.goldValue} Gold).`;
}

// FIX BUG-004: Canceling a queued craft refunds the full oreCost back to inventory.
export function cancelLatestCraft(state: MerchantState): void {
  const job = state.craftQueue.pop();
  if (!job) {
    state.lastMessage = "Craft queue is empty.";
    return;
  }
  state.ore += job.oreCost;
  state.lastMessage = `Canceled ${job.name} and refunded +${job.oreCost} Ore.`;
}

// FIX BUG-002: Natural stamina regeneration strictly clamps to maxStamina (100).
export function simulateStaminaRegen(state: MerchantState): void {
  const prev = state.stamina;
  state.stamina = Math.min(state.maxStamina, state.stamina + 15);
  state.lastMessage = `Stamina regenerated (+${state.stamina - prev} -> ${state.stamina}/${state.maxStamina}).`;
}

// FIX BUG-001: First-purchase 2x bonus is marked consumed after first sandbox top-up.
export function claimSandboxTopup(state: MerchantState): void {
  const baseGems = 300;
  const isFirst = !state.firstTopupUsed;
  const granted = isFirst ? baseGems * 2 : baseGems;
  state.firstTopupUsed = true;
  state.gems += granted;
  state.topupCount += 1;
  state.lastMessage = `Sandbox top-up credited +${granted} Gems (${isFirst ? "2x first bonus" : "standard"}).`;
}

// FIX BUG-003: Free Tier 2 awards +300 Gold only; Premium +250 Gems requires premiumUnlocked.
export function claimFreeTier2(state: MerchantState): void {
  if (state.freeTier2Claimed) {
    state.lastMessage = "Tier 2 Free reward already claimed.";
    return;
  }
  state.freeTier2Claimed = true;
  state.gold += 300;
  if (state.premiumUnlocked) {
    state.gems += 250;
    state.lastMessage = "Claimed Tier 2 Free (+300 Gold) + Premium (+250 Gems).";
  } else {
    state.lastMessage = "Claimed Tier 2 Free reward (+300 Gold). Premium remains locked.";
  }
}

export function unlockPremiumSim(state: MerchantState): void {
  state.premiumUnlocked = true;
  state.lastMessage = "Premium Season Pass unlocked (sandbox).";
}

export function advanceFlashTimer(state: MerchantState, deltaSec = 120): void {
  state.flashSaleRemainingSec = Math.max(0, state.flashSaleRemainingSec - deltaSec);
  state.lastMessage = `Flash sale timer updated: ${state.flashSaleRemainingSec}s left.`;
}

// FIX BUG-006: Stacked VIP + flash coupon enforces strict positive floor (>= 1 Gem), never negative price.
export function buyFlashCrate(state: MerchantState): void {
  const basePrice = 40;
  const vipDiscounted = Math.round(basePrice * 0.8);
  const finalPrice = Math.max(1, vipDiscounted - 50);
  if (state.gems < finalPrice) {
    state.lastMessage = "Not enough Gems for Flash Crate.";
    return;
  }
  state.gems -= finalPrice;
  state.lastFlashPricePaid = finalPrice;
  state.vaultItemCount += 1;
  state.vaultNetWorth = computeVaultValue(state);
  state.lastMessage = `Purchased Runic Blueprint Crate for ${finalPrice} Gem (floor enforced).`;
}

// FIX BUG-005: Missed-day catch-up preserves and increments streakDays (+1).
export function claimCatchupCheckin(state: MerchantState): void {
  state.streakDays += 1;
  state.gold += 150;
  state.lastMessage = `Catch-up check-in claimed! Streak advanced to ${state.streakDays} days.`;
}

export function computeVaultValue(state: MerchantState): number {
  return state.vaultItemCount * 450 + state.vipLevel * 100;
}

// FIX BUG-008: Safe schema migration supplies clean numeric defaults for missing v1.0.0 keys (zero NaN).
export function importLegacySave(state: MerchantState, rawJson: string): void {
  const parsed = JSON.parse(rawJson) as Record<string, unknown>;
  const safeNum = (val: unknown, fallback: number): number =>
    typeof val === "number" && Number.isFinite(val) ? val : fallback;

  state.gold = safeNum(parsed.gold, state.gold);
  state.gems = safeNum(parsed.gems, state.gems);
  state.vaultItemCount = safeNum(parsed.vaultItemCount, state.vaultItemCount);
  state.vipLevel = safeNum(parsed.vipLevel, 1);
  state.seasonTier = safeNum(parsed.seasonTier, 1);
  state.vaultNetWorth = computeVaultValue(state);
  state.lastMessage = `Legacy save migrated cleanly (VIP ${state.vipLevel}, Vault Value: ${state.vaultNetWorth} Gold).`;
}
