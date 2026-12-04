
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import {
  ArrowRight,
  Check,
  Clock3,
  Luggage,
  Plane,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Wifi,
} from "lucide-react";
import { apiRequest } from "@/lib/api/client";
import { saveFlightSelection } from "@/lib/flights/selection-storage";
import type {
  CabinClass,
  FlightOffer,
  FlightSearchRequest,
  FlightSearchResponse,
} from "@/lib/flights/types";

const searchSchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  flight: z.string().optional(),
  tripType: z.enum(["round-trip", "one-way"]).optional(),
  departure: z.string().optional(),
  returnDate: z.string().optional(),
  adults: z.coerce.number().int().min(1).optional(),
  children: z.coerce.number().int().min(0).optional(),
  childrenAges: z.array(z.coerce.number().int().min(2).max(11)).optional(),
  cabin: z.string().optional(),
});

export const Route = createFileRoute("/agent/flights/results")({
  validateSearch: searchSchema,
  component: AgentFlightResults,
});

type SortOption = "recommended" | "cheapest" | "fastest";

const cabinMap: Record<string, CabinClass> = {
  Economy: "ECONOMY",
  "Premium Economy": "PREMIUM_ECONOMY",
  Business: "BUSINESS",
  "First Class": "FIRST",
};

function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: currency || "BDT",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatTime(value: string) {
  const match = value.match(/(\d{2}:\d{2})/);
  return match?.[1] ?? value;
}

function durationMinutes(value: string) {
  const hours = value.match(/(\d+)\s*h/i);
  const minutes = value.match(/(\d+)\s*m/i);

  if (hours || minutes) {
    return Number(hours?.[1] ?? 0) * 60 + Number(minutes?.[1] ?? 0);
  }

  const clock = value.match(/^(\d{1,2}):(\d{2})$/);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);

  return 0;
}

function formatDuration(value: string) {
  return value || "Duration unavailable";
}

function firstSegment(offer: FlightOffer) {
  return offer.outbound.segments[0];
}

function lastSegment(offer: FlightOffer) {
  const segments = offer.outbound.segments;
  return segments[segments.length - 1];
}

