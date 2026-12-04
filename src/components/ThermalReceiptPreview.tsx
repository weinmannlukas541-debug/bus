import React, { useMemo } from 'react';
import { DriverConfig, IssuedTicket, PrinterPaperWidth } from '../types/ticketing';
import { formatEuro } from '../data/ostalbTariff';

interface ThermalReceiptPreviewProps {
  ticket: IssuedTicket;
  driver: DriverConfig;
  paperWidth: PrinterPaperWidth;
  showQrCode: boolean;
  isPrintTarget?: boolean;
}

/**
 * Generates a deterministic 21x21 QR-like validation matrix from a string seed
 * so the thermal preview and browser print show an authentic scannable-style matrix.
 */
function buildDeterministicMatrix(seed: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = isBorder || isCenter;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = (hash & 1) === 1;
    }
  }
  return grid;
}

export const ThermalReceiptPreview: React.FC<ThermalReceiptPreviewProps> = ({
  ticket,
  driver,
  paperWidth,
  showQrCode,
  isPrintTarget = false,
}) => {
  const qrMatrix = useMemo(
    () => buildDeterministicMatrix(`${ticket.ticketNumber}-${ticket.validationCode}`),
    [ticket.ticketNumber, ticket.validationCode]
  );

  const dateStr = new Date(ticket.timestamp).toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timeStr = new Date(ticket.timestamp).toLocaleTimeString('de-DE', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const stepText =
    ticket.tariffStep === 'K'
      ? 'Kurzstrecke'
      : ticket.tariffStep === 'N'
      ? 'Gesamtnetz OstalbMobil'
      : `Preisstufe ${ticket.tariffStep}`;

  const vat7 = ticket.items
    .filter((i) => i.vatRate === 7)
    .reduce((sum, i) => sum + (i.unitPrice * i.quantity * 7) / 107, 0);
  const vat19 = ticket.items
    .filter((i) => i.vatRate === 19)
    .reduce((sum, i) => sum + (i.unitPrice * i.quantity * 19) / 119, 0);

  return (
    <div
      id={isPrintTarget ? 'thermal-print-target' : undefined}
      className={`mx-auto bg-white text-slate-950 font-mono text-[11px] leading-[1.35] shadow-sm border border-slate-200 dark:border-slate-700 select-text ${
        paperWidth === 58 ? 'w-[244px] px-3 py-4' : 'w-[308px] px-4 py-5'
      }`}
    >
      {/* Header */}
      <div className="text-center border-b-2 border-dashed border-slate-900 pb-2.5 mb-2.5">
        <div className="text-base font-bold tracking-wider">OSTALBMOBIL</div>
        <div className="text-[10px] text-slate-700">{driver.companyName}</div>
        <div className="text-[11px] font-bold mt-1">FAHRSCHEIN / TICKET</div>
        {ticket.voided && (
          <div className="mt-1.5 py-0.5 px-2 border-2 border-red-700 text-red-700 font-bold text-xs tracking-wider">
            STORNIERT / UNGÜLTIG
          </div>
        )}
      </div>

      {/* Meta */}
      <div className="space-y-0.5 border-b border-dashed border-slate-400 pb-2 mb-2">
        <div className="flex justify-between tabular-nums">
          <span className="font-bold">Linie {ticket.lineNumber}</span>
          <span>
            {dateStr} {timeStr}
          </span>
        </div>
        <div className="flex justify-between tabular-nums">
          <span>Beleg-Nr:</span>
          <span>{ticket.ticketNumber}</span>
        </div>
        <div className="flex justify-between tabular-nums">
          <span>Wagen / Fahrer:</span>
          <span>
            {ticket.vehicleId} / {ticket.driverId}
          </span>
        </div>
      </div>

      {/* Route */}
      <div className="space-y-0.5 border-b border-dashed border-slate-400 pb-2 mb-2">
        <div className="font-bold text-[10px] tracking-wide text-slate-700">
          STRECKE / GELTUNGSBEREICH
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-slate-600 shrink-0">Von:</span>
          <span className="text-right font-semibold truncate">
            {ticket.originStop} (Z{ticket.originZone})
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-slate-600 shrink-0">Nach:</span>
          <span className="text-right font-semibold truncate">
            {ticket.destinationStop} (Z{ticket.destinationZone})
          </span>
        </div>
        <div className="flex justify-between gap-2 pt-0.5">
          <span className="text-slate-600">Tarif:</span>
          <span className="font-bold">{stepText}</span>
        </div>
      </div>

      {/* Items */}
      <div className="space-y-2 border-b-2 border-dashed border-slate-900 pb-2.5 mb-2.5">
        {ticket.items.map((item) => (
          <div key={item.id}>
            <div className="flex justify-between gap-2 font-bold">
              <span>
                {item.quantity > 1 ? `${item.quantity}x ` : ''}
                {item.productName}
                {item.isReturnTrip ? ' (Hin/Rück)' : ''}
              </span>
              <span className="tabular-nums shrink-0">
                {formatEuro(item.unitPrice * item.quantity)}
              </span>
            </div>
            <div className="text-[10px] text-slate-600">{item.validityLabel}</div>
          </div>
        ))}
      </div>

      {/* Total & VAT */}
      <div className="space-y-1 border-b border-dashed border-slate-400 pb-2.5 mb-2.5">
        <div className="flex justify-between items-baseline text-sm font-bold tabular-nums">
          <span>GESAMTPREIS</span>
          <span className="text-base">{formatEuro(ticket.totalAmount)}</span>
        </div>
        {vat7 > 0 && (
          <div className="flex justify-between text-[10px] text-slate-600 tabular-nums">
            <span>inkl. 7% MwSt.</span>
            <span>{formatEuro(vat7)}</span>
          </div>
        )}
        {vat19 > 0 && (
          <div className="flex justify-between text-[10px] text-slate-600 tabular-nums">
            <span>inkl. 19% MwSt.</span>
            <span>{formatEuro(vat19)}</span>
          </div>
        )}
        <div className="flex justify-between text-[10px] pt-1">
          <span>Zahlungsart:</span>
          <span className="font-semibold">
            {ticket.paymentMethod === 'bar'
              ? 'Barzahlung'
              : ticket.paymentMethod === 'ec'
              ? 'EC / Kontaktlos'
              : 'Gutschein / Abo'}
          </span>
        </div>
        {ticket.paymentMethod === 'bar' &&
          ticket.cashGiven !== undefined &&
          ticket.cashChange !== undefined && (
            <>
              <div className="flex justify-between text-[10px] tabular-nums">
                <span>Gegeben:</span>
                <span>{formatEuro(ticket.cashGiven)}</span>
              </div>
              <div className="flex justify-between text-[10px] font-bold tabular-nums">
                <span>Rückgeld:</span>
                <span>{formatEuro(ticket.cashChange)}</span>
              </div>
            </>
          )}
      </div>

      {/* QR Code */}
      {showQrCode && (
        <div className="flex flex-col items-center my-2.5">
          <svg
            width={paperWidth === 58 ? 84 : 96}
            height={paperWidth === 58 ? 84 : 96}
            viewBox="0 0 21 21"
            className="shape-rendering-crispEdges"
            aria-label={`Ticket Prüfcode ${ticket.validationCode}`}
          >
            <rect width="21" height="21" fill="#ffffff" />
            {qrMatrix.map((row, rIdx) =>
              row.map((cell, cIdx) =>
                cell ? (
                  <rect key={`${rIdx}-${cIdx}`} x={cIdx} y={rIdx} width="1" height="1" fill="#000000" />
                ) : null
              )
            )}
          </svg>
        </div>
      )}

      {/* Footer */}
      <div className="text-center text-[10px] text-slate-700 space-y-0.5">
        <div className="font-bold tabular-nums">Prüfcode: {ticket.validationCode}</div>
        <div>Bitte Fahrschein bis Fahrtende</div>
        <div>aufbewahren · Gute Fahrt!</div>
      </div>
    </div>
  );
};
