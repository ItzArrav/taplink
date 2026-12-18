export type UserRole = "owner" | "superadmin" | "staff" | "reseller";
export type StaffRole = "manager" | "waiter" | "chef" | "cashier";
export type StaffPermission =
  | "orders"
  | "kitchen"
  | "billing"
  | "menu"
  | "team";
export type CardStatus = "unassigned" | "active" | "disabled";
export type LinkType =
  | "google_review"
  | "whatsapp"
  | "instagram"
  | "menu"
  | "vcard"
  | "hub"
  | "custom";
export type DeviceType = "mobile" | "tablet" | "desktop" | "bot" | "unknown";

export type OrderStatus =
  | "received"
  | "preparing"
  | "ready"
  | "served"
  | "completed"
  | "cancelled";
export type PaymentStatus =
  | "unpaid"
  | "pending_verification"
  | "paid"
  | "refunded";
export type OrderSource =
  | "dine_in"
  | "phone"
  | "swiggy"
  | "zomato"
  | "magicpin"
  | "ondc"
  | "website"
  | "other";
export type ServiceRequestType =
  | "water"
  | "bill"
  | "waiter"
  | "clean_table"
  | "other";
export type ServiceRequestStatus = "pending" | "acknowledged" | "completed";
export type BillPaymentMethod = "cash" | "upi" | "card";

export type VenueRow = {
  id: string;
  owner_id: string;
  organization_id: string | null;
  branch_id: string | null;
  name: string;
  slug: string;
  tagline: string | null;
  logo_url: string | null;
  banner_url: string | null;
  currency: string;
  upi_vpa: string | null;
  google_review_url: string | null;
  accepting_orders: boolean;
  created_at: string;
};

export type VenueTableRow = {
  id: string;
  venue_id: string;
  name: string;
  code: string;
  zone: string | null;
  status: "free" | "occupied" | "disabled";
  created_at: string;
};

export type MenuCategoryRow = {
  id: string;
  venue_id: string;
  name: string;
  sort_order: number;
  created_at: string;
};

export type MenuItemRow = {
  id: string;
  venue_id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  dietary: string | null;
  tags: string[];
  available: boolean;
  sort_order: number;
  created_at: string;
};

export type GuestSessionRow = {
  id: string;
  venue_id: string;
  table_id: string;
  token: string;
  name: string | null;
  phone: string | null;
  status: "open" | "closed";
  opened_at: string;
  closed_at: string | null;
};

export type OrderRow = {
  id: string;
  order_no: number;
  venue_id: string;
  table_id: string;
  session_id: string;
  status: OrderStatus;
  source: OrderSource;
  payment_status: PaymentStatus;
  payment_method: string | null;
  upi_utr: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  notes: string | null;
  subtotal: number;
  tax: number;
  total: number;
  created_at: string;
  updated_at: string;
};

export type OrderItemRow = {
  id: string;
  order_id: string;
  menu_item_id: string | null;
  name: string;
  price: number;
  quantity: number;
  notes: string | null;
  created_at: string;
};

export type ServiceRequestRow = {
  id: string;
  venue_id: string;
  table_id: string;
  session_id: string;
  type: ServiceRequestType;
  status: ServiceRequestStatus;
  created_at: string;
  acknowledged_at: string | null;
  completed_at: string | null;
};

export type GuestMessageRow = {
  id: string;
  venue_id: string;
  table_id: string;
  session_id: string;
  sender: "guest" | "staff";
  sender_name: string | null;
  body: string;
  read_by_staff: boolean;
  created_at: string;
};

export type GuestMessage = GuestMessageRow;

export type BillItemSnapshot = {
  order_no: number;
  name: string;
  price: number;
  quantity: number;
  notes: string | null;
};

export type BillRow = {
  id: string;
  bill_number: number;
  public_token: string;
  public_token_revoked_at: string | null;
  venue_id: string;
  table_id: string;
  session_id: string;
  subtotal: number;
  tax_amount: number;
  discount_amount: number;
  grand_total: number;
  payment_method: BillPaymentMethod;
  items_snapshot: BillItemSnapshot[];
  settled_at: string;
  created_at: string;
};

export type SessionBill = BillRow;

export type StaffBill = BillRow & {
  table_name: string | null;
};

