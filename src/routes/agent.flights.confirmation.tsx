import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Plane,
  UserRound,
  Wallet,
  Ticket,
  ShieldCheck,
} from "lucide-react";
import { PageHeader, Card } from "@/components/panel";

export const Route = createFileRoute("/agent/flights/confirmation")({
  component: BookingConfirmation,
});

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
};

function BookingConfirmation() {
  const navigate = useNavigate();
  const [booking, setBooking] = useState<BookingCreationResponse | null>(null);

  useEffect(() => {
    const stored = sessionStorage.getItem("tripflyer_booking_result");

    if (!stored) {
      setBooking(null);
      return;
    }

    try {
      setBooking(JSON.parse(stored) as BookingCreationResponse);
    } catch {
      setBooking(null);
    }
  }, []);

  const formatStatus = (value?: string) =>
    value
      ? value
          .toLowerCase()
          .replace(/_/g, " ")
          .replace(/\b\w/g, (letter) => letter.toUpperCase())
      : "Not available";

  const walletStatus =
    booking?.wallet?.status ?? booking?.walletReservationStatus ?? "Not reserved";

  const isTicketed = booking?.status === "TICKETED";

  const amount = booking
    ? Number(booking.totalAmount).toLocaleString("en-BD", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : "";

  return (
    <>
      <PageHeader
        eyebrow="Booking"
        title="Booking Confirmation"
        description="Your TripFlyer booking request and current payment status."
      />

      <div className="mb-6 grid grid-cols-5 gap-2">
        {[
          "Search",
          "Flight Selection",
          "Passenger Details",
          "Review & Checkout",
          "Booking Confirmation",
        ].map((step, index) => (
          <div key={step} className="min-w-0">
            <div
              className={`mb-2 h-1.5 rounded-full ${
                booking ? "bg-primary" : index === 4 ? "bg-muted" : "bg-primary"
              }`}
            />
            <p
              className={`text-center text-[10px] font-medium sm:text-xs ${
                index === 4 ? "text-primary" : "text-foreground"
              }`}
            >
              {index + 1}. {step}
            </p>
          </div>
        ))}
      </div>

      {!booking ? (
        <Card className="mb-6 p-6">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 size-6 text-warning" />
            <div>
              <h2 className="font-semibold">Booking result not found</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                No booking response is available in this browser session. Please return to your
                booking flow and check your booking history before submitting another request.
              </p>
            </div>
          </div>
        </Card>
      ) : (
        <>
          <Card className="mb-6 overflow-hidden p-0">
            <div className="border-b border-border bg-primary/5 p-6 text-center">
              <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-full bg-primary/10">
                {isTicketed ? (
                  <CheckCircle2 className="size-7 text-primary" />
                ) : (
                  <AlertCircle className="size-7 text-warning" />
                )}
              </div>

              <h2 className="font-display text-xl font-bold">
                {isTicketed ? "Ticket issued" : "Booking request submitted"}
              </h2>

              <p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground">
                {isTicketed
                  ? "Your flight ticket has been issued."
                  : "The supplier booking response has been received. Check the booking, wallet and payment statuses below for the next step."}
              </p>

              <span className="mt-4 inline-flex rounded-full bg-primary/10 px-4 py-1.5 text-xs font-semibold text-primary">
                {formatStatus(booking.status)}
              </span>
            </div>

            <div className="grid gap-4 p-5 sm:grid-cols-3">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-muted p-3">
                  <Plane className="size-5 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Booking status</p>
                  <p className="text-sm font-semibold">{formatStatus(booking.status)}</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-muted p-3">
                  <Wallet className="size-5 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Payment status</p>
                  <p className="text-sm font-semibold">{formatStatus(booking.paymentStatus)}</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-muted p-3">
                  <Ticket className="size-5 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Ticket status</p>
                  <p className="text-sm font-semibold">{isTicketed ? "Issued" : "Not issued"}</p>
                </div>
              </div>
            </div>
          </Card>

          <Card className="mb-6 p-5">
            <h2 className="font-display text-lg font-bold">Booking reference</h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-muted/30 p-4">
                <p className="text-xs text-muted-foreground">TripFlyer booking number</p>
                <p className="mt-2 break-all font-mono text-lg font-bold">
                  {booking.bookingReference}
                </p>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-4">
                <p className="text-xs text-muted-foreground">Supplier booking reference</p>
                <p className="mt-2 break-all font-mono text-lg font-bold">
                  {booking.supplierBookingReference || "Pending supplier reference"}
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
              <span className="text-sm text-muted-foreground">Booking total</span>
              <span className="font-display text-xl font-bold">
                {booking.currency} {amount}
              </span>
            </div>
          </Card>

          <Card className="mb-6 p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-primary/10 p-3">
                <Wallet className="size-5 text-primary" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold">Wallet reservation</h2>
                <p className="text-xs text-muted-foreground">
                  Current reservation status for this booking
                </p>
              </div>
            </div>

            <p className="mt-4 text-sm font-semibold">{formatStatus(walletStatus)}</p>

            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              A wallet reservation holds the required funds while the booking progresses. It is not
              the same as final ticket payment capture.
            </p>
          </Card>

          <Card className="mb-6 p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-primary/10 p-3">
                <ShieldCheck className="size-5 text-primary" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold">What happens next?</h2>
                <p className="text-xs text-muted-foreground">
                  Follow the booking and payment status as it progresses.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              {[
                "TripFlyer booking reference created.",
                "Supplier booking response received.",
                "Payment verification and wallet processing.",
                "Ticket issuance after payment approval.",
              ].map((item, index) => (
                <div key={item} className="flex gap-3">
                  <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
                    {index + 1}
                  </div>
                  <p className="pt-1 text-sm text-muted-foreground">{item}</p>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={() => navigate({ to: "/agent/bookings" })}
          className="flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary-dark"
        >
          <UserRound className="size-4" />
          View My Bookings
        </button>
      </div>
    </>
  );
}
