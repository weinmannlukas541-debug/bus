import { DriverConfig, IssuedTicket, PrinterPaperWidth } from '../types/ticketing';

// Standard BLE Thermal Printer GATT Service & Characteristic UUIDs
const BLE_PRINTER_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb', // Common POS-58 / POS-80 / Goojprt / Rongta
  '49535343-fe7d-4ae5-8fa9-9fafd205e455', // Microchip / ISSC Transparent UART (Munbyn / Star / Bixolon)
  '0000ffe0-0000-1000-8000-00805f9b34fb', // HM-10 / Generic BLE Serial
  '0000ff00-0000-1000-8000-00805f9b34fb', // Xprinter / Generic Chinese Thermal
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2', // Star Micronics / Rongta BLE
];

// CP858 character map for German Umlauts & Euro symbol
const CP858_MAP: Record<string, number> = {
  'Ä': 0x8e,
  'ä': 0x84,
  'Ö': 0x99,
  'ö': 0x94,
  'Ü': 0x9a,
  'ü': 0x81,
  'ß': 0xe1,
  '€': 0xd5,
  '°': 0xf8,
  '–': 0x2d,
  '—': 0x2d,
  '→': 0x3e,
};

const ASCII_FALLBACK_MAP: Record<string, string> = {
  'Ä': 'Ae',
  'ä': 'ae',
  'Ö': 'Oe',
  'ö': 'oe',
  'Ü': 'Ue',
  'ü': 'ue',
  'ß': 'ss',
  '€': 'EUR',
  '–': '-',
  '—': '-',
  '→': '->',
};

function encodeText(text: string, asciiFallback: boolean): number[] {
  const bytes: number[] = [];
  if (asciiFallback) {
    for (const ch of text) {
      const mapped = ASCII_FALLBACK_MAP[ch] ?? ch;
      for (let i = 0; i < mapped.length; i++) {
        const code = mapped.charCodeAt(i);
        bytes.push(code < 128 ? code : 0x3f);
      }
    }
    return bytes;
  }

  for (const ch of text) {
    if (CP858_MAP[ch] !== undefined) {
      bytes.push(CP858_MAP[ch]);
    } else {
      const code = ch.charCodeAt(0);
      bytes.push(code < 128 ? code : 0x3f);
    }
  }
  return bytes;
}

function padLeftRight(left: string, right: string, width: number): string {
  const maxLeft = Math.max(1, width - right.length - 1);
  const trimmedLeft = left.length > maxLeft ? left.slice(0, maxLeft - 1) + '.' : left;
  const spaces = Math.max(1, width - trimmedLeft.length - right.length);
  return trimmedLeft + ' '.repeat(spaces) + right;
}

