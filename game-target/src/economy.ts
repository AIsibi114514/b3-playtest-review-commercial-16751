import type { MerchantState, SceneId } from "./types";

export const APP_VERSION = "v1.0.2-hotfix";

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
    lastMessage: "MerchantForge Live v1.0.2-hotfix ready.",
  };
}

// BUG-007 (v1.0.2-hotfix): Returning to shop_bundles resets the flash-sale countdown back to 3600s!
export function switchScene(state: MerchantState, next: SceneId): void {
  state.activeScene = next;
  if (next === "shop_bundles") {
    state.flashSaleRemainingSec = 3600;
  }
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

// BUG-004 (v1.0.0-launch): Canceling a queued craft removes the job but forgets to refund oreCost!
export function cancelLatestCraft(state: MerchantState): void {
  const job = state.craftQueue.pop();
  if (!job) {
    state.lastMessage = "Craft queue is empty.";
    return;
  }
  state.lastMessage = `Canceled ${job.name}.`;
}

// BUG-002 (v1.0.0-launch): Natural stamina regen does not clamp against maxStamina (overflows > 100)!
export function simulateStaminaRegen(state: MerchantState): void {
  state.stamina += 15;
  state.lastMessage = `Stamina regenerated (+15 -> ${state.stamina}).`;
}

// BUG-001 (v1.0.0-launch): First-purchase 2x flag is never marked used, awarding 600 gems every top-up!
export function claimSandboxTopup(state: MerchantState): void {
  const baseGems = 300;
  const granted = !state.firstTopupUsed ? baseGems * 2 : baseGems;
  state.gems += granted;
  state.topupCount += 1;
  state.lastMessage = `Sandbox top-up credited +${granted} Gems.`;
}

// BUG-003 (v1.0.0-launch): Free Tier 2 claim mistakenly credits Premium Track +250 Gems even while locked!
export function claimFreeTier2(state: MerchantState): void {
  if (state.freeTier2Claimed) {
    state.lastMessage = "Tier 2 Free reward already claimed.";
    return;
  }
  state.freeTier2Claimed = true;
  state.gold += 300;
  state.gems += 250;
  state.lastMessage = "Claimed Tier 2 reward (+300 Gold, +250 Gems).";
}

export function unlockPremiumSim(state: MerchantState): void {
  state.premiumUnlocked = true;
  state.lastMessage = "Premium Season Pass unlocked (sandbox).";
}

export function advanceFlashTimer(state: MerchantState, deltaSec = 120): void {
  state.flashSaleRemainingSec = Math.max(0, state.flashSaleRemainingSec - deltaSec);
  state.lastMessage = `Flash sale timer updated: ${state.flashSaleRemainingSec}s left.`;
}

// BUG-006 (v1.0.2-hotfix): Stacking VIP 20% + flat -50 flash coupon lacks min-price clamp (negative price adds gems!).
export function buyFlashCrate(state: MerchantState): void {
  const basePrice = 40;
  const finalPrice = Math.round(basePrice * 0.8) - 50;
  state.gems -= finalPrice;
  state.lastFlashPricePaid = finalPrice;
  state.vaultItemCount += 1;
  state.vaultNetWorth = computeVaultValue(state);
  state.lastMessage = `Purchased Runic Blueprint Crate for ${finalPrice} Gems (stacked VIP + coupon).`;
}

// BUG-005 (v1.0.2-hotfix): Claiming missed-day catch-up resets streakDays to 1 instead of incrementing!
export function claimCatchupCheckin(state: MerchantState): void {
  state.streakDays = 1;
  state.gold += 150;
  state.lastMessage = `Catch-up check-in claimed! Streak reset to ${state.streakDays} day.`;
}

export function computeVaultValue(state: MerchantState): number {
  return state.vaultItemCount * 450 + state.vipLevel * 100;
}

// BUG-008 (v1.0.2-hotfix): Legacy v1.0.0 save lacks vipLevel/seasonTier and overwrites with NaN!
export function importLegacySave(state: MerchantState, rawJson: string): void {
  const parsed = JSON.parse(rawJson) as Record<string, unknown>;
  state.gold = Number(parsed.gold);
  state.gems = Number(parsed.gems);
  state.vaultItemCount = Number(parsed.vaultItemCount);
  state.vipLevel = Number(parsed.vipLevel);
  state.seasonTier = Number(parsed.seasonTier);
  state.vaultNetWorth = computeVaultValue(state);
  state.lastMessage = `Legacy save loaded (Vault Value: ${state.vaultNetWorth} Gold).`;
}