export type GuestOrderItem = {
  id: string;
  name: string;
  price: number;
  quantity: number;
  notes: string | null;
};

export type GuestOrder = {
  id: string;
  order_no: number;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: string | null;
  total: number;
  notes: string | null;
  created_at: string;
  track_token: string | null;
  items: GuestOrderItem[];
};

export type GuestContext = {
  ok: boolean;
  error?: string;
  session_id?: string;
  guest_phone: string | null;
  venue: {
    id: string;
    name: string;
    slug: string;
    tagline: string | null;
    logo_url: string | null;
    banner_url: string | null;
    currency: string;
    upi_vpa: string | null;
    google_review_url: string | null;
    accepting_orders: boolean;
    menu_theme: string;
    accent_color: string;
  };
  table: {
    id: string;
    name: string;
    code: string;
    zone: string | null;
  };
  categories: Array<{ id: string; name: string; sort_order: number }>;
  items: Array<{
    id: string;
    category_id: string | null;
    name: string;
    description: string | null;
    price: number;
    image_url: string | null;
    dietary: string | null;
    tags: string[];
    available: boolean;
    sort_order: number;
  }>;
  orders: GuestOrder[];
  messages: GuestMessage[];
  bill: SessionBill | null;
  session_closed: boolean;
};

export type PlaceOrderResponse = {
  ok: boolean;
  error?: string;
  order_id?: string;
  order_no?: number;
  total?: number;
  status?: OrderStatus;
  payment_status?: PaymentStatus;
};

export type StaffOrder = OrderRow & {
  table_name: string | null;
  table_zone: string | null;
  order_items: OrderItemRow[];
};

export type StaffServiceRequest = ServiceRequestRow & {
  table_name: string | null;
};

export type ProfileRow = {
  id: string;
  role: UserRole;
  email: string;
  name: string | null;
  staff_id: string | null;
  venue_id: string | null;
  staff_role: StaffRole | null;
  permissions: StaffPermission[];
  created_at: string;
};

export type CardRow = {
  id: string;
  code: string;
  card_number: number | null;
  owner_id: string | null;
  status: CardStatus;
  link_type: LinkType | null;
  destination_url: string | null;
  label: string | null;
  created_at: string;
  updated_at: string;
};

export type ScanRow = {
  id: number;
  card_id: string;
  scanned_at: string;
  user_agent: string | null;
  country: string | null;
  device_type: DeviceType;
};

export type MyCardRow = {
  id: string;
  code: string;
  card_number: number | null;
  status: CardStatus;
  link_type: LinkType | null;
  destination_url: string | null;
  label: string | null;
  vcard_data: unknown | null;
  hub_data: unknown | null;
  created_at: string;
  scan_total: number;
  scan_last_30_days: number;
  mobile_scans: number;
  tablet_scans: number;
  desktop_scans: number;
  bot_scans: number;
  unknown_scans: number;
};

export type AdminCardRow = {
  id: string;
  code: string;
  card_number: number | null;
  status: CardStatus;
  link_type: LinkType | null;
  destination_url: string | null;
  label: string | null;
  created_at: string;
  owner_id: string | null;
  owner_email: string | null;
  scan_total: number;
  scan_last_30_days: number;
  total_count: number;
};

export type AdminCardDetailRow = {
  id: string;
  code: string;
  card_number: number | null;
  status: CardStatus;
  link_type: LinkType | null;
  destination_url: string | null;
  label: string | null;
  created_at: string;
  updated_at: string;
  owner_id: string | null;
  owner_email: string | null;
  scan_total: number;
  scan_last_30_days: number;
  mobile_scans: number;
  tablet_scans: number;
  desktop_scans: number;
  bot_scans: number;
  unknown_scans: number;
};

export type ScanSeriesPoint = {
  day: string;
  scan_count: number;
};

export type AdminOverviewData = {
  total_scans: number;
  scans_last_30_days: number;
  scans_today: number;
  total_cards: number;
  unassigned_cards: number;
  active_cards: number;
  disabled_cards: number;
  devices: Partial<Record<DeviceType, number>>;
  series: Array<{ day: string; count: number }>;
  top_cards: Array<{
    id: string;
    code: string;
    label: string | null;
    scan_count: number;
  }>;
};