function formatDateDE(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function formatTimeDE(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString('de-DE', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatMoneyPlain(val: number): string {
  return val.toFixed(2).replace('.', ',') + ' EUR';
}

/**
 * Generates raw ESC/POS bytes for a thermal bus ticket.
 */
export function buildTicketEscPos(
  ticket: IssuedTicket,
  driver: DriverConfig,
  options: {
    paperWidth: PrinterPaperWidth;
    autoCut: boolean;
    printQrCode: boolean;
    useAsciiFallback: boolean;
  }
): Uint8Array {
  const cols = options.paperWidth === 58 ? 32 : 48;
  const divider = '-'.repeat(cols);
  const doubleDivider = '='.repeat(cols);
  const buf: number[] = [];

  const push = (...nums: number[]) => buf.push(...nums);
  const line = (str = '') => {
    buf.push(...encodeText(str, options.useAsciiFallback), 0x0a);
  };
  const alignLeft = () => push(0x1b, 0x61, 0x00);
  const alignCenter = () => push(0x1b, 0x61, 0x01);
  const boldOn = () => push(0x1b, 0x45, 0x01);
  const boldOff = () => push(0x1b, 0x45, 0x00);
  const sizeNormal = () => push(0x1d, 0x21, 0x00);
  const sizeDouble = () => push(0x1d, 0x21, 0x11);
  const sizeTall = () => push(0x1d, 0x21, 0x01);

  // Initialize printer & select CP858 (Code Page 19)
  push(0x1b, 0x40);
  if (!options.useAsciiFallback) {
    push(0x1b, 0x74, 0x13);
  }

  // Header
  alignCenter();
  boldOn();
  sizeDouble();
  line('OSTALBMOBIL');
  sizeNormal();
  line(driver.companyName);
  boldOff();
  line('FAHRSCHEIN / TICKET');
  line(doubleDivider);

  // Route & Stop Info
  alignLeft();
  line(padLeftRight(`Linie ${ticket.lineNumber}`, `${formatDateDE(ticket.timestamp)} ${formatTimeDE(ticket.timestamp).slice(0, 5)}`, cols));
  line(`Beleg-Nr: ${ticket.ticketNumber}`);
  line(`Wagen: ${ticket.vehicleId}  Fahrer: ${ticket.driverId}`);
  line(divider);

  boldOn();
  line('STRECKE / GELTUNGSBEREICH');
  boldOff();
  line(`Von:  ${ticket.originStop} (Z${ticket.originZone})`);
  line(`Nach: ${ticket.destinationStop} (Z${ticket.destinationZone})`);
  const stepLabel = ticket.tariffStep === 'K' ? 'Kurzstrecke' : ticket.tariffStep === 'N' ? 'Gesamtnetz' : `Preisstufe ${ticket.tariffStep}`;
  line(`Tarif: ${stepLabel}`);
  line(divider);

  // Ticket items
  for (const item of ticket.items) {
    boldOn();
    const qtyPrefix = item.quantity > 1 ? `${item.quantity}x ` : '';
    const lineTitle = `${qtyPrefix}${item.productName}${item.isReturnTrip ? ' (Hin/Rueck)' : ''}`;
    line(lineTitle);
    boldOff();
    const itemTotal = formatMoneyPlain(item.unitPrice * item.quantity);
    const meta = `   ${item.validityLabel}`;
    line(padLeftRight(meta, itemTotal, cols));
  }

  line(doubleDivider);

  // Total price emphasized
  boldOn();
  sizeTall();
  line(padLeftRight('GESAMT', formatMoneyPlain(ticket.totalAmount), cols));
  sizeNormal();
  boldOff();

  // VAT summary
  const vat7 = ticket.items
    .filter((i) => i.vatRate === 7)
    .reduce((sum, i) => sum + (i.unitPrice * i.quantity * 7) / 107, 0);
  const vat19 = ticket.items
    .filter((i) => i.vatRate === 19)
    .reduce((sum, i) => sum + (i.unitPrice * i.quantity * 19) / 119, 0);

  if (vat7 > 0) {
    line(padLeftRight('inkl. 7% MwSt.', formatMoneyPlain(vat7), cols));
  }
  if (vat19 > 0) {
    line(padLeftRight('inkl. 19% MwSt.', formatMoneyPlain(vat19), cols));
  }

  const payLabel =
    ticket.paymentMethod === 'bar'
      ? 'Zahlung: Barzahlung'
      : ticket.paymentMethod === 'ec'
      ? 'Zahlung: EC / Kontaktlos'
      : 'Zahlung: Gutschein / Abo';
  line(payLabel);
  if (ticket.paymentMethod === 'bar' && ticket.cashGiven !== undefined && ticket.cashChange !== undefined) {
    line(padLeftRight('Gegeben:', formatMoneyPlain(ticket.cashGiven), cols));
    line(padLeftRight('Rueckgeld:', formatMoneyPlain(ticket.cashChange), cols));
  }

  line(divider);

  // QR Code ESC/POS Model 2
  if (options.printQrCode) {
    alignCenter();
    const qrData = `OAM|${ticket.ticketNumber}|L${ticket.lineNumber}|Z${ticket.originZone}-${ticket.destinationZone}|${ticket.totalAmount.toFixed(2)}|${ticket.validationCode}`;
    const qrBytes = encodeText(qrData, true);
    const pLen = qrBytes.length + 3;
    const pL = pLen & 0xff;
    const pH = (pLen >> 8) & 0xff;

    // Select QR model 2
    push(0x1d, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00);
    // Module size (5)
    push(0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, 0x05);
    // Error correction level M (49)
    push(0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31);
    // Store QR data
    push(0x1d, 0x28, 0x6b, pL, pH, 0x31, 0x50, 0x30, ...qrBytes);
    // Print QR
    push(0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30);
    line('');
  }

  alignCenter();
  line(`Pruefcode: ${ticket.validationCode}`);
  line('Bitte Fahrschein bis Fahrtende');
  line('aufbewahren. Gute Fahrt!');
  line('');
  line('');
  line('');

  if (options.autoCut) {
    // Partial cut with feed
    push(0x1d, 0x56, 0x42, 0x00);
  }

  return new Uint8Array(buf);
}

/**
 * Generates a Shift / Z-Bon thermal receipt
 */
export function buildShiftReportEscPos(
  tickets: IssuedTicket[],
  driver: DriverConfig,
  options: {
    paperWidth: PrinterPaperWidth;
    autoCut: boolean;
    useAsciiFallback: boolean;
  }
): Uint8Array {
  const cols = options.paperWidth === 58 ? 32 : 48;
  const divider = '-'.repeat(cols);
  const doubleDivider = '='.repeat(cols);
  const buf: number[] = [];
  const push = (...nums: number[]) => buf.push(...nums);
  const line = (str = '') => {
    buf.push(...encodeText(str, options.useAsciiFallback), 0x0a);
  };

  const active = tickets.filter((t) => !t.voided);
  const voided = tickets.filter((t) => t.voided);
  const totalRevenue = active.reduce((s, t) => s + t.totalAmount, 0);
  const cashTotal = active.filter((t) => t.paymentMethod === 'bar').reduce((s, t) => s + t.totalAmount, 0);
  const ecTotal = active.filter((t) => t.paymentMethod === 'ec').reduce((s, t) => s + t.totalAmount, 0);

  push(0x1b, 0x40);
  if (!options.useAsciiFallback) {
    push(0x1b, 0x74, 0x13);
  }

  push(0x1b, 0x61, 0x01); // center
  push(0x1b, 0x45, 0x01); // bold
  line('OSTALBMOBIL SCHICHT-Z-BON');
  push(0x1b, 0x45, 0x00);
  line(driver.companyName);
  line(doubleDivider);

  push(0x1b, 0x61, 0x00); // left
  line(`Fahrer: ${driver.driverName} (${driver.driverId})`);
  line(`Wagen:  ${driver.vehicleId}`);
  line(`Start:  ${formatDateDE(driver.shiftStartedAt)} ${formatTimeDE(driver.shiftStartedAt).slice(0, 5)}`);
  line(`Druck:  ${formatDateDE(new Date().toISOString())} ${formatTimeDE(new Date().toISOString()).slice(0, 5)}`);
  line(divider);
  line(padLeftRight('Gueltige Vorgaenge:', `${active.length}`, cols));
  line(padLeftRight('Stornierte Vorgaenge:', `${voided.length}`, cols));
  line(divider);
  line(padLeftRight('Bar-Einnahmen:', formatMoneyPlain(cashTotal), cols));
  line(padLeftRight('EC / Kontaktlos:', formatMoneyPlain(ecTotal), cols));
  line(doubleDivider);
  push(0x1b, 0x45, 0x01);
  line(padLeftRight('GESAMTUMSATZ:', formatMoneyPlain(totalRevenue), cols));
  push(0x1b, 0x45, 0x00);
  line('');
  line('');
  line('');

  if (options.autoCut) {
    push(0x1d, 0x56, 0x42, 0x00);
  }

  return new Uint8Array(buf);
}

/**
 * Generates a quick Bluetooth Printer Test Receipt
 */
export function buildTestPrintEscPos(
  driver: DriverConfig,
  options: {
    paperWidth: PrinterPaperWidth;
    autoCut: boolean;
    useAsciiFallback: boolean;
  }
): Uint8Array {
  const cols = options.paperWidth === 58 ? 32 : 48;
  const buf: number[] = [];
  const push = (...nums: number[]) => buf.push(...nums);
  const line = (str = '') => {
    buf.push(...encodeText(str, options.useAsciiFallback), 0x0a);
  };

  push(0x1b, 0x40);
  if (!options.useAsciiFallback) {
    push(0x1b, 0x74, 0x13);
  }
  push(0x1b, 0x61, 0x01);
  push(0x1b, 0x45, 0x01);
  line('OSTALBMOBIL DRUCKERTEST');
  push(0x1b, 0x45, 0x00);
  line('='.repeat(cols));
  push(0x1b, 0x61, 0x00);
  line(`Breite: ${options.paperWidth} mm (${cols} Zeichen)`);
  line(`Wagen:  ${driver.vehicleId} / ${driver.driverId}`);
  line('Umlaute: Ä Ö Ü ä ö ü ß €');
  line('Status:  Verbindung erfolgreich');
  line('='.repeat(cols));
  line('');
  line('');
  if (options.autoCut) {
    push(0x1d, 0x56, 0x42, 0x00);
  }
  return new Uint8Array(buf);
}

// Runtime Web Bluetooth & Web Serial handles
interface BluetoothConnectionHandle {
  device: BluetoothDevice;
  characteristic: BluetoothRemoteGATTCharacteristic;
}

interface SerialConnectionHandle {
  port: SerialPort;
}

let bleHandle: BluetoothConnectionHandle | null = null;
let serialHandle: SerialConnectionHandle | null = null;

export function isWebBluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
}

export function isWebSerialSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}

export async function connectBluetoothPrinter(
  onDisconnect: () => void
): Promise<{ deviceName: string }> {
  if (typeof navigator === 'undefined' || !navigator.bluetooth) {
    throw new Error(
      'Web Bluetooth wird in diesem Browser nicht unterstützt. Bitte Chrome/Edge auf Android, Tablet oder Desktop nutzen oder Systemdruck verwenden.'
    );
  }

  const device = await navigator.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: BLE_PRINTER_SERVICES,
  });

  if (!device.gatt) {
    throw new Error('GATT-Profil auf diesem Bluetooth-Gerät nicht verfügbar.');
  }

  device.addEventListener('gattserverdisconnected', () => {
    bleHandle = null;
    onDisconnect();
  });

  const server = await device.gatt.connect();
  const services = await server.getPrimaryServices();

  let writableChar: BluetoothRemoteGATTCharacteristic | null = null;
  for (const service of services) {
    const chars = await service.getCharacteristics();
    for (const ch of chars) {
      if (ch.properties.writeWithoutResponse || ch.properties.write) {
        writableChar = ch;
        break;
      }
    }
    if (writableChar) break;
  }

  if (!writableChar) {
    device.gatt.disconnect();
    throw new Error(
      'Kein schreibbarer Druck-Kanal (GATT Write Characteristic) gefunden. Prüfen Sie, ob der Drucker BLE/ESC-POS unterstützt.'
    );
  }

  bleHandle = { device, characteristic: writableChar };
  return { deviceName: device.name || 'Bluetooth Bondrucker' };
}

