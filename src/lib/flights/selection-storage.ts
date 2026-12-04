import type { FareRevalidationResponse, FlightOffer, StoredFlightSelection } from "./types";

const SELECTION_KEY = "tripflyer_selected_flight_offer";

export function saveFlightSelection(searchId: string, offer: FlightOffer): void {
  if (typeof window === "undefined") return;

  const selection: StoredFlightSelection = {
    searchId,
    offer,
  };

  window.sessionStorage.setItem(SELECTION_KEY, JSON.stringify(selection));
}

export function getFlightSelection(): StoredFlightSelection | null {
  if (typeof window === "undefined") return null;

  const stored = window.sessionStorage.getItem(SELECTION_KEY);

  if (!stored) return null;

  try {
    const selection = JSON.parse(stored) as StoredFlightSelection;

    if (
      !selection.searchId ||
      !selection.offer ||
      !selection.offer.offerId ||
      !selection.offer.providerReferences?.uniqueTransID ||
      !selection.offer.providerReferences?.itemCodeRef
    ) {
      return null;
    }

    return selection;
  } catch {
    return null;
  }
}

export function saveFareRevalidation(response: FareRevalidationResponse): void {
  if (typeof window === "undefined") return;

  const selection = getFlightSelection();

  if (
    !selection ||
    selection.searchId !== response.searchId ||
    selection.offer.offerId !== response.offerId
  ) {
    return;
  }

  const updatedSelection: StoredFlightSelection = {
    ...selection,
    reprice: response,
  };

  window.sessionStorage.setItem(SELECTION_KEY, JSON.stringify(updatedSelection));
}

export function clearFlightSelection(): void {
  if (typeof window === "undefined") return;

  window.sessionStorage.removeItem(SELECTION_KEY);
}