function AgentFlightResults() {
  const {
    from = "DAC",
    to = "DXB",
    flight,
    tripType = "round-trip",
    departure = "",
    returnDate = "",
    adults = 1,
    children = 0,
    childrenAges = [],
    cabin = "Economy",
  } = Route.useSearch();

  const navigate = useNavigate();

  const [response, setResponse] = useState<FlightSearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sort, setSort] = useState<SortOption>("recommended");
  const [nonstop, setNonstop] = useState(false);
  const [selectedFlight, setSelectedFlight] = useState(flight ?? "");

  useEffect(() => {
    const controller = new AbortController();

    async function searchFlights() {
      setLoading(true);
      setError("");
      setResponse(null);
      setSelectedFlight("");

      const request: FlightSearchRequest = {
        tripType: tripType === "round-trip" ? "ROUND_TRIP" : "ONE_WAY",
        origin: from.toUpperCase(),
        destination: to.toUpperCase(),
        departureDate: departure,
        ...(tripType === "round-trip" && returnDate
          ? { returnDate }
          : {}),
        adults,
        children,
        infants: 0,
        cabinClass: cabinMap[cabin] ?? "ECONOMY",
        childrenAges,
      };

      try {
        const result = await apiRequest<FlightSearchResponse>(
          "/flights/search",
          {
            method: "POST",
            body: request,
            signal: controller.signal,
          },
        );

        if (!controller.signal.aborted) {
          setResponse(result);
          if (flight && result.results.some((item) => item.offerId === flight)) {
            setSelectedFlight(flight);
          }
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to search flights. Please try again.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    if (!departure) {
      setError("Please select a departure date before searching.");
      setLoading(false);
      return;
    }

    if (childrenAges.length !== children) {
      setError("Please provide an age for every child passenger.");
      setLoading(false);
      return;
    }

    void searchFlights();

    return () => controller.abort();
  }, [
    from,
    to,
    tripType,
    departure,
    returnDate,
    adults,
    children,
    childrenAges,
    cabin,
  ]);

  const offers = useMemo(() => {
    const results = response?.results ?? [];
    let filtered = results.filter(
      (offer) => !nonstop || offer.outbound.stops === 0,
    );

    if (sort === "cheapest") {
      filtered = [...filtered].sort(
        (a, b) => a.fare.total - b.fare.total,
      );
    } else if (sort === "fastest") {
      filtered = [...filtered].sort(
        (a, b) =>
          durationMinutes(a.outbound.duration) -
          durationMinutes(b.outbound.duration),
      );
    }

    return filtered;
  }, [response, nonstop, sort]);

  const handleNext = () => {
    const offer = response?.results.find(
      (item) => item.offerId === selectedFlight,
    );

    if (!offer || !response) return;

    saveFlightSelection(response.searchId, offer);

    void navigate({
      to: "/agent/flights/passengers",
      search: {
        from,
        to,
        flight: offer.offerId,
        tripType,
        departure,
        returnDate,
        adults,
        children,
        childrenAges,
        cabin,
      },
    });
  };

  const passengerCount = adults + children;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            Flight booking
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            Available flights
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Live fares and availability from the flight supplier.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700">
          <Wifi className="size-4" />
          Live supplier search
        </div>
      </div>

      <div className="rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div>
              <p className="text-xs text-muted-foreground">From</p>
              <p className="text-lg font-semibold">{from}</p>
            </div>
            <Plane className="size-5 rotate-90 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">To</p>
              <p className="text-lg font-semibold">{to}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            <span>{tripType === "round-trip" ? "Round trip" : "One way"}</span>
            <span>Departure: {departure || "—"}</span>
            {tripType === "round-trip" && (
              <span>Return: {returnDate || "—"}</span>
            )}
            <span>
              {passengerCount} passenger{passengerCount === 1 ? "" : "s"}
            </span>
            <span>{cabin}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">
            {loading
              ? "Searching flights..."
              : `${offers.length} flight${offers.length === 1 ? "" : "s"} found`}
          </h2>
          {response && (
            <p className="mt-1 text-xs text-muted-foreground">
              Prices shown in {response.currency}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={nonstop}
              onChange={(event) => setNonstop(event.target.checked)}
              className="size-4 accent-orange-600"
            />
            Nonstop only
          </label>

          <label className="flex items-center gap-2 text-sm">
            <SlidersHorizontal className="size-4 text-muted-foreground" />
            <select
              value={sort}
              onChange={(event) =>
                setSort(event.target.value as SortOption)
              }
              className="h-9 rounded-lg border bg-background px-3"
            >
              <option value="recommended">Recommended</option>
              <option value="cheapest">Cheapest</option>
              <option value="fastest">Fastest</option>
            </select>
          </label>
        </div>
      </div>

      {loading && (
        <div className="rounded-xl border bg-card p-12 text-center">
          <RefreshCw className="mx-auto size-7 animate-spin text-orange-600" />
          <p className="mt-4 font-medium">Checking live flight availability</p>
          <p className="mt-1 text-sm text-muted-foreground">
            The supplier may take a little time to respond.
          </p>
        </div>
      )}

      {!loading && error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-800">
          <p className="font-semibold">Flight search failed</p>
          <p className="mt-1 text-sm">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-red-300 px-3 py-2 text-sm font-medium"
          >
            <RefreshCw className="size-4" />
            Try again
          </button>
        </div>
      )}

      {!loading && !error && offers.length === 0 && (
        <div className="rounded-xl border bg-card p-10 text-center">
          <Plane className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 font-semibold">No flights found</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Try another date or turn off the nonstop filter.
          </p>
        </div>
      )}

      {!loading &&
        !error &&
        offers.map((offer) => {
          const first = firstSegment(offer);
          const last = lastSegment(offer);
          const isSelected = selectedFlight === offer.offerId;
          const isAvailable = offer.availability.status === "AVAILABLE";

          return (
            <div
              key={offer.offerId}
              className={`rounded-xl border bg-card p-5 transition ${
                isSelected
                  ? "border-orange-500 ring-1 ring-orange-500"
                  : "hover:border-muted-foreground/40"
              } ${!isAvailable ? "opacity-70" : ""}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex size-11 items-center justify-center rounded-xl bg-orange-50 text-orange-700">
                    <Plane className="size-5" />
                  </div>
                  <div>
                    <p className="font-semibold">{offer.airline.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {offer.airline.code} · {first?.flightNumber ?? "Flight"}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <p className="text-xl font-bold">
                    {formatMoney(
                      offer.fare.total,
                      offer.fare.currency || response?.currency || "BDT",
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Total for {passengerCount} passenger
                    {passengerCount === 1 ? "" : "s"}
                  </p>
                </div>
              </div>

              <div className="my-5 grid grid-cols-1 gap-5 md:grid-cols-[1fr_auto_1fr] md:items-center">
                <div>
                  <p className="text-2xl font-semibold">
                    {formatTime(first?.departure ?? "")}
                  </p>
                  <p className="text-sm font-medium">
                    {first?.from.airport ?? from}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {first?.from.city ?? ""}
                  </p>
                </div>

                <div className="min-w-32 text-center">
                  <p className="text-xs text-muted-foreground">
                    {formatDuration(offer.outbound.duration)}
                  </p>
                  <div className="my-2 flex items-center gap-2">
                    <div className="h-px flex-1 bg-border" />
                    <Plane className="size-4 text-orange-600" />
                    <div className="h-px flex-1 bg-border" />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {offer.outbound.stops === 0
                      ? "Nonstop"
                      : `${offer.outbound.stops} stop${offer.outbound.stops === 1 ? "" : "s"}`}
                  </p>
                </div>

                <div className="md:text-right">
                  <p className="text-2xl font-semibold">
                    {formatTime(last?.arrival ?? "")}
                  </p>
                  <p className="text-sm font-medium">
                    {last?.to.airport ?? to}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {last?.to.city ?? ""}
                  </p>
                </div>
              </div>

              {offer.return && (
                <div className="mb-5 rounded-lg bg-muted/40 p-3">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Return flight
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                    <span>
                      {offer.return.segments[0]?.from.airport}{" "}
                      {formatTime(offer.return.segments[0]?.departure ?? "")}
                    </span>
                    <span className="text-muted-foreground">
                      {formatDuration(offer.return.duration)} ·{" "}
                      {offer.return.stops === 0
                        ? "Nonstop"
                        : `${offer.return.stops} stop(s)`}
                    </span>
                    <span>
                      {offer.return.segments[
                        offer.return.segments.length - 1
                      ]?.to.airport}{" "}
                      {formatTime(
                        offer.return.segments[
                          offer.return.segments.length - 1
                        ]?.arrival ?? "",
                      )}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t pt-4 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Luggage className="size-4" />
                  Checked: {offer.baggage.checked}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Luggage className="size-4" />
                  Cabin: {offer.baggage.cabin}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock3 className="size-4" />
                  {offer.availability.seats > 0
                    ? `${offer.availability.seats} seats`
                    : "Seat count unavailable"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="size-4" />
                  {offer.refundable ? "Refundable" : "Non-refundable"}
                </span>
                <span>
                  {offer.changeable ? "Changes allowed" : "Changes not allowed"}
                </span>
                <span className={isAvailable ? "text-emerald-700" : "text-red-600"}>
                  {isAvailable ? "Available" : "Sold out"}
                </span>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  disabled={!isAvailable}
                  onClick={() => setSelectedFlight(offer.offerId)}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                    isSelected
                      ? "bg-orange-600 text-white"
                      : "border hover:border-orange-500"
                  } disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  {isSelected ? (
                    <>
                      <Check className="size-4" />
                      Selected
                    </>
                  ) : (
                    "Select flight"
                  )}
                </button>
              </div>
            </div>
          );
        })}

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-background/95 p-4 shadow-lg backdrop-blur">
        <div>
          <p className="text-sm font-medium">
            {selectedFlight ? "Flight selected" : "Select a flight to continue"}
          </p>
          <p className="text-xs text-muted-foreground">
            {selectedFlight
              ? "Your selected supplier offer will be carried to passenger details."
              : "Choose an available flight above."}
          </p>
        </div>

        <button
          type="button"
          disabled={!selectedFlight || loading || !!error}
          onClick={handleNext}
          className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-5 py-3 text-sm font-semibold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Continue
          <ArrowRight className="size-4" />
        </button>
      </div>
    </div>
  );
}
