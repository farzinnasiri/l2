import { scriptLine, type EpisodePack } from "./episode-pack";
import type { Beat, EncounterId, Episode } from "./model";

export function opening(pack: EpisodePack, id: EncounterId, state: Episode) {
  return scriptLine(pack, id === "market" ? state.marketVisited ? "marketReturn" : "marketOpening"
    : id === "call" ? "callOpening" : id === "parcel" ? state.parcel === "kiosk" ? "parcelKioskOpening" : "parcelHomeOpening" : "lunchOpening", state);
}

export function turnPermissions(id: EncounterId, beat: Beat) {
  return {
    facts: id === "market" ? ["shopping:primary", "shopping:secondary"] : [],
    outcomes: id === "call" && beat === "delivery" ? ["agreed_arrive_now", "agreed_neighbor", "defer_callback"]
      : id === "lunch" && beat === "company" ? ["accepted_company", "declined_company", "ignored"]
      : id === "lunch" && beat === "resume" ? ["order_placed"] : [],
    cast: id === "market" ? ["merchant"] : id === "call" ? ["courier"] : id === "lunch" ? [beat === "company" ? "colleague" : "host"] : ["courier", "merchant"],
  };
}
