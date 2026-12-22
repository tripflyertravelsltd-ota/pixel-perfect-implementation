import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import {
  Plane,
  UserRound,
  Mail,
  Phone,
  FileText,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { PageHeader, Card } from "@/components/panel";
import { getFlightSelection, saveFareRevalidation } from "@/lib/flights/selection-storage";
import type { FareRevalidationResponse, StoredFlightSelection } from "@/lib/flights/types";
import { apiRequest } from "@/lib/api/client";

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

export const Route = createFileRoute("/agent/flights/review")({
  validateSearch: searchSchema,
  component: FlightReview,
});

type Passenger = {
  type: "adult" | "child";
  title: string;
  firstName: string;
  lastName: string;
  gender: "Male" | "Female";
  dateOfBirth: string;
  nationality: string;
  passportNumber: string;
  passportExpiry: string;
  passportIssuingCountry: string;
};

type BookingDetails = {
  passengers: Passenger[];
  contact: {
    email: string;
    phone: string;
    phoneCountryCode: string;
    countryCode: string;
    cityName?: string;
  };
  savedAt: string;
};

type BookingCreationResponse = {
  id: string;
  bookingReference: string;
  supplierBookingReference?: string | null;
  status: string;
  paymentStatus: string;
  totalAmount: number | string;
  currency: string;
  wallet?: {
    status?: string;
  };
  walletReservationStatus?: string;
  supplierResponse?: unknown;
};
const BOOKING_ATTEMPT_KEY = "tripflyer_booking_attempt_key";

function getBookingAttemptKey(): string {
  let key = sessionStorage.getItem(BOOKING_ATTEMPT_KEY);

  if (!key) {
    key = crypto.randomUUID();
    sessionStorage.setItem(BOOKING_ATTEMPT_KEY, key);
  }

  return key;
}

function FlightReview() {
  const navigate = useNavigate();
  const {
    from = "DAC",
    to = "DXB",
    flight,
    tripType = "round-trip",
    departure = "",
    returnDate = "",
    adults = 1,
    children = 0,
    cabin = "Economy",
  } = Route.useSearch();

  const [bookingDetails, setBookingDetails] = useState<BookingDetails | null>(null);
  const [message, setMessage] = useState("");
  const [repriceResult, setRepriceResult] = useState<FareRevalidationResponse | null>(null);
  const [isRepricing, setIsRepricing] = useState(false);
  const [showProfileRequiredDialog, setShowProfileRequiredDialog] = useState(false);
  const [isBooking, setIsBooking] = useState(false);
  const [flightSelection, setFlightSelection] = useState<StoredFlightSelection | null>(null);

  // Load passenger details saved by the Passenger page.
  useEffect(() => {
    const stored = sessionStorage.getItem("tripflyer_booking_details");

    if (stored) {
      try {
        setBookingDetails(JSON.parse(stored) as BookingDetails);
      } catch {
        setBookingDetails(null);
      }
    } else {
      setBookingDetails(null);
    }
  }, []);

  // Load the selected flight and any previously saved RePrice response.
  useEffect(() => {
    const selection = getFlightSelection();

    if (selection && selection.offer.offerId === flight) {
      setFlightSelection(selection);
      setRepriceResult(selection.reprice ?? null);
    } else {
      setFlightSelection(null);
      setRepriceResult(null);
    }
  }, [flight]);

  const offer = flightSelection?.offer;

  const outboundSegments = offer?.outbound.segments ?? [];
  const outboundFirst = outboundSegments[0];
  const outboundLast = outboundSegments[outboundSegments.length - 1];
  const displayedFare = repriceResult?.fare ?? offer?.fare;

  const selectedFlight = offer
    ? {
        airline: offer.airline.name,
        code: offer.airline.code,
        price: displayedFare?.total ?? offer.fare.total,
        refundable: offer.refundable,
        dep: outboundFirst?.departure.match(/\d{2}:\d{2}/)?.[0] ?? "—",
        arr: outboundLast?.arrival.match(/\d{2}:\d{2}/)?.[0] ?? "—",
        dur: offer.outbound.duration || "Duration unavailable",
        bag: offer.baggage.checked,
      }
    : undefined;

  const totalFare = displayedFare?.total ?? 0;
  const baseFare = displayedFare?.baseFare ?? 0;
  const taxes = displayedFare?.taxes ?? 0;
  const ait = displayedFare?.ait ?? 0;
  const currency = displayedFare?.currency ?? "BDT";

  const passengerCount = adults + children;

  const formatPrice = (amount: number) => `৳${amount.toLocaleString("en-BD")}`;

  if (!bookingDetails) {
    return (
      <>
        <PageHeader
          eyebrow="Booking"
          title="Review & Checkout"
          description="Review your flight and passenger information."
        />

        <Card className="p-6">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 size-5 text-warning" />
            <div>
              <h2 className="font-semibold">Passenger details not found</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Please return to the passenger details page and save your information before
                continuing.
              </p>
            </div>
          </div>
        </Card>
      </>
    );
  }

  if (!selectedFlight) {
    return (
      <>
        <PageHeader
          eyebrow="Booking"
          title="Review & Checkout"
          description="Review your flight and passenger information."
        />
        <Card className="p-6">
          <p className="text-sm text-muted-foreground">
            The selected flight could not be found. Please search and select a flight again.
          </p>
        </Card>
      </>
    );
  }

  const handleContinue = async () => {
    if (!bookingDetails || !selectedFlight || !flightSelection) {
      setMessage("Passenger or flight details are missing.");
      return;
    }

    // Stage 1: Revalidate the supplier fare.
    if (!repriceResult) {
      const providerReferences = flightSelection.offer.providerReferences;

      if (
        !providerReferences?.uniqueTransID ||
        !providerReferences.itemCodeRef ||
        !providerReferences.segmentCodeRefs?.length
      ) {
        setMessage(
          "The selected flight is missing supplier references. Please search and select it again.",
        );
        return;
      }

      setIsRepricing(true);
      setMessage("");

      try {
        const result = await apiRequest<FareRevalidationResponse>("/flights/revalidate", {
          method: "POST",
          body: {
            searchId: flightSelection.searchId,
            offerId: flightSelection.offer.offerId,
            providerReferences: {
              uniqueTransID: providerReferences.uniqueTransID,
              itemCodeRef: providerReferences.itemCodeRef,
              segmentCodeRefs: providerReferences.segmentCodeRefs,
            },
          },
        });

        if (!result.available || !result.bookable) {
          setMessage("This flight is no longer available for booking. Please search again.");
          return;
        }

        saveFareRevalidation(result);
        setRepriceResult(result);

        setFlightSelection((current) =>
          current
            ? {
                ...current,
                reprice: result,
              }
            : current,
        );

        setMessage(
          result.priceChanged
            ? "The airline has updated the fare. Review the new total, then confirm to create your booking."
            : "The supplier fare is verified. Confirm below to create your booking.",
        );

        return;
      } catch (error) {
        setMessage(
          error instanceof Error
            ? error.message
            : "Could not verify the flight fare. Please try again.",
        );
        return;
      } finally {
        setIsRepricing(false);
      }
    }

    // Stage 2: The agent explicitly confirms the latest supplier fare.
    if (!repriceResult.available || !repriceResult.bookable) {
      setMessage("This flight is no longer available. Please search again.");
      return;
    }

    setIsBooking(true);
    setMessage("");

    try {
      const result = await apiRequest<BookingCreationResponse>("/flights/book", {
        method: "POST",
        body: {
          bookingAttemptKey: getBookingAttemptKey(),
          searchId: flightSelection.searchId,
          offerId: flightSelection.offer.offerId,
          acceptedFare: repriceResult.fare.total,
          acceptedCurrency: repriceResult.fare.currency,

          passengers: bookingDetails.passengers.map((passenger) => ({
            type: passenger.type === "adult" ? "ADULT" : "CHILD",
            title: passenger.title.toUpperCase(),
            firstName: passenger.firstName.trim(),
            lastName: passenger.lastName.trim(),
            gender: passenger.gender,
            dateOfBirth: passenger.dateOfBirth,
            nationality: passenger.nationality.toUpperCase(),
            passportNumber: passenger.passportNumber.trim(),
            passportExpiryDate: passenger.passportExpiry,
            passportIssuingCountry: passenger.passportIssuingCountry.toUpperCase(),
          })),

          email: bookingDetails.contact.email,
          phone: bookingDetails.contact.phone,
          phoneCountryCode: bookingDetails.contact.phoneCountryCode,
          countryCode: bookingDetails.contact.countryCode.toUpperCase(),
          cityName: bookingDetails.contact.cityName ?? "",
        },
      });

      sessionStorage.setItem("tripflyer_booking_result", JSON.stringify(result));

      await navigate({
        to: "/agent/flights/confirmation",
      });
    } catch (error) {
      sessionStorage.setItem(
        "tripflyer_booking_error",
        JSON.stringify({
          message:
            error instanceof Error ? error.message : "We could not confirm the booking result.",
        }),
      );

      await navigate({
        to: "/agent/flights/error",
      });
    } finally {
      setIsBooking(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Booking"
        title="Review & Checkout"
        description="Review all flight and passenger details before proceeding."
      />
      {/* Progress */}
      <div className="mb-6 grid grid-cols-5 gap-2">
        {["Search", "Flight Selection", "Passengers", "Review", "Confirmation"].map(
          (step, index) => {
            const completed = index < 3;
            const current = index === 3;

            return (
              <div key={step} className="min-w-0">
                <div
                  className={`mb-2 h-1.5 rounded-full ${
                    completed || current ? "bg-primary" : "bg-muted"
                  }`}
                />
                <p
                  className={`text-center text-[10px] font-medium sm:text-xs ${
                    current
                      ? "text-primary"
                      : completed
                        ? "text-foreground"
                        : "text-muted-foreground"
                  }`}
                >
                  {index + 1}. {step}
                </p>
              </div>
            );
          },
        )}
      </div>
      {/* Flight summary */}
      <Card className="mb-6 overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/30 px-5 py-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Selected flight
            </p>
            <h2 className="mt-1 text-lg font-bold">{selectedFlight.airline}</h2>
            <p className="text-xs text-muted-foreground">{selectedFlight.code}</p>
          </div>

          <div className="text-right">
            <p className="text-xl font-bold">{formatPrice(selectedFlight.price)}</p>
            <span className="rounded-full bg-warning/10 px-3 py-1 text-xs font-semibold text-warning">
              Sample fare
            </span>
          </div>
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 p-5">
          <div>
            <p className="font-display text-2xl font-bold">{from}</p>
            <p className="mt-1 text-sm font-semibold">{selectedFlight.dep}</p>
            {departure && <p className="mt-1 text-xs text-muted-foreground">{departure}</p>}
          </div>

          <div className="flex min-w-0 flex-col items-center gap-1">
            <span className="text-xs text-muted-foreground">{selectedFlight.dur}</span>
            <div className="flex w-full items-center gap-2">
              <div className="h-px flex-1 bg-border" />
              <Plane className="size-4 shrink-0 text-primary" />
              <div className="h-px flex-1 bg-border" />
            </div>
            <span className="text-xs text-muted-foreground">Sample itinerary</span>
          </div>

          <div className="text-right">
            <p className="font-display text-2xl font-bold">{to}</p>
            <p className="mt-1 text-sm font-semibold">{selectedFlight.arr}</p>
            {tripType === "round-trip" && returnDate && (
              <p className="mt-1 text-xs text-muted-foreground">Return: {returnDate}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-border px-5 py-4 text-xs text-muted-foreground">
          <span>{tripType === "round-trip" ? "Round trip" : "One way"}</span>
          <span>{passengerCount} passenger(s)</span>
          <span>{cabin}</span>
          <span>{selectedFlight.bag} baggage</span>
          <span>{selectedFlight.refundable ? "Refundable" : "Non-refundable"}</span>
        </div>
      </Card>
      {/* Passenger details */}
      <Card className="mb-6 p-5">
        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-xl bg-primary/10 p-2.5">
            <UserRound className="size-5 text-primary" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold">Passenger details</h2>
            <p className="text-xs text-muted-foreground">
              {bookingDetails.passengers.length} passenger(s)
            </p>
          </div>
        </div>

        <div className="space-y-4">
          {bookingDetails.passengers.map((passenger, index) => (
            <div key={`${passenger.type}-${index}`} className="rounded-xl border border-border p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-semibold">
                  {passenger.type === "adult" ? "Adult" : "Child"}{" "}
                  {
                    bookingDetails.passengers
                      .slice(0, index + 1)
                      .filter((item) => item.type === passenger.type).length
                  }
                </h3>
                <span className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">
                  {passenger.type}
                </span>
              </div>

              <div className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs text-muted-foreground">Full name</p>
                  <p className="font-medium">
                    {passenger.title} {passenger.firstName} {passenger.lastName}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Date of birth</p>
                  <p className="font-medium">{passenger.dateOfBirth}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Gender</p>
                  <p className="font-medium">{passenger.gender}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Nationality</p>
                  <p className="font-medium">{passenger.nationality}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Passport number</p>
                  <p className="font-medium">{passenger.passportNumber}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Passport issuing country</p>
                  <p className="font-medium">{passenger.passportIssuingCountry}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Passport expiry</p>
                  <p className="font-medium">{passenger.passportExpiry}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>
      {/* Contact information */}
      <Card className="mb-6 p-5">
        <div className="mb-4 flex items-center gap-3">
          <div className="rounded-xl bg-primary/10 p-2.5">
            <Mail className="size-5 text-primary" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold">Booking contact</h2>
            <p className="text-xs text-muted-foreground">Contact details for booking updates</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-xl bg-muted/40 p-4">
            <Mail className="size-4 text-muted-foreground" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Email</p>
              <p className="break-all text-sm font-medium">{bookingDetails.contact.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-muted/40 p-4">
            <Phone className="size-4 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Phone</p>
              <p className="text-sm font-medium">{bookingDetails.contact.phone}</p>
            </div>
          </div>
        </div>
      </Card>
      {/* Fare breakdown */}
      <Card className="mb-6 p-5">
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
          The amount displayed is the latest fare returned by the supplier during fare revalidation.
          The booking request will use this verified amount.
        </p>
      </Card>
      {/* Booking notice */}
      <div className="mb-6 flex gap-3 rounded-xl border border-border bg-muted/30 p-4">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" />
        <div>
          <p className="text-sm font-semibold">Review before booking</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Please verify all passenger names and passport information. Incorrect details may cause
            problems during ticket issuance.
          </p>
        </div>
      </div>
      {message && (
        <div className="mb-5 flex gap-3 rounded-xl bg-warning/10 p-4 text-sm">
          <AlertCircle className="size-5 shrink-0 text-warning" />
          <p>{message}</p>
        </div>
      )}
      {repriceResult?.priceChanged && (
        <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 size-5 shrink-0" />

            <div>
              <p className="font-semibold">Updated flight fare</p>

              <p className="mt-1">
                The airline returned a different fare from the original search. Please review the
                updated amount before continuing.
              </p>

              <p className="mt-2 font-semibold">
                New total: {formatPrice(repriceResult.fare.total)}
              </p>
            </div>
          </div>
        </div>
      )}
      <div className="flex flex-col-reverse items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-xs text-muted-foreground">
          The booking will be submitted to the supplier only after you confirm the verified fare.
        </p>

        <button
          type="button"
          onClick={handleContinue}
          disabled={isRepricing || isBooking}
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isRepricing
            ? "Checking supplier fare..."
            : isBooking
              ? "Creating booking..."
              : repriceResult
                ? repriceResult.priceChanged
                  ? "Accept updated fare & create booking"
                  : "Confirm fare & create booking"
                : "Check current supplier fare"}

          <CheckCircle2 className="size-4" />
        </button>
      </div>

      {showProfileRequiredDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="presentation"
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="profile-required-title"
            aria-describedby="profile-required-description"
          >
            <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-orange-100 text-orange-600">
              <AlertCircle className="size-6" />
            </div>

            <h2 id="profile-required-title" className="text-lg font-bold text-foreground">
              Complete your agent profile
            </h2>

            <p
              id="profile-required-description"
              className="mt-2 text-sm leading-6 text-muted-foreground"
            >
              Your profile is incomplete. Please complete your business information and upload all
              required documents before booking flights.
            </p>

            <div className="mt-5 space-y-3 rounded-xl bg-muted/50 p-4 text-sm">
              <div className="flex items-start gap-3">
                <UserRound className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <p className="font-semibold text-foreground">Business profile</p>
                  <p className="text-muted-foreground">
                    Make sure your business and owner information is complete.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <FileText className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <p className="font-semibold text-foreground">Required documents</p>
                  <p className="text-muted-foreground">
                    Upload your NID, TIN certificate, Civil Aviation certificate, Trade License, and
                    Owner Picture.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => setShowProfileRequiredDialog(false)}
                className="h-11 flex-1 rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-muted"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowProfileRequiredDialog(false);
                  navigate({ to: "/agent/profile" });
                }}
                className="h-11 flex-1 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-dark"
              >
                Complete Profile
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
