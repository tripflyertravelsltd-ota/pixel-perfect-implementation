import { apiRequest } from "@/lib/api/client";

export interface AdminBooking {
  id: string;
  bookingReference: string;
  supplierBookingReference?: string | null;
  status: string;
  paymentStatus: string;
  totalAmount: string | number;
  currency: string;
  ticketNumber?: string | null;
  createdAt: string;
  updatedAt: string;
  ticketIssuanceLockedAt?: string | null;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    phone?: string | null;
  };

  agent?: {
    id: string;
    companyName: string;
    businessType?: string;
    country?: string;
    city?: string;
    verificationStatus?: string;
  } | null;

  search: {
    tripType?: string;
    origin: string;
    destination: string;
    departureDate: string;
    returnDate?: string | null;
  };

  offer?: {
    airlineCode?: string | null;
    airlineName?: string | null;
    segments?: Array<{
      direction?: string;
      sequence?: number;
      airlineCode?: string | null;
      flightNumber?: string | null;
      departureAirport?: string | null;
      departureAirportName?: string | null;
      arrivalAirport?: string | null;
      arrivalAirportName?: string | null;
      departureTime?: string;
      arrivalTime?: string;
      durationMinutes?: number;
      cabinClass?: string | null;
    }>;
  } | null;

  passengers: Array<{
    id: string;
    type: string;
    title?: string | null;
    firstName: string;
    lastName: string;
  }>;

  payments: Array<{
    id: string;
    amount: string | number;
    currency: string;
    gateway?: string | null;
    transactionId?: string | null;
    status: string;
    paidAt?: string | null;
    createdAt: string;
  }>;

  tickets: Array<{
    id: string;
    passengerId?: string | null;
    ticketNumber?: string | null;
    airlinePnr?: string | null;
    status: string;
    issuedAt?: string | null;
  }>;

}

export interface AdminBookingsResponse {
  items: AdminBooking[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AdminBookingQuery {
  page: number;
  limit: number;
  search?: string;
  status?: string;
  statuses?: string;
  paymentStatus?: string;
  ticketStatus?: string;
  ticketFailureFollowedUp?: string;
  issuedToday?: string;
}

export interface AllocateBookingPaymentResponse {
  success?: boolean;
  status?: string;
  message?: string;
  availableBalance?: string | number;
  requiredAmount?: string | number;
  currency?: string;
}

export interface IssueTicketResponse {
  id?: string;
  status?: string;
  paymentStatus?: string;
  tickets?: AdminBooking["tickets"];
}

export const bookingsApi = {
  getAdminBookings(query: AdminBookingQuery, signal?: AbortSignal) {
    return apiRequest<AdminBookingsResponse>("/bookings/admin", {
      query: {
        page: query.page,
        limit: query.limit,
        search: query.search || undefined,
        status: query.status || undefined,
        statuses: query.statuses || undefined,
        paymentStatus: query.paymentStatus || undefined,
        ticketStatus: query.ticketStatus || undefined,
        ticketFailureFollowedUp: query.ticketFailureFollowedUp || undefined,
        issuedToday: query.issuedToday || undefined,
      },
      signal,
    });
  },

  getAdminBooking(id: string, signal?: AbortSignal) {
    return apiRequest<AdminBooking>(`/bookings/admin/${id}`, {
      signal,
    });
  },
  getAdminBookingSummary(signal?: AbortSignal) {
    return apiRequest<AdminBookingSummary>("/bookings/admin/summary", { signal });
  },
  allocatePayment(id: string) {
    return apiRequest<AllocateBookingPaymentResponse>(`/bookings/${id}/allocate-payment`, {
      method: "PATCH",
    });
  },

  issueTicket(id: string) {
    return apiRequest<IssueTicketResponse>(`/bookings/${id}/issue-ticket`, { method: "PATCH" });
  },
};

export interface AdminBookingSummary {
  newBookings: number;
  paymentApproved: number;
  ticketIssuedToday: number;
  ticketFailed: number;
  unresolvedTicketFailures: number;
}
