import "./styles.css";
import {
  APP_VERSION,
  advanceFlashTimer,
  buyFlashCrate,
  cancelLatestCraft,
  claimCatchupCheckin,
  claimFreeTier2,
  claimSandboxTopup,
  completeCraft,
  createInitialState,
  importLegacySave,
  queueCraft,
  simulateStaminaRegen,
  switchScene,
  unlockPremiumSim,
} from "./economy";
import type { SceneId } from "./types";

const state = createInitialState();

const versionEl = document.getElementById("app-version")!;
const goldEl = document.getElementById("hud-gold")!;
const gemsEl = document.getElementById("hud-gems")!;
const oreEl = document.getElementById("hud-ore")!;
const staminaEl = document.getElementById("hud-stamina")!;
const vipEl = document.getElementById("hud-vip")!;

const queueCountEl = document.getElementById("queue-count")!;
const queueListEl = document.getElementById("craft-queue-list")!;
const firstBonusBadge = document.getElementById("first-bonus-badge")!;
const flashTimerEl = document.getElementById("flash-timer-display")!;
const flashLogEl = document.getElementById("flash-checkout-log")!;
const passTierEl = document.getElementById("pass-tier")!;
const passStatusEl = document.getElementById("pass-status-badge")!;
const passLogEl = document.getElementById("pass-log")!;
const streakEl = document.getElementById("checkin-streak")!;
const checkinLogEl = document.getElementById("checkin-log")!;
const vaultItemsEl = document.getElementById("vault-items")!;
const vaultValueEl = document.getElementById("vault-value")!;
const vaultLogEl = document.getElementById("vault-log")!;
const toastEl = document.getElementById("status-toast")!;

const LEGACY_V1_SAVE = JSON.stringify({
  gold: 2400,
  gems: 180,
  vaultItemCount: 3,
});

function render(): void {
  versionEl.textContent = APP_VERSION;
  goldEl.textContent = String(state.gold);
  gemsEl.textContent = String(state.gems);
  oreEl.textContent = String(state.ore);
  staminaEl.textContent = `${state.stamina} / ${state.maxStamina}`;
  vipEl.textContent = String(state.vipLevel);

  queueCountEl.textContent = String(state.craftQueue.length);
  queueListEl.innerHTML =
    state.craftQueue.length === 0
      ? "<li>No active craft jobs.</li>"
      : state.craftQueue
          .map((j) => `<li>#${j.id} ${j.name} (${j.oreCost} Ore · Value ${j.goldValue} Gold)</li>`)
          .join("");

  firstBonusBadge.textContent = state.firstTopupUsed
    ? "Standard 300 Gems (First-Purchase Bonus Claimed)"
    : "2x First-Purchase Bonus Available";
  flashTimerEl.textContent = `${state.flashSaleRemainingSec}s`;
  passTierEl.textContent = String(state.seasonTier);
  passStatusEl.textContent = state.premiumUnlocked
    ? "Premium Track Active"
    : "Free Track Only (Premium Locked)";
  streakEl.textContent = String(state.streakDays);
  vaultItemsEl.textContent = String(state.vaultItemCount);
  vaultValueEl.textContent = String(state.vaultNetWorth);
  toastEl.textContent = state.lastMessage;

  document.querySelectorAll<HTMLButtonElement>(".tab-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.scene === state.activeScene);
  });
  document.querySelectorAll<HTMLElement>(".scene-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.dataset.scene === state.activeScene);
  });
}

document.querySelectorAll<HTMLButtonElement>(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    switchScene(state, btn.dataset.scene as SceneId);
    render();
  });
});

document.getElementById("btn-start-craft")?.addEventListener("click", () => {
  queueCraft(state);
  render();
});
document.getElementById("btn-complete-craft")?.addEventListener("click", () => {
  completeCraft(state);
  render();
});
document.getElementById("btn-cancel-craft")?.addEventListener("click", () => {
  cancelLatestCraft(state);
  render();
});
document.getElementById("btn-regen-stamina")?.addEventListener("click", () => {
  simulateStaminaRegen(state);
  render();
});
document.getElementById("btn-buy-topup")?.addEventListener("click", () => {
  claimSandboxTopup(state);
  render();
});
document.getElementById("btn-tick-flash")?.addEventListener("click", () => {
  advanceFlashTimer(state, 120);
  flashLogEl.textContent = state.lastMessage;
  render();
});
document.getElementById("btn-buy-flash")?.addEventListener("click", () => {
  buyFlashCrate(state);
  flashLogEl.textContent = state.lastMessage;
  render();
});
document.getElementById("btn-claim-free-t2")?.addEventListener("click", () => {
  claimFreeTier2(state);
  passLogEl.textContent = state.lastMessage;
  render();
});
document.getElementById("btn-unlock-premium")?.addEventListener("click", () => {
  unlockPremiumSim(state);
  passLogEl.textContent = state.lastMessage;
  render();
});
document.getElementById("btn-claim-catchup")?.addEventListener("click", () => {
  claimCatchupCheckin(state);
  checkinLogEl.textContent = state.lastMessage;
  render();
});
document.getElementById("btn-import-legacy")?.addEventListener("click", () => {
  importLegacySave(state, LEGACY_V1_SAVE);
  vaultLogEl.textContent = state.lastMessage;
  render();
});

render();

window.__MERCHANTFORGE__ = {
  getState: () => structuredClone(state),
};
