import React from 'react';
import {
  AlertTriangle,
  Bluetooth,
  BluetoothOff,
  CheckCircle2,
  Globe,
  Printer,
  QrCode,
  Scissors,
  Smartphone,
  Usb,
  X,
} from 'lucide-react';
import { PrinterPaperWidth, PrinterStatus } from '../types/ticketing';
import {
  isAppleTouchDevice,
  isWebBluetoothSupported,
  isWebSerialSupported,
} from '../utils/escpos';

interface PrinterModalProps {
  isOpen: boolean;
  onClose: () => void;
  status: PrinterStatus;
  onConnectBluetooth: () => Promise<void>;
  onConnectSerial: () => Promise<void>;
  onSelectMode: (mode: 'airprint' | 'passprnt' | 'bridge', deviceName: string) => void;
  onDisconnect: () => Promise<void>;
  onTestPrint: () => Promise<void>;
  onUpdateSettings: (patch: Partial<PrinterStatus>) => void;
}

export const PrinterModal: React.FC<PrinterModalProps> = ({
  isOpen,
  onClose,
  status,
  onConnectBluetooth,
  onConnectSerial,
  onSelectMode,
  onDisconnect,
  onTestPrint,
  onUpdateSettings,
}) => {
  if (!isOpen) return null;

  const bleSupported = isWebBluetoothSupported();
  const serialSupported = isWebSerialSupported();
  const isApple = isAppleTouchDevice();
  const isConnected = status.mode !== 'disconnected';

  const modeDescription =
    status.mode === 'bluetooth'
      ? 'Bluetooth BLE (ESC/POS direkt)'
      : status.mode === 'serial'
      ? 'USB / Serial (ESC/POS direkt)'
      : status.mode === 'passprnt'
      ? 'iPadOS Safari → Star PassPRNT (Bluetooth-App)'
      : status.mode === 'airprint'
      ? 'iPadOS Safari → AirPrint / Systemdruck'
      : status.mode === 'bridge'
      ? 'WLAN / HTTP Print-Bridge (ESC/POS)'
      : 'Ohne Kopplung wird beim Drucken der Browser-/Systemdruck verwendet.';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="printer-modal-title"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0057A3]/10 dark:bg-[#0057A3]/25 text-[#0057A3] dark:text-sky-400 flex items-center justify-center">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h2 id="printer-modal-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Bondrucker & iPadOS / Bluetooth-Anbindung
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bluetooth BLE, iPadOS Safari (PassPRNT / AirPrint / Bridge) & USB-Serial
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Fenster schließen"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {/* Active Connection Banner */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {isConnected ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <BluetoothOff className="w-6 h-6 text-slate-400 shrink-0" />
              )}
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {isConnected
                    ? `Aktiv: ${status.deviceName}`
                    : 'Kein Drucker-Modus ausgewählt'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {modeDescription}
                </div>
              </div>
            </div>

            {isConnected && (
              <button
                onClick={onDisconnect}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Trennen
              </button>
            )}
          </div>

          {/* Error message if any */}
          {status.lastError && (
            <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 flex items-start gap-3 text-xs text-red-800 dark:text-red-300">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{status.lastError}</span>
            </div>
          )}

          {/* Direct Web Bluetooth & USB */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Direkte Hardware-Verbindung (BLE / USB)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={onConnectBluetooth}
                disabled={!bleSupported || status.isPrinting}
                className="min-h-[54px] px-4 py-3 rounded-xl bg-[#0057A3] hover:bg-[#004685] disabled:opacity-45 disabled:cursor-not-allowed text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <Bluetooth className="w-5 h-5 shrink-0" />
                <span>Bluetooth-Drucker (BLE)</span>
              </button>

              <button
                onClick={onConnectSerial}
                disabled={!serialSupported || status.isPrinting}
                className="min-h-[54px] px-4 py-3 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 disabled:opacity-45 disabled:cursor-not-allowed text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <Usb className="w-5 h-5 shrink-0" />
                <span>USB / Serial verbinden</span>
              </button>
            </div>
          </div>

          {/* Dedicated iPadOS / iOS Safari Section */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-sky-50/40 dark:bg-sky-950/20 space-y-3">
            <div className="flex items-start gap-2.5">
              <Smartphone className="w-5 h-5 text-[#0057A3] dark:text-sky-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  iPadOS & iOS Safari Druck-Modi
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  {isApple && !bleSupported
                    ? 'Apple Safari blockiert direktes Web Bluetooth auf dem iPad. Wählen Sie eine der folgenden iPad-Methoden oder öffnen Sie diese Web-App im kostenlosen iPad-Browser „Bluefy“ für direktes Bluetooth BLE:'
                    : 'Für iPads in Safari stehen AirPrint, Star PassPRNT (Bluetooth über App-Bridge) und WLAN/HTTP-Print-Bridge bereit:'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                onClick={() => onSelectMode('passprnt', 'Star PassPRNT (iPad Bluetooth)')}
                className={`min-h-[52px] px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  status.mode === 'passprnt'
                    ? 'border-[#0057A3] bg-[#0057A3] text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:border-[#0057A3]'
                }`}
              >
                <div className="text-xs font-bold">Star PassPRNT (Safari Bluetooth)</div>
                <div
                  className={`text-[11px] mt-0.5 ${
                    status.mode === 'passprnt' ? 'text-sky-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Druckt aus Safari über die Star PassPRNT iPad-App auf Bluetooth-Bon-Drucker
                </div>
              </button>

              <button
                onClick={() => onSelectMode('airprint', 'iPad AirPrint / Systemdruck')}
                className={`min-h-[52px] px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  status.mode === 'airprint'
                    ? 'border-[#0057A3] bg-[#0057A3] text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:border-[#0057A3]'
                }`}
              >
                <div className="text-xs font-bold">iPadOS AirPrint / Systemdruck</div>
                <div
                  className={`text-[11px] mt-0.5 ${
                    status.mode === 'airprint' ? 'text-sky-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Nutzt den nativen iPadOS Safari Druckdialog (AirPrint & Drucker-Apps)
                </div>
              </button>
            </div>

            {/* HTTP / WLAN Bridge */}
            <div className="pt-2 space-y-2">
              <label
                htmlFor="bridge-url-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                WLAN / Bluetooth-Bridge URL (ESC/POS HTTP POST)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="bridge-url-input"
                  type="url"
                  value={status.bridgeUrl}
                  onChange={(e) => onUpdateSettings({ bridgeUrl: e.target.value })}
                  placeholder="http://192.168.1.50:9100/print"
                  className="flex-1 h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-slate-100"
                />
                <button
                  onClick={() => onSelectMode('bridge', 'HTTP Print-Bridge')}
                  className={`min-h-[44px] px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer ${
                    status.mode === 'bridge'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white'
                  }`}
                >
                  <Globe className="w-4 h-4" />
                  <span>{status.mode === 'bridge' ? 'Bridge aktiv' : 'Bridge nutzen'}</span>
                </button>
              </div>
            </div>

            {!bleSupported && (
              <div className="text-[11px] text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl p-3 leading-relaxed">
                <strong>Tipp für günstige Bluetooth-Drucker auf dem iPad (Goojprt, Rongta, Munbyn, Xprinter):</strong>{' '}
                Laden Sie im App Store kostenlos <strong>„Bluefy – Web BLE Browser“</strong> herunter und öffnen Sie diese App in Bluefy. Dann funktioniert der Button <strong>„Bluetooth-Drucker (BLE)“</strong> direkt ohne Kabel und ohne Zusatz-Hardware.
              </div>
            )}
          </div>

          {/* Paper & ESC/POS Settings */}
          <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Bon-Format & Druckoptionen
            </h3>

            {/* Paper Width */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Rollenbreite (Thermopapier)
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Mobile Bluetooth-Drucker meist 58 mm, Kassendrucker 80 mm
                </div>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0">
                {([58, 80] as PrinterPaperWidth[]).map((w) => (
                  <button
                    key={w}
                    onClick={() => onUpdateSettings({ paperWidth: w })}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                      status.paperWidth === w
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {w} mm
                  </button>
                ))}
              </div>
            </div>

            {/* Toggles */}
            <label className="flex items-center justify-between gap-4 cursor-pointer py-1">
              <div className="flex items-center gap-3">
                <Scissors className="w-4 h-4 text-slate-500" />
                <div>
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Papierschnitt nach Druck (Auto-Cut)
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Sendet ESC/POS GS V Schnittbefehl nach jedem Fahrschein
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={status.autoCut}
                onChange={(e) => onUpdateSettings({ autoCut: e.target.checked })}
                className="w-5 h-5 accent-[#0057A3] rounded cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer py-1">
              <div className="flex items-center gap-3">
                <QrCode className="w-4 h-4 text-slate-500" />
                <div>
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    QR-Kontrollcode auf Bon drucken
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Enthält Ticket-ID, Linie, Zone und Prüfsumme
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={status.printQrCode}
                onChange={(e) => onUpdateSettings({ printQrCode: e.target.checked })}
                className="w-5 h-5 accent-[#0057A3] rounded cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer py-1">
              <div>
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  ASCII-Umlaut-Modus (Ä → Ae, € → EUR)
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Aktivieren, falls ältere Mini-Bondrucker Umlaute falsch drucken
                </div>
              </div>
              <input
                type="checkbox"
                checked={status.useAsciiFallback}
                onChange={(e) => onUpdateSettings({ useAsciiFallback: e.target.checked })}
                className="w-5 h-5 accent-[#0057A3] rounded cursor-pointer"
              />
            </label>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={onTestPrint}
            disabled={status.isPrinting}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Testbon drucken</span>
          </button>

          <button
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Fertig
          </button>
        </div>
      </div>
    </div>
  );
};
