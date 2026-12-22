import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { StatusBadge } from "@/components/brand";
import {
  EmptyState,
  ErrorState,
  PageHeader,
  PanelShell,
  Pager,
  Skeleton,
  td,
  th,
} from "@/components/panel";
import { bookingsApi } from "@/lib/api/bookings";
import { isApiConfigured } from "@/lib/api/client";

export const Route = createFileRoute("/admin/bookings")({
  validateSearch: (search: Record<string, unknown>) => ({
    status: typeof search["status"] === "string" ? search["status"] : "",
    statuses: typeof search["statuses"] === "string" ? search["statuses"] : "",
    paymentStatus: typeof search["paymentStatus"] === "string" ? search["paymentStatus"] : "",
    ticketStatus: typeof search["ticketStatus"] === "string" ? search["ticketStatus"] : "",
    issuedToday: typeof search["issuedToday"] === "string" ? search["issuedToday"] : "",
    ticketFailureFollowedUp:
      typeof search["ticketFailureFollowedUp"] === "string"
        ? search["ticketFailureFollowedUp"]
        : "",
  }),
  head: () => ({
    meta: [
      { title: "Bookings — TripFlyer Admin" },
      {
        name: "description",
        content: "Manage flight bookings and ticketing operations.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => (
    <PanelShell area="admin">
      <AdminBookings />
    </PanelShell>
  ),
});

const PER = 20;

const bookingStatuses: { label: string; value: BookingTabKey }[] = [
  { label: "All Bookings", value: "all" },
  { label: "New Bookings", value: "new" },
  { label: "Payment Approved", value: "approved" },
  { label: "Ticket Issued Today", value: "issued" },
  { label: "Ticket Failed", value: "failed" },
  { label: "Unresolved Failure", value: "unresolved" },
];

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

function formatMoney(amount: string | number, currency: string) {
  const value = Number(amount);

  if (!Number.isFinite(value)) return `${amount} ${currency}`;

  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: currency || "BDT",
    maximumFractionDigits: 2,
  }).format(value);
}

type BookingFilters = {
  status: string;
  statuses: string;
  paymentStatus: string;
  ticketStatus: string;
  ticketFailureFollowedUp: string;
  issuedToday: string;
};

const bookingTabFilters: Record<BookingTabKey, BookingFilters> = {
  all: {
    status: "",
    statuses: "",
    paymentStatus: "",
    ticketStatus: "",
    ticketFailureFollowedUp: "",
    issuedToday: "",
  },
  new: {
    status: "",
    statuses: "BOOKING_PENDING,BOOKED,PAYMENT_PENDING",
    paymentStatus: "",
    ticketStatus: "",
    ticketFailureFollowedUp: "",
    issuedToday: "",
  },
  approved: {
    status: "TICKETING_PENDING",
    statuses: "",
    paymentStatus: "SUCCESS",
    ticketStatus: "",
    ticketFailureFollowedUp: "",
    issuedToday: "",
  },
  issued: {
    status: "",
    statuses: "",
    paymentStatus: "",
    ticketStatus: "ISSUED",
    ticketFailureFollowedUp: "",
    issuedToday: "true",
  },
  failed: {
    status: "",
    statuses: "",
    paymentStatus: "",
    ticketStatus: "FAILED",
    ticketFailureFollowedUp: "",
    issuedToday: "",
  },
  unresolved: {
    status: "",
    statuses: "",
    paymentStatus: "",
    ticketStatus: "FAILED",
    ticketFailureFollowedUp: "false",
    issuedToday: "",
  },
};
type BookingTabKey = "all" | "new" | "approved" | "issued" | "failed" | "unresolved";

function AdminBookings() {
  const [search, setSearch] = useState("");
  const filters = Route.useSearch();
  const navigate = useNavigate({ from: "/admin/bookings" });
  const [page, setPage] = useState(1);

  const apiConfigured = isApiConfigured();

  const bookingsQuery = useQuery({
    queryKey: ["admin", "bookings", page, PER, search, filters],
    queryFn: ({ signal }) =>
      bookingsApi.getAdminBookings(
        {
          page,
          limit: PER,
          search: search.trim(),
          status: filters.status,
          statuses: filters.statuses,
          paymentStatus: filters.paymentStatus,
          ticketStatus: filters.ticketStatus,
          ticketFailureFollowedUp: filters.ticketFailureFollowedUp,
          issuedToday: filters.issuedToday,
        },
        signal,
      ),
    enabled: apiConfigured,
    retry: false,
  });

  const items = bookingsQuery.data?.items ?? [];
  const total = bookingsQuery.data?.meta.total;
  const hasNext = total !== undefined ? page * PER < total : items.length === PER;

  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Bookings"
        description="Review flight bookings, payment status and ticketing progress."
      />

      {/* Search and filters */}
      <div className="mb-5 flex flex-col gap-4 rounded-[20px] border border-border bg-surface p-4 sm:p-5">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search booking reference, passenger, agent or route..."
            className="h-11 w-full rounded-xl border border-border bg-background pl-10 pr-4 text-sm outline-none transition placeholder:text-muted-foreground/70 hover:border-primary/40 focus:border-primary focus:ring-2 focus:ring-primary/15"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Booking status
          </span>

          {bookingStatuses.map((item) => {
            const active = (() => {
              switch (item.value) {
                case "new":
                  return filters.statuses === "BOOKING_PENDING,BOOKED,PAYMENT_PENDING";
                case "approved":
                  return (
                    filters.status === "TICKETING_PENDING" && filters.paymentStatus === "SUCCESS"
                  );
                case "issued":
                  return filters.ticketStatus === "ISSUED" && filters.issuedToday === "true";
                case "failed":
                  return (
                    filters.ticketStatus === "FAILED" && filters.ticketFailureFollowedUp === ""
                  );
                case "unresolved":
                  return (
                    filters.ticketStatus === "FAILED" && filters.ticketFailureFollowedUp === "false"
                  );
                default:
                  return (
                    !filters.status &&
                    !filters.statuses &&
                    !filters.paymentStatus &&
                    !filters.ticketStatus &&
                    !filters.ticketFailureFollowedUp &&
                    !filters.issuedToday
                  );
              }
            })();

            return (
              <button
                key={item.value || "ALL"}
                type="button"
                onClick={() => {
                  void navigate({
                    search: () => bookingTabFilters[item.value],
                  });

                  setPage(1);
                }}
                className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3.5 text-sm font-medium transition-all ${
                  active
                    ? "border-primary bg-primary/10 text-primary shadow-sm"
                    : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:bg-muted hover:text-foreground"
                }`}
              >
                {active && <span className="size-1.5 rounded-full bg-primary" />}
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {!apiConfigured ? (
        <ErrorState error={new Error("Backend API is not configured. Check VITE_API_BASE_URL.")} />
      ) : bookingsQuery.isError ? (
        <ErrorState error={bookingsQuery.error} onRetry={() => bookingsQuery.refetch()} />
      ) : bookingsQuery.isPending ? (
        <Skeleton />
      ) : items.length === 0 ? (
        <EmptyState title={search ? "No bookings found" : "No bookings yet"}>
          {search
            ? "Try another search term or change the booking status filter."
            : "New customer and agent bookings will appear here."}
        </EmptyState>
      ) : (
        <>
          <div className="mb-3 flex items-center justify-between text-sm text-muted-foreground">
            <span>
              {total !== undefined
                ? `${total.toLocaleString()} booking${total === 1 ? "" : "s"}`
                : `${items.length} bookings`}
            </span>
            <span>Page {page}</span>
          </div>

          <div className="overflow-x-auto rounded-[20px] border border-border bg-surface">
            <table className="w-full min-w-[1100px] text-sm">
              <thead className="border-b border-border">
                <tr>
                  <th className={th}>Booking reference</th>
                  <th className={th}>Agent / customer</th>
                  <th className={th}>Flight</th>
                  <th className={th}>Passenger</th>
                  <th className={`${th} text-right`}>Amount</th>
                  <th className={th}>Booking status</th>
                  <th className={th}>Payment</th>
                  <th className={th}>Booked on</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {items.map((booking) => {
                  const passenger = booking.passengers?.[0];

                  const passengerName = passenger
                    ? `${passenger.firstName} ${passenger.lastName}`.trim()
                    : "—";

                  const ownerName = [booking.user?.firstName, booking.user?.lastName]
                    .filter(Boolean)
                    .join(" ");

                  return (
                    <tr key={booking.id}>
                      <td className={td}>
                        <Link
                          to="/admin/bookings/$bookingId"
                          params={{ bookingId: booking.id }}
                          search={{
                            status: "",
                            statuses: "",
                            paymentStatus: "",
                            ticketStatus: "",
                            issuedToday: "",
                            ticketFailureFollowedUp: "",
                          }}
                          className="font-mono text-xs font-semibold text-primary hover:underline"
                        >
                          {booking.bookingReference}
                        </Link>
                        {booking.supplierBookingReference && (
                          <div className="mt-1 text-xs text-muted-foreground">
                            Supplier: {booking.supplierBookingReference}
                          </div>
                        )}
                      </td>

                      <td className={td}>
                        <div className="font-medium">
                          {booking.agent?.companyName || "Direct customer"}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {booking.agent
                            ? ownerName || booking.user?.email || "—"
                            : booking.user?.email || "—"}
                        </div>
                      </td>

                      <td className={td}>
                        <div className="font-medium">
                          {booking.search?.origin || "—"} → {booking.search?.destination || "—"}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {formatDate(booking.search?.departureDate)}
                          {booking.offer?.airlineName ? ` · ${booking.offer.airlineName}` : ""}
                        </div>
                      </td>

                      <td className={td}>
                        <div>{passengerName}</div>
                        <div className="text-xs text-muted-foreground">
                          {booking.passengers?.length ?? 0} passenger
                          {(booking.passengers?.length ?? 0) === 1 ? "" : "s"}
                        </div>
                      </td>

                      <td className={`${td} whitespace-nowrap text-right font-mono`}>
                        {formatMoney(booking.totalAmount, booking.currency)}
                      </td>

                      <td className={td}>
                        <StatusBadge status={booking.status} />
                      </td>

                      <td className={td}>
                        <StatusBadge status={booking.paymentStatus} />
                      </td>

                      <td className={`${td} whitespace-nowrap text-muted-foreground`}>
                        {formatDate(booking.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pager page={page} hasNext={hasNext} onPage={setPage} />
        </>
      )}
    </>
  );
}
