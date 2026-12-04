export type TripType = "ONE_WAY" | "ROUND_TRIP";

export type CabinClass = "ECONOMY" | "PREMIUM_ECONOMY" | "BUSINESS" | "FIRST";

export interface FlightSearchRequest {
  tripType: TripType;
  origin: string;
  destination: string;
  departureDate: string;
  returnDate?: string;
  adults: number;
  children: number;
  infants: number;
  cabinClass: CabinClass;
  childrenAges: number[];
}

export interface FlightLocation {
  airport: string;
  airportName: string;
  city: string;
}

export interface FlightSegment {
  segmentId: string;
  flightNumber: string;
  from: FlightLocation;
  to: FlightLocation;
  departure: string;
  arrival: string;
  duration: string;
  cabinClass: string;
  bookingClass: string;
}

export interface FlightItinerary {
  duration: string;
  stops: number;
  segments: FlightSegment[];
}

export interface FlightOffer {
  offerId: string;
  providerReferences?: {
    uniqueTransID: string;
    itemCodeRef: string;
    segmentCodeRefs: string[];
  };
  airline: {
    code: string;
    name: string;
  };
  outbound: FlightItinerary;
  return?: FlightItinerary;
  fare: {
    baseFare: number;
    taxes: number;
    ait?: number;
    total: number;
    currency: string;
  };
  baggage: {
    checked: string;
    cabin: string;
  };
  availability: {
    seats: number;
    status: "AVAILABLE" | "SOLD_OUT";
  };
  refundable: boolean;
  changeable: boolean;
}

export interface FlightSearchResponse {
  searchId: string;
  currency: string;
  results: FlightOffer[];
}

export interface StoredFlightSelection {
  searchId: string;
  offer: FlightOffer;
  reprice?: FareRevalidationResponse;
}

export interface Passenger {
  type: "adult" | "child";
  title: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  nationality: string;
  passportNumber: string;
  passportExpiry: string;
}
export interface FareRevalidationResponse {
  searchId: string;
  offerId: string;
  available: boolean;
  bookable: boolean;
  priceChanged: boolean;
  fare: {
    baseFare: number;
    taxes: number;
    ait?: number;
    total: number;
    currency: string;
  };
  providerReferences: {
    uniqueTransID: string;
    itemCodeRef: string;
    priceCodeRef: string;
    segmentCodeRefs: string[];
  };
}
