export type SceneId =
  | "forge_counter"
  | "shop_bundles"
  | "season_pass"
  | "daily_checkin"
  | "inventory_vault";

export interface CraftJob {
  id: number;
  name: string;
  oreCost: number;
  goldValue: number;
}

export interface MerchantState {
  version: string;
  activeScene: SceneId;
  gold: number;
  gems: number;
  ore: number;
  stamina: number;
  maxStamina: number;
  vipLevel: number;
  firstTopupUsed: boolean;
  topupCount: number;
  seasonTier: number;
  premiumUnlocked: boolean;
  freeTier2Claimed: boolean;
  streakDays: number;
  flashSaleRemainingSec: number;
  lastFlashPricePaid: number | null;
  craftQueue: CraftJob[];
  vaultItemCount: number;
  vaultNetWorth: number;
  lastMessage: string;
}

declare global {
  interface Window {
    __MERCHANTFORGE__?: {
      getState: () => MerchantState;
    };
  }
}
