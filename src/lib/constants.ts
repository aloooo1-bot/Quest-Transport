// Central definitions for all "enum" string values. SQLite (via Prisma) stores
// these as plain strings; defining them here keeps the app type-safe today and
// makes the eventual switch to native Postgres enums a mechanical change.

export const PAY_TYPES = {
  OWNER_OP_80_20: { label: "Owner-Operator (80/20)", defaultSplit: 80 },
  COMPANY_60_40: { label: "Company Driver (60/40)", defaultSplit: 60 },
  OWNER_SELF: { label: "Owner (self-driving)", defaultSplit: 100 },
} as const;
export type PayType = keyof typeof PAY_TYPES;

export const EQUIPMENT_TYPES = {
  DRY_VAN: "Dry Van",
  REEFER: "Reefer",
  FLATBED: "Flatbed",
  STEP_DECK: "Step Deck",
  OTHER: "Other",
} as const;
export type EquipmentType = keyof typeof EQUIPMENT_TYPES;

export const TRUCK_STATUS = {
  AVAILABLE: "Available",
  ON_LOAD: "On a load",
  OUT_OF_SERVICE: "Out of service",
} as const;
export type TruckStatus = keyof typeof TRUCK_STATUS;

export const QUOTE_STATUS = {
  NEW: "New",
  COUNTERED: "Countered",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
  EXPIRED: "Expired",
} as const;
export type QuoteStatus = keyof typeof QUOTE_STATUS;

export const QUOTE_SOURCE = {
  PUBLIC_FORM: "Broker form",
  MANUAL: "Entered manually",
} as const;
export type QuoteSource = keyof typeof QUOTE_SOURCE;

// Rate-engine evaluation (rate dimension only).
export const EVALUATION = {
  ACCEPT: "Accept-eligible",
  COUNTER: "Counter",
  DECLINE: "Decline",
} as const;
export type Evaluation = keyof typeof EVALUATION;

// The load lifecycle, in order.
export const LOAD_STATUS = {
  ASSIGNED: "Assigned",
  IN_TRANSIT: "In Transit",
  DELIVERED: "Delivered",
  POD_RECEIVED: "POD Received",
  INVOICED: "Invoiced",
  PAID: "Paid",
  CANCELLED: "Cancelled",
} as const;
export type LoadStatus = keyof typeof LOAD_STATUS;

export const LOAD_LIFECYCLE: LoadStatus[] = [
  "ASSIGNED",
  "IN_TRANSIT",
  "DELIVERED",
  "POD_RECEIVED",
  "INVOICED",
  "PAID",
];

export const SETTLEMENT_STATUS = {
  DRAFT: "Draft",
  FINALIZED: "Finalized",
  PAID: "Paid",
} as const;
export type SettlementStatus = keyof typeof SETTLEMENT_STATUS;

export const INVOICE_STATUS = {
  DRAFT: "Draft",
  SENT: "Sent",
  PAID: "Paid",
  OVERDUE: "Overdue",
  WRITTEN_OFF: "Written off",
} as const;
export type InvoiceStatus = keyof typeof INVOICE_STATUS;

export const DOCUMENT_TYPES = {
  RATE_CON: "Rate Confirmation",
  BOL: "Bill of Lading",
  POD: "Proof of Delivery",
  INVOICE: "Invoice",
  OTHER: "Other",
} as const;
export type DocumentType = keyof typeof DOCUMENT_TYPES;

export const AUTHORITY_STATUS = {
  ACTIVE: "Active",
  INACTIVE: "Inactive/Suspended",
  UNKNOWN: "Not checked",
} as const;
export type AuthorityStatus = keyof typeof AUTHORITY_STATUS;

export const BROKER_RATING = {
  PREFERRED: "Preferred",
  NEUTRAL: "Neutral",
  CAUTION: "Caution",
} as const;
export type BrokerRating = keyof typeof BROKER_RATING;

export const RPM_BASIS = {
  ROUND_TRIP: "Round-trip miles (all-in)",
  LOADED: "Loaded one-way miles (linehaul)",
} as const;
export type RpmBasis = keyof typeof RPM_BASIS;

export const NOTIFICATION_CHANNEL = {
  ONSCREEN: "On-screen",
  EMAIL: "Email",
  SMS: "SMS",
} as const;
export type NotificationChannel = keyof typeof NOTIFICATION_CHANNEL;

export const MAINTENANCE_TYPES = {
  PM: "Preventive Maintenance",
  REPAIR: "Repair",
  INSPECTION: "Inspection",
  TIRE: "Tires",
  OTHER: "Other",
} as const;
export type MaintenanceType = keyof typeof MAINTENANCE_TYPES;

export const COMPLIANCE_DOC_TYPES = {
  CDL: "CDL",
  MEDICAL_CARD: "Medical Card",
  INSURANCE: "Insurance",
  REGISTRATION: "Registration",
  IFTA: "IFTA",
  OTHER: "Other",
} as const;
export type ComplianceDocType = keyof typeof COMPLIANCE_DOC_TYPES;

// US states list (used in dropdowns).
export const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA",
  "KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
  "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT",
  "VA","WA","WV","WI","WY",
] as const;

// Lanes we actively run (used to pre-qualify public quote submissions).
// Home base is Illinois; coverage is the Midwest (US Census Bureau Midwest
// region — East & West North Central). Per-load home-overnight feasibility is
// still enforced by the HOS engine, so distant lanes are flagged automatically.
export const SERVICE_HOME_STATE = "IL";
export const SERVICE_DEST_STATES = [
  "IL", "IN", "MI", "OH", "WI", "IA", "KS", "MN", "MO", "NE", "ND", "SD",
] as const;
export const SERVICE_REGION_LABEL = "the Midwest";

// Midwest states with a representative metro, for the public Lanes page.
export const MIDWEST_LANES: { state: string; name: string; metros: string }[] = [
  { state: "IL", name: "Illinois", metros: "Chicago, Rockford, Joliet, Peoria" },
  { state: "IN", name: "Indiana", metros: "Gary, South Bend, Fort Wayne, Indianapolis" },
  { state: "MI", name: "Michigan", metros: "Benton Harbor, Kalamazoo, Grand Rapids, Lansing, Detroit" },
  { state: "WI", name: "Wisconsin", metros: "Milwaukee, Madison, Green Bay" },
  { state: "OH", name: "Ohio", metros: "Toledo, Columbus, Cleveland, Cincinnati" },
  { state: "IA", name: "Iowa", metros: "Davenport, Des Moines, Cedar Rapids" },
  { state: "MN", name: "Minnesota", metros: "Minneapolis–St. Paul, Rochester" },
  { state: "MO", name: "Missouri", metros: "St. Louis, Kansas City, Columbia" },
  { state: "KS", name: "Kansas", metros: "Kansas City, Topeka, Wichita" },
  { state: "NE", name: "Nebraska", metros: "Omaha, Lincoln" },
  { state: "SD", name: "South Dakota", metros: "Sioux Falls" },
  { state: "ND", name: "North Dakota", metros: "Fargo" },
];
