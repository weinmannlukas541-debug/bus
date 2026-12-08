export type TicketCategoryGroup =
  | 'einzel'
  | 'tages'
  | 'zeit'
  | 'zusatz';

export interface BusStop {
  id: string;
  name: string;
  shortName: string;
  zone: number;
  zoneName: string;
  kmFromStart: number;
}

export interface BusLine {
  id: string;
  number: string;
  name: string;
  operator: string;
  stops: BusStop[];
}

export type TariffStepId =
  | 'K'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | 'N';

export interface TariffStepInfo {
  id: TariffStepId;
  label: string;
  shortLabel: string;
  description: string;
}

export interface TicketProduct {
  id: string;
  name: string;
  shortName: string;
  group: TicketCategoryGroup;
  description: string;
  validityLabel: string;
  /** Whether price scales with the selected Preisstufe or uses a fixed price */
  pricingMode: 'zone' | 'fixed';
  /** Prices keyed by TariffStepId when pricingMode === 'zone' */
  zonePrices?: Record<TariffStepId, number>;
  /** Fixed price in EUR when pricingMode === 'fixed' */
  fixedPrice?: number;
  vatRate: 7 | 19;
  /** Optional default quantity note e.g. bis 5 Personen */
  passengerNote?: string;
}

export interface CartItem {
  id: string;
  productId: string;
  productName: string;
  group: TicketCategoryGroup;
  originStop: string;
  destinationStop: string;
  originZone: number;
  destinationZone: number;
  tariffStep: TariffStepId;
  tariffLabel: string;
  lineNumber: string;
  isReturnTrip: boolean;
  unitPrice: number;
  quantity: number;
  vatRate: 7 | 19;
  validityLabel: string;
}

export type PaymentMethod = 'bar' | 'ec' | 'gutschein';

export interface IssuedTicket {
  id: string;
  ticketNumber: string;
  timestamp: string;
  driverId: string;
  vehicleId: string;
  lineNumber: string;
  lineName: string;
  originStop: string;
  destinationStop: string;
  originZone: number;
  destinationZone: number;
  tariffStep: TariffStepId;
  items: CartItem[];
  totalAmount: number;
  paymentMethod: PaymentMethod;
  cashGiven?: number;
  cashChange?: number;
  voided: boolean;
  voidReason?: string;
  printedVia: 'bluetooth' | 'serial' | 'airprint' | 'passprnt' | 'bridge' | 'browser' | 'vorschau';
  validationCode: string;
}

export type PrinterPaperWidth = 58 | 80;
export type PrinterConnectionMode =
  | 'disconnected'
  | 'bluetooth'
  | 'serial'
  | 'airprint'
  | 'passprnt'
  | 'bridge';

export interface PrinterStatus {
  mode: PrinterConnectionMode;
  deviceName: string | null;
  paperWidth: PrinterPaperWidth;
  autoCut: boolean;
  printQrCode: boolean;
  useAsciiFallback: boolean;
  bridgeUrl: string;
  isPrinting: boolean;
  lastError: string | null;
}

export interface DriverConfig {
  driverId: string;
  driverName: string;
  vehicleId: string;
  companyName: string;
  shiftStartedAt: string;
}
