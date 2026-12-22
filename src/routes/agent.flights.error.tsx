import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/agent/flights/error")({
  component: BookingErrorPage,
});

function BookingErrorPage() {
  const [message, setMessage] = useState(
    "We could not confirm your booking result.",
  );

  useEffect(() => {
    const stored = sessionStorage.getItem("tripflyer_booking_error");

    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (parsed.message) setMessage(parsed.message);
      } catch {
        // Keep the default message.
      }
    }
  }, []);

  return (
    <div className="mx-auto flex min-h-[65vh] max-w-2xl items-center justify-center px-4">
      <div className="w-full rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-red-100 text-3xl text-red-600">
          !
        </div>

        <h1 className="text-2xl font-bold">
          Booking result could not be confirmed
        </h1>

        <p className="mt-4 text-muted-foreground">{message}</p>

        <div className="mt-6 rounded-xl bg-amber-50 p-4 text-left text-sm text-amber-900">
          <strong>Please do not submit another booking request.</strong>
          <p className="mt-2">
            Your request may already have reached the flight supplier.
            Check your booking history or contact the TripFlyer Admin team
            to verify its status.
          </p>
        </div>
      </div>
    </div>
  );
}