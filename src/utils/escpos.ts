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

export function isAppleTouchDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIOSUA = /iPad|iPhone|iPod/.test(ua);
  const isIPadOSDesktopUA =
    ua.includes('Macintosh') && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1;
  return isIOSUA || isIPadOSDesktopUA;
}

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
      'Web Bluetooth wird in Safari auf iPadOS/iOS von Apple blockiert. Nutzen Sie den iPadOS-Druckmodus (AirPrint, Star PassPRNT, Print-Bridge) oder öffnen Sie diese Seite im kostenlosen iPad-Browser "Bluefy".'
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
    // iOS/iPadOS CoreBluetooth (e.g. via Bluefy) prefers 20-byte BLE packets
    const chunkSize = isAppleTouchDevice() ? 20 : 80;
    const delayMs = isAppleTouchDevice() ? 35 : 25;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      const chunk = bytes.slice(offset, offset + chunkSize);
      if (ch.properties.writeWithoutResponse) {
        await ch.writeValueWithoutResponse(chunk);
      } else {
        await ch.writeValueWithResponse(chunk);
      }
      await new Promise((res) => setTimeout(res, delayMs));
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

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generates clean compact receipt HTML for Star PassPRNT on iPadOS/iOS Safari.
 */
export function buildTicketHtmlForPassPrnt(
  ticket: IssuedTicket,
  driver: DriverConfig,
  paperWidth: PrinterPaperWidth
): string {
  const widthPx = paperWidth === 58 ? 384 : 576;
  const dateStr = formatDateDE(ticket.timestamp);
  const timeStr = formatTimeDE(ticket.timestamp).slice(0, 5);
  const stepText =
    ticket.tariffStep === 'K'
      ? 'Kurzstrecke'
      : ticket.tariffStep === 'N'
      ? 'Gesamtnetz OstalbMobil'
      : `Preisstufe ${ticket.tariffStep}`;

  const rows = ticket.items
    .map(
      (i) =>
        `<tr><td style="font-weight:bold;">${i.quantity > 1 ? `${i.quantity}x ` : ''}${escapeHtml(
          i.productName
        )}${i.isReturnTrip ? ' (Hin/Rück)' : ''}</td><td style="text-align:right;font-weight:bold;white-space:nowrap;">${formatMoneyPlain(
          i.unitPrice * i.quantity
        )}</td></tr><tr><td colspan="2" style="font-size:18px;padding-bottom:6px;">${escapeHtml(
          i.validityLabel
        )}</td></tr>`
    )
    .join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body{font-family:monospace;width:${widthPx}px;margin:0;padding:8px;color:#000;font-size:22px;line-height:1.3;}
    h1{text-align:center;font-size:32px;margin:0;}
    .sub{text-align:center;font-size:20px;margin:2px 0 8px 0;}
    .hr{border-top:2px dashed #000;margin:8px 0;}
    table{width:100%;border-collapse:collapse;}
    .tot{font-size:28px;font-weight:bold;}
  </style></head><body>
    <h1>OSTALBMOBIL</h1>
    <div class="sub">${escapeHtml(driver.companyName)}<br>FAHRSCHEIN / TICKET</div>
    <div class="hr"></div>
    <div>Linie ${escapeHtml(ticket.lineNumber)} &nbsp; ${dateStr} ${timeStr}</div>
    <div>Beleg: ${escapeHtml(ticket.ticketNumber)} | ${escapeHtml(driver.vehicleId)}</div>
    <div class="hr"></div>
    <div><b>Von:</b> ${escapeHtml(ticket.originStop)} (Z${ticket.originZone})</div>
    <div><b>Nach:</b> ${escapeHtml(ticket.destinationStop)} (Z${ticket.destinationZone})</div>
    <div><b>Tarif:</b> ${escapeHtml(stepText)}</div>
    <div class="hr"></div>
    <table>${rows}</table>
    <div class="hr"></div>
    <table><tr class="tot"><td>GESAMT</td><td style="text-align:right;">${formatMoneyPlain(
      ticket.totalAmount
    )}</td></tr></table>
    <div style="text-align:center;margin-top:12px;font-size:19px;">
      Prüfcode: ${escapeHtml(ticket.validationCode)}<br>Gute Fahrt!
    </div>
  </body></html>`;
}

export function buildShiftHtmlForPassPrnt(
  tickets: IssuedTicket[],
  driver: DriverConfig,
  paperWidth: PrinterPaperWidth
): string {
  const widthPx = paperWidth === 58 ? 384 : 576;
  const active = tickets.filter((t) => !t.voided);
  const totalRevenue = active.reduce((s, t) => s + t.totalAmount, 0);
  const cashTotal = active.filter((t) => t.paymentMethod === 'bar').reduce((s, t) => s + t.totalAmount, 0);
  const ecTotal = active.filter((t) => t.paymentMethod === 'ec').reduce((s, t) => s + t.totalAmount, 0);

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body{font-family:monospace;width:${widthPx}px;margin:0;padding:8px;color:#000;font-size:22px;line-height:1.35;}
    .hr{border-top:2px dashed #000;margin:8px 0;}
    table{width:100%;border-collapse:collapse;}
  </style></head><body>
    <h2 style="text-align:center;margin:0;">OSTALBMOBIL Z-BON</h2>
    <div style="text-align:center;">${escapeHtml(driver.companyName)}</div>
    <div class="hr"></div>
    <div>Fahrer: ${escapeHtml(driver.driverName)} (${escapeHtml(driver.driverId)})</div>
    <div>Wagen: ${escapeHtml(driver.vehicleId)}</div>
    <div class="hr"></div>
    <table>
      <tr><td>Gültige Vorgänge:</td><td style="text-align:right;">${active.length}</td></tr>
      <tr><td>Bar-Einnahmen:</td><td style="text-align:right;">${formatMoneyPlain(cashTotal)}</td></tr>
      <tr><td>EC / Kontaktlos:</td><td style="text-align:right;">${formatMoneyPlain(ecTotal)}</td></tr>
      <tr><td><b>GESAMTUMSATZ:</b></td><td style="text-align:right;"><b>${formatMoneyPlain(totalRevenue)}</b></td></tr>
    </table>
  </body></html>`;
}

/**
 * Triggers Star PassPRNT iOS/iPadOS App via URL scheme directly from Safari.
 */
export function triggerStarPassPrnt(html: string, paperWidth: PrinterPaperWidth): void {
  const sizeCode = paperWidth === 58 ? '2' : '3'; // 2 = 2inch (58mm), 3 = 3inch (80mm)
  const backUrl = encodeURIComponent(window.location.href);
  const encodedHtml = encodeURIComponent(html);
  const url = `starpassprnt://v1/print/nopreview?back=${backUrl}&size=${sizeCode}&html=${encodedHtml}`;
  window.location.href = url;
}

/**
 * Sends raw ESC/POS bytes to a local Wi-Fi / Bluetooth Print-Bridge endpoint (compatible with iPadOS Safari).
 */
export async function sendBytesViaHttpBridge(bridgeUrl: string, bytes: Uint8Array): Promise<void> {
  const trimmed = bridgeUrl.trim();
  if (!trimmed) {
    throw new Error('Bitte eine gültige Bridge-URL angeben (z. B. http://192.168.1.50:9100/print).');
  }

  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = btoa(binary);

  const response = await fetch(trimmed, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      format: 'escpos-base64',
      data: base64,
    }),
  });

  if (!response.ok) {
    throw new Error(`Print-Bridge Fehler (HTTP ${response.status}).`);
  }
}

export function downloadEscPosFile(bytes: Uint8Array, filename: string): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

