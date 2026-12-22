import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader, PanelShell } from "@/components/panel";
import { apiRequest } from "@/lib/api/client";

type BookingStatus =
  | "BOOKING_PENDING"
  | "BOOKED"
  | "PAYMENT_PENDING"
  | "PAYMENT_SUCCESS"
  | "TICKETING_PENDING"
  | "TICKETED"
  | "TICKET_FAILED"
  | "CANCELLED"
  | "REFUNDED";

type PaymentStatus = "PENDING" | "SUCCESS" | "FAILED" | "REFUNDED";
type TicketStatus = "PENDING" | "ISSUED" | "FAILED" | "VOIDED" | "REFUNDED";

interface AgentBooking {
  id: string;
  bookingReference: string;
  supplierBookingReference?: string | null;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  totalAmount: string | number;
  currency: string;
  ticketNumber?: string | null;
  createdAt: string;
  search: {
    tripType: string;
    origin: string;
    destination: string;
    departureDate: string;
    returnDate?: string | null;
  };
  offer: {
    airlineCode: string;
    airlineName?: string | null;
    segments: {
      direction: string;
      sequence: number;
      airlineCode: string;
      airlineName?: string | null;
      flightNumber: string;
      departureAirport: string;
      departureAirportName?: string | null;
      arrivalAirport: string;
      arrivalAirportName?: string | null;
      departureAt: string;
      arrivalAt: string;
      durationMinutes?: number | null;
      cabinClass?: string | null;
      checkedBaggage?: string | null;
      cabinBaggage?: string | null;
    }[];
  };
  passengers: {
    id: string;
    type: string;
    title: string;
    firstName: string;
    lastName: string;
  }[];
  payments: {
    id: string;
    amount: string | number;
    currency: string;
    gateway: string;
    transactionId?: string | null;
    status: PaymentStatus;
    paidAt?: string | null;
    createdAt: string;
  }[];
  tickets: {
    id: string;
    passengerId: string;
    ticketNumber?: string | null;
    airlinePnr?: string | null;
    status: TicketStatus;
    issuedAt?: string | null;
  }[];
}

