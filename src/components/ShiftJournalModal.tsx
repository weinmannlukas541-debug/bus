import React, { useState } from 'react';
import {
  Ban,
  FileText,
  Printer,
  RotateCcw,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import { DriverConfig, IssuedTicket } from '../types/ticketing';
import { formatEuro } from '../data/ostalbTariff';

interface ShiftJournalModalProps {
  isOpen: boolean;
  onClose: () => void;
  tickets: IssuedTicket[];
  driver: DriverConfig;
  onUpdateDriver: (patch: Partial<DriverConfig>) => void;
  onReprintTicket: (ticket: IssuedTicket) => Promise<void>;
  onVoidTicket: (ticketId: string, reason: string) => void;
  onPrintShiftReport: () => Promise<void>;
  onResetShift: () => void;
}

export const ShiftJournalModal: React.FC<ShiftJournalModalProps> = ({
  isOpen,
  onClose,
  tickets,
  driver,
  onUpdateDriver,
  onReprintTicket,
  onVoidTicket,
  onPrintShiftReport,
  onResetShift,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'alle' | 'gueltig' | 'storno'>('alle');
  const [voidTargetId, setVoidTargetId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState('Fehleingabe Fahrgast');
  const [confirmReset, setConfirmReset] = useState(false);

  if (!isOpen) return null;

  const activeTickets = tickets.filter((t) => !t.voided);
  const totalRevenue = activeTickets.reduce((s, t) => s + t.totalAmount, 0);
  const cashTotal = activeTickets
    .filter((t) => t.paymentMethod === 'bar')
    .reduce((s, t) => s + t.totalAmount, 0);
  const ecTotal = activeTickets
    .filter((t) => t.paymentMethod === 'ec')
    .reduce((s, t) => s + t.totalAmount, 0);

  const filteredTickets = tickets.filter((t) => {
    if (filterMode === 'gueltig' && t.voided) return false;
    if (filterMode === 'storno' && !t.voided) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      t.ticketNumber.toLowerCase().includes(q) ||
      t.originStop.toLowerCase().includes(q) ||
      t.destinationStop.toLowerCase().includes(q) ||
      t.lineNumber.toLowerCase().includes(q) ||
      t.items.some((i) => i.productName.toLowerCase().includes(q))
    );
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="journal-modal-title"
    >
      <div className="w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0057A3]/10 dark:bg-[#0057A3]/25 text-[#0057A3] dark:text-sky-400 flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 id="journal-modal-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Schichtjournal & Kassenabschluss (Z-Bon)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Fahrer-Stammdaten, ausgestellte Fahrscheine, Storno und Schichtbericht
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Schließen"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {/* 4-column KPI strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
              <div className="text-xs text-slate-500 dark:text-slate-400">Gültige Fahrscheine</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                {activeTickets.length}
              </div>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
              <div className="text-xs text-slate-500 dark:text-slate-400">Gesamtumsatz</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#0057A3] dark:text-sky-400 mt-1">
                {formatEuro(totalRevenue)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
              <div className="text-xs text-slate-500 dark:text-slate-400">Bargeld-Kasse</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                {formatEuro(cashTotal)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
              <div className="text-xs text-slate-500 dark:text-slate-400">EC / Kontaktlos</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                {formatEuro(ecTotal)}
              </div>
            </div>
          </div>

          {/* Driver & Vehicle Config */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
              <UserCheck className="w-4 h-4 text-[#0057A3] dark:text-sky-400" />
              <span>Fahrer- & Fahrzeugdaten (auf Bon gedruckt)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Fahrer-Nr.</label>
                <input
                  type="text"
                  value={driver.driverId}
                  onChange={(e) => onUpdateDriver({ driverId: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Fahrername</label>
                <input
                  type="text"
                  value={driver.driverName}
                  onChange={(e) => onUpdateDriver({ driverName: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Wagen-Nr.</label>
                <input
                  type="text"
                  value={driver.vehicleId}
                  onChange={(e) => onUpdateDriver({ vehicleId: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Verkehrsbetrieb</label>
                <input
                  type="text"
                  value={driver.companyName}
                  onChange={(e) => onUpdateDriver({ companyName: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Filter & Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Beleg-Nr., Haltestelle, Linie oder Ticketart suchen..."
                className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
              />
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0">
              {(['alle', 'gueltig', 'storno'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setFilterMode(mode)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    filterMode === mode
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {mode === 'alle' ? 'Alle' : mode === 'gueltig' ? 'Gültig' : 'Storniert'}
                </button>
              ))}
            </div>
          </div>

          {/* Ticket Table / List */}
          {filteredTickets.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Keine Fahrscheine in dieser Ansicht vorhanden
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Gedruckte Fahrscheine erscheinen hier automatisch mit Zeitstempel und Zahlungsart.
              </p>
            </div>
          ) : (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredTickets.map((t) => {
                  const time = new Date(t.timestamp).toLocaleTimeString('de-DE', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  return (
                    <div
                      key={t.id}
                      className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        t.voided ? 'bg-red-50/50 dark:bg-red-950/20 opacity-75' : 'bg-white dark:bg-slate-900'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            #{t.ticketNumber}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{time} Uhr</span>
                          <span aria-hidden="true">·</span>
                          <span>Linie {t.lineNumber}</span>
                          <span aria-hidden="true">·</span>
                          <span>{t.paymentMethod === 'bar' ? 'Bar' : t.paymentMethod === 'ec' ? 'EC' : 'Abo/Gutschein'}</span>
                          {t.voided && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-red-600 dark:text-red-400 font-bold">
                                STORNIERT ({t.voidReason})
                              </span>
                            </>
                          )}
                        </div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {t.originStop} → {t.destinationStop}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400 truncate">
                          {t.items
                            .map((i) => `${i.quantity > 1 ? `${i.quantity}x ` : ''}${i.productName}`)
                            .join(', ')}
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                        <span
                          className={`text-base font-bold font-mono tabular-nums mr-2 ${
                            t.voided ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {formatEuro(t.totalAmount)}
                        </span>

                        <button
                          onClick={() => onReprintTicket(t)}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                          title="Fahrschein erneut drucken"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Nachdruck</span>
                        </button>

                        {!t.voided && (
                          <button
                            onClick={() => {
                              setVoidTargetId(t.id);
                              setVoidReason('Fehleingabe Fahrgast');
                            }}
                            className="min-h-[40px] px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold text-red-700 dark:text-red-400 flex items-center gap-1.5 transition-colors cursor-pointer"
                            title="Fahrschein stornieren"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>Storno</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Inline Void confirmation */}
          {voidTargetId && (
            <div className="p-4 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex-1 space-y-1">
                <div className="text-xs font-bold text-red-800 dark:text-red-300">
                  Stornogrund auswählen / bestätigen
                </div>
                <input
                  type="text"
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-red-200 dark:border-red-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setVoidTargetId(null)}
                  className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Abbrechen
                </button>
                <button
                  onClick={() => {
                    onVoidTicket(voidTargetId, voidReason || 'Storno');
                    setVoidTargetId(null);
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Endgültig stornieren
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-3">
          {!confirmReset ? (
            <button
              onClick={() => setConfirmReset(true)}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Schicht zurücksetzen</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-red-700 dark:text-red-400">
                Alle Schichtdaten löschen?
              </span>
              <button
                onClick={() => {
                  onResetShift();
                  setConfirmReset(false);
                }}
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
              >
                Ja, neue Schicht
              </button>
              <button
                onClick={() => setConfirmReset(false)}
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold cursor-pointer"
              >
                Nein
              </button>
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              onClick={onPrintShiftReport}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0057A3] hover:bg-[#004685] text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Z-Bon (Schichtbericht) drucken</span>
            </button>
            <button
              onClick={onClose}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Schließen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
