import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Card, PageHeader, PanelShell, PendingIntegration } from "@/components/panel";
import { bookingsApi } from "@/lib/api/bookings";
import { isApiConfigured } from "@/lib/api/client";
import { walletApi } from "@/lib/api/wallet";
import { apiRequest } from "@/lib/api/client";

export const Route = createFileRoute("/admin/dashboard")({
  head: () => ({
    meta: [
      { title: "Admin overview — TripFlyer" },
      {
        name: "description",
        content: "TripFlyer operations overview: agents, verification and wallet queues.",
      },
      { property: "og:title", content: "Admin overview — TripFlyer" },
      { property: "og:description", content: "TripFlyer operations overview." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => (
    <PanelShell area="admin">
      <Overview />
    </PanelShell>
  ),
});

function Overview() {
  const on = isApiConfigured();
  const topups = useQuery({
    queryKey: ["topups-pending", 1, 1],
    queryFn: ({ signal }) => walletApi.getPendingTopUps(1, 1, signal),
    enabled: on,
    retry: false,
  });
  const todayTx = useQuery({
    queryKey: ["admin-tx-today-summary"],
    queryFn: ({ signal }) => walletApi.getTodayTransactionSummary(signal),
    enabled: on,
    retry: false,
  });

  const bookingSummary = useQuery({
    queryKey: ["admin", "bookings", "summary"],
    queryFn: ({ signal }) => bookingsApi.getAdminBookingSummary(signal),
    enabled: on,
    retry: false,
  });

  const bookingCount = (value?: number) =>
    !on
      ? "—"
      : bookingSummary.isPending
        ? "…"
        : bookingSummary.isError
          ? "Error"
          : String(value ?? 0);

  const live = (q: typeof topups) =>
    !on
      ? "—"
      : q.isPending
        ? "…"
        : q.isError
          ? "Error"
          : q.data?.total !== undefined
            ? String(q.data.total)
            : q.data && q.data.items.length > 0
              ? "1+"
              : "0";

  const agentsQuery = useQuery({
    queryKey: ["admin", "agents"],
    queryFn: ({ signal }) =>
      apiRequest<
        {
          id: string;
          verificationStatus: string;
        }[]
      >("/users/agents", { signal }),
    enabled: on,
    retry: false,
  });

  const agents = agentsQuery.data ?? [];

  const approvedAgents = agents.filter(
    (agent) => agent.verificationStatus?.toUpperCase() === "APPROVED",
  );

  const agentCount = !on
    ? "—"
    : agentsQuery.isPending
      ? "…"
      : agentsQuery.isError
        ? "Error"
        : String(approvedAgents.length);

  const pendingVer = !on
    ? "—"
    : agentsQuery.isPending
      ? "…"
      : agentsQuery.isError
        ? "Error"
        : String(
            agents.filter((agent) => {
              const status = agent.verificationStatus?.toUpperCase();
              return status === "PENDING" || status === "NEEDS_DOCUMENT";
            }).length,
          );

  return (
    <>
      <PageHeader eyebrow="Admin" title="Operations overview" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          k="Pending wallet top-ups"
          v={live(topups)}
          s={on ? "Live from wallet API" : "API not configured"}
          to="/admin/wallet-top-ups"
        />
        <Metric
          k="Today's wallet transactions"
          v={
            !on
              ? "—"
              : todayTx.isPending
                ? "…"
                : todayTx.isError
                  ? "Error"
                  : String(todayTx.data?.count ?? 0)
          }
          s={
            todayTx.data
              ? `Total amount: ${todayTx.data.currency} ${Number(todayTx.data.totalAmount).toLocaleString("en-BD")}`
              : on
                ? "Today's transaction count"
                : "API not configured"
          }
          to="/admin/wallet-transactions"
        />
        <Metric
          k="Agents"
          v={agentCount}
          s={on ? "Approved agents only" : "API not configured"}
          to="/admin/agents"
        />

        <Metric
          k="Pending verification"
          v={pendingVer}
          s={on ? "Live from agent API" : "API not configured"}
          to="/admin/agent-verification"
        />
      </div>
      <div className="mt-8">
        <h2 className="mb-4 font-display text-lg font-semibold">Booking & Ticketing Operations</h2>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <Link
            to="/admin/bookings"
            search={{
              status: "",
              statuses: "BOOKING_PENDING,BOOKED,PAYMENT_PENDING",
              paymentStatus: "",
              ticketStatus: "",
              ticketFailureFollowedUp: "",
              issuedToday: "",
            }}
          >
            <Card className="h-full hover:bg-muted">
              <div className="eyebrow text-[10px]">New Bookings</div>
              <div className="mt-2 font-display text-3xl font-bold">
                {bookingCount(bookingSummary.data?.newBookings)}
              </div>
              <div className="text-xs text-muted-foreground">All unprocessed bookings</div>
            </Card>
          </Link>

          <Link
            to="/admin/bookings"
            search={{
              status: "TICKETING_PENDING",
              statuses: "",
              paymentStatus: "SUCCESS",
              ticketStatus: "",
              ticketFailureFollowedUp: "",
              issuedToday: "",
            }}
          >
            <Card className="h-full hover:bg-muted">
              <div className="eyebrow text-[10px]">Payment Approved</div>
              <div className="mt-2 font-display text-3xl font-bold">
                {bookingCount(bookingSummary.data?.paymentApproved)}
              </div>
              <div className="text-xs text-muted-foreground">Ready for ticket issuance</div>
            </Card>
          </Link>
          <Link
            to="/admin/bookings"
            search={{
              status: "",
              statuses: "",
              paymentStatus: "",
              ticketStatus: "ISSUED",
              ticketFailureFollowedUp: "",
              issuedToday: "true",
            }}
          >
            <Card className="h-full hover:bg-muted">
              <div className="eyebrow text-[10px]">Ticket Issued Today</div>
              <div className="mt-2 font-display text-3xl font-bold">
                {bookingCount(bookingSummary.data?.ticketIssuedToday)}
              </div>
              <div className="text-xs text-muted-foreground">Successfully issued today</div>
            </Card>
          </Link>

          <Link
            to="/admin/bookings"
            search={{
              status: "",
              statuses: "",
              paymentStatus: "",
              ticketStatus: "FAILED",
              ticketFailureFollowedUp: "",
              issuedToday: "",
            }}
          >
            <Card className="h-full hover:bg-muted">
              <div className="eyebrow text-[10px]">Ticket Failed</div>
              <div className="mt-2 font-display text-3xl font-bold">
                {bookingCount(bookingSummary.data?.ticketFailed)}
              </div>
              <div className="text-xs text-muted-foreground">Bookings with  failures</div>
            </Card>
          </Link>

          <Link
            to="/admin/bookings"
            search={{
              status: "",
              statuses: "",
              paymentStatus: "",
              ticketStatus: "FAILED",
              ticketFailureFollowedUp: "false",
              issuedToday: "",
            }}
          >
            <Card className="h-full hover:bg-muted">
              <div className="eyebrow text-[10px]">Unresolved  Failures</div>
              <div className="mt-2 font-display text-3xl font-bold">
                {bookingCount(bookingSummary.data?.unresolvedTicketFailures)}
              </div>
              <div className="text-xs text-muted-foreground">Require admin follow-up</div>
            </Card>
          </Link>
        </div>

        {bookingSummary.isError && (
          <p className="mt-3 text-sm text-destructive">
            Could not load booking summary. Please try refreshing.
          </p>
        )}
      </div>
    </>
  );
}

function Metric({
  k,
  v,
  s,
  to,
}: {
  k: string;
  v: string;
  s: string;
  to:
    | "/admin/wallet-top-ups"
    | "/admin/wallet-transactions"
    | "/admin/agents"
    | "/admin/agent-verification"
    | "/admin/bookings";
}) {
  return (
    <Link to={to}>
      <Card className="h-full hover:bg-muted">
        <div className="eyebrow text-[10px]">{k}</div>
        <div className="mt-2 font-display text-3xl font-bold">{v}</div>
        <div className="text-xs text-muted-foreground">{s}</div>
      </Card>
    </Link>
  );
}

