import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Plane, UserRound, CreditCard, Ticket } from "lucide-react";
import { StatusBadge } from "@/components/brand";
import { ConfirmDialog, ErrorState, PageHeader, PanelShell, Skeleton } from "@/components/panel";
import { bookingsApi } from "@/lib/api/bookings";
import { isApiConfigured } from "@/lib/api/client";

export const Route = createFileRoute("/admin/bookings_/$bookingId")({
  head: () => ({
    meta: [{ title: "Booking Details — TripFlyer Admin" }, { name: "robots", content: "noindex" }],
  }),
  component: () => (
    <PanelShell area="admin">
      <AdminBookingDetails />
    </PanelShell>
  ),
});

function formatMoney(amount: string | number, currency: string) {
  const value = Number(amount);

  if (!Number.isFinite(value)) return `${amount} ${currency}`;

  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: currency || "BDT",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatDate(value?: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(value?: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-5">
      <div className="mb-5 flex items-center gap-2 border-b border-border pb-3">
        {icon}
        <h2 className="font-semibold">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Info({ label, value }: { label: string; value?: string | number | null | undefined }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 break-words text-sm font-medium">{value || "—"}</p>
    </div>
  );
}

function AdminBookingDetails() {
  const { bookingId } = Route.useParams();
  const queryClient = useQueryClient();
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [issueTicketDialogOpen, setIssueTicketDialogOpen] = useState(false);
  const apiConfigured = isApiConfigured();

  const bookingQuery = useQuery({
    queryKey: ["admin", "booking", bookingId],
    queryFn: ({ signal }) => bookingsApi.getAdminBooking(bookingId, signal),
    enabled: apiConfigured,
    retry: false,
  });

  if (!apiConfigured) {
    return (
      <ErrorState error={new Error("Backend API is not configured. Check VITE_API_BASE_URL.")} />
    );
  }

  if (bookingQuery.isPending) return <Skeleton />;

  if (bookingQuery.isError) {
    return <ErrorState error={bookingQuery.error} onRetry={() => bookingQuery.refetch()} />;
  }

  const booking = bookingQuery.data;
  const segments = booking.offer?.segments ?? [];

  const ownerName = [booking.user?.firstName, booking.user?.lastName].filter(Boolean).join(" ");

  return (
    <div className="space-y-6">
      <Link
        to="/admin/bookings"
        search={{
          status: "",
          statuses: "",
          paymentStatus: "",
          ticketStatus: "",
          issuedToday: "",
          ticketFailureFollowedUp: "",
        }}
        className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-primary"
      >
        <ArrowLeft className="size-4" />
        Back to Bookings
      </Link>

      <PageHeader
        eyebrow="Booking Management"
        title="Booking Details"
        description={`Booking reference: ${booking.bookingReference}`}
      />

      {/* Booking overview */}
      <section className="rounded-2xl border border-border bg-surface p-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs text-muted-foreground">Booking Reference</p>
            <h2 className="mt-1 font-mono text-xl font-bold text-primary">
              {booking.bookingReference}
            </h2>

            <p className="mt-2 text-xs text-muted-foreground">
              Created {formatDateTime(booking.createdAt)}
            </p>

            {booking.supplierBookingReference && (
              <p className="mt-2 text-sm">
                Supplier reference:{" "}
                <span className="font-mono font-semibold">{booking.supplierBookingReference}</span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-4">
            <div>
              <p className="mb-2 text-xs text-muted-foreground">Booking Status</p>
              <StatusBadge status={booking.status} />
            </div>

            <div>
              <p className="mb-2 text-xs text-muted-foreground">Payment Status</p>
              <StatusBadge status={booking.paymentStatus} />
            </div>
          </div>
        </div>
      </section>
      {/* Booking Actions */}
      {booking.agent && booking.status === "BOOKED" && booking.paymentStatus === "PENDING" && (
        <Section title="Booking Actions" icon={<CreditCard className="size-5 text-primary" />}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold">Approve Booking Payment</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Allocate the booking amount from this agent's available wallet balance.
              </p>
              <p className="mt-2 text-sm font-semibold">
                Required: {formatMoney(booking.totalAmount, booking.currency)}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setApproveDialogOpen(true)}
              className="rounded-xl bg-success px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              Approve Payment
            </button>
          </div>
        </Section>
      )}

      {/* Ticket Issuance Action */}
      {booking.agent &&
        booking.status === "TICKETING_PENDING" &&
        booking.paymentStatus === "SUCCESS" && (
          <Section title="Ticket Issuance" icon={<Ticket className="size-5 text-primary" />}>
            {booking.ticketIssuanceLockedAt ? (
              <div role="alert" className="rounded-xl border border-border bg-muted/40 p-4">
                <p className="font-semibold">Ticket issuance requires reconciliation</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  A ticket issuance attempt has already been recorded. Check the supplier's ticket
                  status before taking further action. Do not retry automatically.
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Attempt recorded: {formatDateTime(booking.ticketIssuanceLockedAt)}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold">Issue Flight Ticket</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Payment is approved and wallet funds are reserved. This action will request
                    ticket issuance from FirstTrip.
                  </p>
                  <p className="mt-2 text-sm font-semibold">
                    Booking Amount: {formatMoney(booking.totalAmount, booking.currency)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIssueTicketDialogOpen(true)}
                  className="rounded-xl bg-success px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
                >
                  Issue Ticket
                </button>
              </div>
            )}
          </Section>
        )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Agent/customer */}
        <Section
          title="Agent / Customer Information"
          icon={<UserRound className="size-5 text-primary" />}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Info label="Name" value={ownerName} />
            <Info label="Email" value={booking.user?.email} />
            <Info label="Phone" value={booking.user?.phone} />
            <Info label="Account Type" value={booking.agent ? "Agent" : "Direct Customer"} />
            {booking.agent && (
              <>
                <Info label="Company" value={booking.agent.companyName} />
                <Info label="Business Type" value={booking.agent.businessType} />
                <Info
                  label="Location"
                  value={[booking.agent.city, booking.agent.country].filter(Boolean).join(", ")}
                />
                <Info label="Verification" value={booking.agent.verificationStatus} />
              </>
            )}
          </div>
        </Section>

        {/* Fare */}
        <Section title="Booking Fare" icon={<CreditCard className="size-5 text-primary" />}>
          <div className="space-y-4">
            <Info
              label="Total Booking Amount"
              value={formatMoney(booking.totalAmount, booking.currency)}
            />
            <Info label="Currency" value={booking.currency} />
            <Info label="Booking Date" value={formatDateTime(booking.createdAt)} />
            <p className="text-xs text-muted-foreground">
              This is the persisted booking total. A detailed base fare, tax and markup breakdown
              requires additional API fields.
            </p>
          </div>
        </Section>
      </div>

      {/* Flight itinerary */}
      <Section title="Flight Itinerary" icon={<Plane className="size-5 text-primary" />}>
        <div className="mb-5 grid gap-4 sm:grid-cols-3">
          <Info label="Origin" value={booking.search?.origin} />
          <Info label="Destination" value={booking.search?.destination} />
          <Info label="Trip Type" value={booking.search?.tripType} />
          <Info label="Departure Date" value={formatDate(booking.search?.departureDate)} />
          <Info label="Return Date" value={formatDate(booking.search?.returnDate)} />
          <Info label="Airline" value={booking.offer?.airlineName || booking.offer?.airlineCode} />
        </div>

        {segments.length > 0 ? (
          <div className="space-y-3">
            {segments.map((segment, index) => (
              <div
                key={`${segment.sequence ?? index}-${segment.flightNumber ?? ""}`}
                className="rounded-xl border border-border p-4"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold">Segment {index + 1}</span>
                  <span className="text-xs text-muted-foreground">
                    {segment.airlineCode} {segment.flightNumber}
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Info
                    label="Departure"
                    value={`${segment.departureAirport || "—"} · ${formatDateTime(segment.departureTime)}`}
                  />
                  <Info
                    label="Arrival"
                    value={`${segment.arrivalAirport || "—"} · ${formatDateTime(segment.arrivalTime)}`}
                  />
                  <Info label="Cabin" value={segment.cabinClass} />
                  <Info
                    label="Duration"
                    value={
                      segment.durationMinutes != null ? `${segment.durationMinutes} minutes` : "—"
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No flight segment information available.</p>
        )}
      </Section>

      {/* Passengers */}
      <Section
        title={`Passengers (${booking.passengers?.length ?? 0})`}
        icon={<UserRound className="size-5 text-primary" />}
      >
        <div className="space-y-3">
          {booking.passengers?.length ? (
            booking.passengers.map((passenger, index) => (
              <div
                key={passenger.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4"
              >
                <div>
                  <p className="font-semibold">
                    {passenger.title ? `${passenger.title} ` : ""}
                    {passenger.firstName} {passenger.lastName}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">Passenger {index + 1}</p>
                </div>
                <StatusBadge status={passenger.type} />
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">No passenger records found.</p>
          )}
        </div>
      </Section>

      {/* Payments */}
      <Section title="Payment History" icon={<CreditCard className="size-5 text-primary" />}>
        {booking.payments?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="py-3 pr-4">Date</th>
                  <th className="py-3 pr-4">Amount</th>
                  <th className="py-3 pr-4">Gateway</th>
                  <th className="py-3 pr-4">Transaction ID</th>
                  <th className="py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {booking.payments.map((payment) => (
                  <tr key={payment.id}>
                    <td className="py-3 pr-4">{formatDateTime(payment.createdAt)}</td>
                    <td className="py-3 pr-4 font-medium">
                      {formatMoney(payment.amount, payment.currency)}
                    </td>
                    <td className="py-3 pr-4">{payment.gateway || "—"}</td>
                    <td className="py-3 pr-4 font-mono text-xs">{payment.transactionId || "—"}</td>
                    <td className="py-3">
                      <StatusBadge status={payment.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No payment records found.</p>
        )}
      </Section>

      {/* Tickets */}
      <Section title="Ticket Information" icon={<Ticket className="size-5 text-primary" />}>
        {booking.tickets?.length ? (
          <div className="space-y-3">
            {booking.tickets.map((ticket, index) => {
              const passenger = booking.passengers.find((item) => item.id === ticket.passengerId);

              return (
                <div
                  key={ticket.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4"
                >
                  <div>
                    <p className="text-sm font-semibold">
                      {passenger
                        ? `${passenger.firstName} ${passenger.lastName}`
                        : `Ticket ${index + 1}`}
                    </p>
                    <p className="mt-1 font-mono text-xs text-muted-foreground">
                      Ticket: {ticket.ticketNumber || "Not issued"}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Airline PNR: {ticket.airlinePnr || "—"}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Issued: {formatDateTime(ticket.issuedAt)}
                    </p>
                  </div>
                  <StatusBadge status={ticket.status} />
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No ticket records found.</p>
        )}
      </Section>
      <ConfirmDialog
        open={approveDialogOpen}
        onOpenChange={setApproveDialogOpen}
        title="Approve booking payment?"
        description={
          <>
            You are about to allocate <b>{formatMoney(booking.totalAmount, booking.currency)}</b>{" "}
            from <b>{booking.agent?.companyName}</b>'s available wallet balance.
            <p className="mt-2 text-sm">
              The amount will be reserved for this booking. Ticket issuance will remain a separate
              operation.
            </p>
          </>
        }
        confirmLabel="Approve Payment"
        onConfirm={async () => {
          const response = await bookingsApi.allocatePayment(booking.id);

          if (response.success === false || response.status === "PAYMENT_REQUIRED") {
            const available = formatMoney(
              response.availableBalance ?? 0,
              response.currency || booking.currency,
            );

            const required = formatMoney(
              response.requiredAmount ?? booking.totalAmount,
              response.currency || booking.currency,
            );

            throw new Error(
              response.message ||
                `Insufficient wallet balance. Available: ${available}. Required: ${required}.`,
            );
          }

          await queryClient.invalidateQueries({
            queryKey: ["admin"],
          });

          toast.success("Booking payment approved and wallet funds reserved.");
        }}
      />
      <ConfirmDialog
        open={issueTicketDialogOpen}
        onOpenChange={setIssueTicketDialogOpen}
        title="Confirm ticket issuance?"
        description={
          <>
            You are about to issue tickets for booking <b>{booking.bookingReference}</b>.
            <p className="mt-2 text-sm">
              FirstTrip will be contacted to issue tickets for all passengers. The reserved wallet
              amount will be captured only after successful ticket issuance is confirmed.
            </p>
            <p className="mt-2 text-sm font-semibold text-error">
              Do not repeat this operation if the supplier response is uncertain.
            </p>
          </>
        }
        confirmLabel="Confirm & Issue Ticket"
        disabled={Boolean(booking.ticketIssuanceLockedAt)}
        onConfirm={async () => {
          try {
            const response = await bookingsApi.issueTicket(booking.id);

            if (response.status !== "TICKETED") {
              throw new Error(
                "Ticket issuance was not confirmed. Please refresh and verify the booking status.",
              );
            }

            await queryClient.invalidateQueries({
              queryKey: ["admin"],
            });

            toast.success("Tickets issued successfully.");
          } catch (error) {
            // Refresh the booking to check whether the backend recorded
            // an issuance attempt and locked further attempts.
            await queryClient.invalidateQueries({
              queryKey: ["admin", "booking", booking.id],
            });

            throw error;
          }
        }}
      />
    </div>
  );
}