export async function connectSerialPrinter(
  onDisconnect: () => void
): Promise<{ deviceName: string }> {
  if (typeof navigator === 'undefined' || !navigator.serial) {
    throw new Error(
      'Web Serial wird in diesem Browser nicht unterstützt. Bitte Chrome/Edge auf Desktop oder Android USB-OTG verwenden.'
    );
  }

  const port = await navigator.serial.requestPort();
  await port.open({ baudRate: 9600 });

  port.addEventListener('disconnect', () => {
    serialHandle = null;
    onDisconnect();
  });

  serialHandle = { port };
  return { deviceName: 'USB / Serial Bondrucker' };
}

export async function disconnectPrinter(): Promise<void> {
  if (bleHandle?.device.gatt?.connected) {
    bleHandle.device.gatt.disconnect();
  }
  bleHandle = null;

  if (serialHandle?.port) {
    try {
      await serialHandle.port.close();
    } catch {
      // Ignore close error if already closed
    }
  }
  serialHandle = null;
}

export async function sendBytesToPrinter(bytes: Uint8Array): Promise<'bluetooth' | 'serial'> {
  if (bleHandle) {
    const ch = bleHandle.characteristic;
    // BLE MTU safe chunking (100 bytes per packet, fallback to 20 if needed)
    const chunkSize = 80;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      const chunk = bytes.slice(offset, offset + chunkSize);
      if (ch.properties.writeWithoutResponse) {
        await ch.writeValueWithoutResponse(chunk);
      } else {
        await ch.writeValueWithResponse(chunk);
      }
      await new Promise((res) => setTimeout(res, 25));
    }
    return 'bluetooth';
  }

  if (serialHandle?.port?.writable) {
    const writer = serialHandle.port.writable.getWriter();
    try {
      await writer.write(bytes);
    } finally {
      writer.releaseLock();
    }
    return 'serial';
  }

  throw new Error('Kein Drucker verbunden.');
}