interface AgentBookingsResponse {
  items: AgentBooking[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const bookingStatuses: BookingStatus[] = [
  "BOOKING_PENDING",
  "BOOKED",
  "PAYMENT_PENDING",
  "PAYMENT_SUCCESS",
  "TICKETING_PENDING",
  "TICKETED",
  "TICKET_FAILED",
  "CANCELLED",
  "REFUNDED",
];

const paymentStatuses: PaymentStatus[] = ["PENDING", "SUCCESS", "FAILED", "REFUNDED"];

const ticketStatuses: TicketStatus[] = ["PENDING", "ISSUED", "FAILED", "VOIDED", "REFUNDED"];

function formatStatus(status?: string) {
  if (!status) return "—";
  return status
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function statusClass(status?: string) {
  switch (status) {
    case "BOOKED":
    case "SUCCESS":
    case "TICKETED":
    case "ISSUED":
      return "border border-green-200 bg-green-50 text-green-700";

    case "TICKETING_PENDING":
      return "border border-blue-200 bg-blue-50 text-blue-700";

    case "PENDING":
    case "BOOKING_PENDING":
    case "PAYMENT_PENDING":
      return "border border-amber-200 bg-amber-50 text-amber-700";

    case "FAILED":
    case "TICKET_FAILED":
    case "CANCELLED":
      return "border border-red-200 bg-red-50 text-red-700";

    case "REFUNDED":
    case "VOIDED":
      return "border border-slate-200 bg-slate-50 text-slate-600";

    default:
      return "border border-gray-200 bg-gray-50 text-gray-600";
  }
}

function StatusBadge({ status, label }: { status?: string; label?: string | undefined }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${statusClass(status)}`}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {label || formatStatus(status)}
    </span>
  );
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatDateTime(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatMoney(amount: string | number, currency: string) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return `${amount} ${currency}`;
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: currency || "BDT",
    maximumFractionDigits: 2,
  }).format(value);
}

function AgentBookingsPage() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [ticketStatus, setTicketStatus] = useState("");
  const [page, setPage] = useState(1);

  const limit = 10;

  const bookingsQuery = useQuery({
    queryKey: ["agent", "bookings", page, limit, search, status, paymentStatus, ticketStatus],
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });

      if (search) params.set("search", search);
      if (status) params.set("status", status);
      if (paymentStatus) params.set("paymentStatus", paymentStatus);
      if (ticketStatus) params.set("ticketStatus", ticketStatus);

      return apiRequest<AgentBookingsResponse>(`/bookings/agent?${params.toString()}`);
    },
  });

  const bookings = bookingsQuery.data?.items ?? [];
  const meta = bookingsQuery.data?.meta;

  function applySearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  function resetFilters() {
    setSearchInput("");
    setSearch("");
    setStatus("");
    setPaymentStatus("");
    setTicketStatus("");
    setPage(1);
  }

  return (
    <PanelShell area="agent">
      <PageHeader eyebrow="Booking" title="Bookings" />

      <div className="space-y-6">
        {/* Summary */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-sm text-muted-foreground">Total bookings</p>
            <p className="mt-2 text-2xl font-bold">{meta?.total ?? "—"}</p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-sm text-muted-foreground">Current page</p>
            <p className="mt-2 text-2xl font-bold">
              {meta ? `${meta.page} / ${Math.max(meta.totalPages, 1)}` : "—"}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-sm text-muted-foreground">Showing</p>
            <p className="mt-2 text-2xl font-bold">{bookings.length}</p>
          </div>
        </div>

        {/* Search and filters */}
        <div className="rounded-xl border border-border bg-card p-4">
          <form onSubmit={applySearch} className="flex flex-col gap-3 md:flex-row">
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search booking reference, PNR, passenger or airport..."
              className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-orange-500"
            />

            <button
              type="submit"
              className="rounded-lg bg-[#ea622e] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
            >
              Search
            </button>
          </form>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm"
            >
              <option value="">All booking statuses</option>
              {bookingStatuses.map((value) => (
                <option key={value} value={value}>
                  {formatStatus(value)}
                </option>
              ))}
            </select>

            <select
              value={paymentStatus}
              onChange={(event) => {
                setPaymentStatus(event.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm"
            >
              <option value="">All payment statuses</option>
              {paymentStatuses.map((value) => (
                <option key={value} value={value}>
                  {formatStatus(value)}
                </option>
              ))}
            </select>

            <select
              value={ticketStatus}
              onChange={(event) => {
                setTicketStatus(event.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm"
            >
              <option value="">All ticket statuses</option>
              {ticketStatuses.map((value) => (
                <option key={value} value={value}>
                  {formatStatus(value)}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="text-sm font-medium text-[#ea622e] hover:underline"
            >
              Clear filters
            </button>
          </div>
        </div>

        {/* Error */}
        {bookingsQuery.isError && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Could not load your bookings. Please refresh the page and try again.
            <button
              onClick={() => bookingsQuery.refetch()}
              className="ml-2 font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading */}
        {bookingsQuery.isLoading && (
          <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Loading your bookings...
          </div>
        )}

        {/* Empty */}
        {!bookingsQuery.isLoading && !bookingsQuery.isError && bookings.length === 0 && (
          <div className="rounded-xl border border-border bg-card px-6 py-14 text-center">
            <div className="text-3xl">✈</div>
            <h3 className="mt-3 font-semibold">No bookings found</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Your flight bookings will appear here.
            </p>
          </div>
        )}

        {/* Booking list */}
        {!bookingsQuery.isLoading && bookings.length > 0 && (
          <div className="space-y-4">
            {bookings.map((booking) => {
              const latestPayment = booking.payments[0];
              const firstSegment = booking.offer.segments[0];
              const lastSegment = booking.offer.segments[booking.offer.segments.length - 1];

              return (
                <article
                  key={booking.id}
                  className="overflow-hidden rounded-xl border border-border bg-card"
                >
                  <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-xs text-muted-foreground">Booking reference</p>
                      <p className="mt-1 font-bold text-[#ea622e]">{booking.bookingReference}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Created {formatDateTime(booking.createdAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                          Booking
                        </span>
                        <StatusBadge status={booking.status} />
                      </div>

                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                          Payment
                        </span>
                        <StatusBadge
                          status={booking.paymentStatus}
                          label={
                            booking.paymentStatus === "PENDING"
                              ? "Payment Pending"
                              : booking.paymentStatus === "SUCCESS"
                                ? "Payment Approved"
                                : undefined
                          }
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-5 p-4 lg:grid-cols-[1.5fr_1fr]">
                    <div className="space-y-4">
                      <div>
                        <p className="text-xs text-muted-foreground">Airline</p>
                        <p className="mt-1 font-semibold">
                          {booking.offer.airlineName || booking.offer.airlineCode}
                          <span className="ml-2 text-sm font-normal text-muted-foreground">
                            ({booking.offer.airlineCode})
                          </span>
                        </p>
                      </div>

                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                        <div>
                          <p className="text-xl font-bold">
                            {firstSegment?.departureAirport || booking.search.origin}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {formatDate(firstSegment?.departureAt)}
                          </p>
                        </div>

                        <div className="text-center text-xs text-muted-foreground">
                          <span>✈</span>
                          <div className="mt-1 h-px w-12 bg-border" />
                          <span>Flight</span>
                        </div>

                        <div className="text-right">
                          <p className="text-xl font-bold">
                            {lastSegment?.arrivalAirport || booking.search.destination}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {formatDate(lastSegment?.arrivalAt)}
                          </p>
                        </div>
                      </div>

                      <div>
                        <p className="text-xs text-muted-foreground">
                          Passengers ({booking.passengers.length})
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {booking.passengers.map((passenger) => (
                            <span
                              key={passenger.id}
                              className="rounded-md bg-muted px-2.5 py-1.5 text-xs font-medium"
                            >
                              {passenger.title} {passenger.firstName} {passenger.lastName}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4 rounded-lg bg-muted/40 p-4">
                      <div>
                        <p className="text-xs text-muted-foreground">Total amount</p>
                        <p className="mt-1 text-xl font-bold">
                          {formatMoney(booking.totalAmount, booking.currency)}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-muted-foreground">Payment</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <StatusBadge status={latestPayment?.status || booking.paymentStatus} />
                          {latestPayment && (
                            <span className="text-xs text-muted-foreground">
                              {latestPayment.gateway}
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        <p className="text-xs text-muted-foreground">Ticket status</p>
                        <div className="mt-1 flex flex-wrap gap-2">
                          {booking.tickets.length > 0 ? (
                            booking.tickets.map((ticket) => (
                              <StatusBadge key={ticket.id} status={ticket.status} />
                            ))
                          ) : (
                            <StatusBadge
                              status={
                                booking.status === "TICKETED"
                                  ? "ISSUED"
                                  : booking.status === "TICKET_FAILED"
                                    ? "FAILED"
                                    : "PENDING"
                              }
                            />
                          )}
                        </div>
                      </div>

                      {(booking.supplierBookingReference || booking.ticketNumber) && (
                        <div className="border-t border-border pt-3 text-xs">
                          {booking.supplierBookingReference && (
                            <p>
                              Supplier reference:{" "}
                              <span className="font-semibold">
                                {booking.supplierBookingReference}
                              </span>
                            </p>
                          )}
                          {booking.ticketNumber && (
                            <p className="mt-1">
                              Ticket number:{" "}
                              <span className="font-semibold">{booking.ticketNumber}</span>
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {meta && meta.totalPages > 1 && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Showing page {meta.page} of {meta.totalPages} ({meta.total} bookings)
            </p>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
                className="rounded-lg border border-border px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>

              <button
                type="button"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((current) => current + 1)}
                className="rounded-lg border border-border px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </PanelShell>
  );
}

export const Route = createFileRoute("/agent/bookings")({
  head: () => ({
    meta: [
      { title: "Bookings — TripFlyer Agent" },
      {
        name: "description",
        content: "Your agency's flight bookings and tickets.",
      },
      { property: "og:title", content: "Agent bookings — TripFlyer" },
      {
        property: "og:description",
        content: "Agency bookings and ticket management.",
      },
    ],
  }),
  component: AgentBookingsPage,
});
