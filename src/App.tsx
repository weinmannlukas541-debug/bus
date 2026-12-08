import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Bike,
  Bluetooth,
  Bus,
  Check,
  ChevronRight,
  Clock,
  CreditCard,
  Dog,
  Eye,
  FileText,
  MapPin,
  Minus,
  Moon,
  Plus,
  Printer,
  RotateCcw,
  Sun,
  Ticket,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import {
  BUS_LINES,
  TARIFF_STEPS,
  TICKET_PRODUCTS,
  calculateTariffStep,
  formatEuro,
  getProductPrice,
} from './data/ostalbTariff';
import {
  CartItem,
  DriverConfig,
  IssuedTicket,
  PaymentMethod,
  PrinterStatus,
  TariffStepId,
  TicketCategoryGroup,
  TicketProduct,
} from './types/ticketing';
import {
  buildShiftHtmlForPassPrnt,
  buildShiftReportEscPos,
  buildTestPrintEscPos,
  buildTicketEscPos,
  buildTicketHtmlForPassPrnt,
  connectBluetoothPrinter,
  connectSerialPrinter,
  disconnectPrinter,
  downloadEscPosFile,
  sendBytesToPrinter,
  sendBytesViaHttpBridge,
  triggerStarPassPrnt,
} from './utils/escpos';
import { ThermalReceiptPreview } from './components/ThermalReceiptPreview';
import { PrinterModal } from './components/PrinterModal';
import { ShiftJournalModal } from './components/ShiftJournalModal';

const STORAGE_TICKETS_KEY = 'ostalbticket_shift_tickets_v1';
const STORAGE_DRIVER_KEY = 'ostalbticket_driver_config_v1';
const STORAGE_PRINTER_PREFS_KEY = 'ostalbticket_printer_prefs_v1';
const STORAGE_THEME_KEY = 'ostalbticket_theme_v1';

const DEFAULT_DRIVER: DriverConfig = {
  driverId: 'F-418',
  driverName: 'M. Weber',
  vehicleId: 'AA-OM 412',
  companyName: 'OstalbMobil Verkehrsbetrieb',
  shiftStartedAt: new Date().toISOString(),
};

function generateTicketNumber(count: number): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yy}${mm}${dd}-${String(count + 1).padStart(4, '0')}`;
}

function generateValidationCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export default function App() {
  // Theme (Daylight / Nachtschicht)
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage error
    }
  }, [darkMode]);

  // Driver & Shift persistence
  const [driver, setDriver] = useState<DriverConfig>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_DRIVER_KEY);
      if (raw) return JSON.parse(raw) as DriverConfig;
    } catch {
      // fallback
    }
    return DEFAULT_DRIVER;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DRIVER_KEY, JSON.stringify(driver));
    } catch {
      // Ignore
    }
  }, [driver]);

  const [issuedTickets, setIssuedTickets] = useState<IssuedTicket[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_TICKETS_KEY);
      if (raw) return JSON.parse(raw) as IssuedTicket[];
    } catch {
      // fallback
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TICKETS_KEY, JSON.stringify(issuedTickets));
    } catch {
      // Ignore
    }
  }, [issuedTickets]);

  // Printer State
  const [printerStatus, setPrinterStatus] = useState<PrinterStatus>(() => {
    let savedWidth: 58 | 80 = 58;
    let savedCut = true;
    let savedQr = true;
    let savedAscii = false;
    let savedBridgeUrl = '';
    let savedMode: PrinterStatus['mode'] = 'disconnected';
    let savedDeviceName: string | null = null;
    try {
      const raw = localStorage.getItem(STORAGE_PRINTER_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.paperWidth === 80) savedWidth = 80;
        if (typeof parsed.autoCut === 'boolean') savedCut = parsed.autoCut;
        if (typeof parsed.printQrCode === 'boolean') savedQr = parsed.printQrCode;
        if (typeof parsed.useAsciiFallback === 'boolean') savedAscii = parsed.useAsciiFallback;
        if (typeof parsed.bridgeUrl === 'string') savedBridgeUrl = parsed.bridgeUrl;
        if (parsed.mode === 'airprint' || parsed.mode === 'passprnt' || parsed.mode === 'bridge') {
          savedMode = parsed.mode;
          savedDeviceName =
            typeof parsed.deviceName === 'string' ? parsed.deviceName : null;
        }
      }
    } catch {
      // Ignore
    }
    return {
      mode: savedMode,
      deviceName: savedDeviceName,
      paperWidth: savedWidth,
      autoCut: savedCut,
      printQrCode: savedQr,
      useAsciiFallback: savedAscii,
      bridgeUrl: savedBridgeUrl,
      isPrinting: false,
      lastError: null,
    };
  });

  const updatePrinterSettings = (patch: Partial<PrinterStatus>) => {
    setPrinterStatus((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(
          STORAGE_PRINTER_PREFS_KEY,
          JSON.stringify({
            paperWidth: next.paperWidth,
            autoCut: next.autoCut,
            printQrCode: next.printQrCode,
            useAsciiFallback: next.useAsciiFallback,
            bridgeUrl: next.bridgeUrl,
            mode:
              next.mode === 'airprint' || next.mode === 'passprnt' || next.mode === 'bridge'
                ? next.mode
                : 'disconnected',
            deviceName: next.deviceName,
          })
        );
      } catch {
        // Ignore
      }
      return next;
    });
  };

  // Route & Stop State
  const [selectedLineId, setSelectedLineId] = useState<string>(BUS_LINES[0].id);
  const [isReversed, setIsReversed] = useState<boolean>(false);
  const [originStopIdx, setOriginStopIdx] = useState<number>(0);
  const [destStopIdx, setDestStopIdx] = useState<number>(3);
  const [manualStepOverride, setManualStepOverride] = useState<TariffStepId | null>(null);

  const activeLine = useMemo(
    () => BUS_LINES.find((l) => l.id === selectedLineId) ?? BUS_LINES[0],
    [selectedLineId]
  );

  const routeStops = useMemo(
    () => (isReversed ? [...activeLine.stops].reverse() : activeLine.stops),
    [activeLine, isReversed]
  );

  const safeOriginIdx = Math.min(originStopIdx, routeStops.length - 1);
  const safeDestIdx = Math.min(destStopIdx, routeStops.length - 1);
  const originStop = routeStops[safeOriginIdx];
  const destStop = routeStops[safeDestIdx];

  const autoTariffStep = useMemo(
    () => calculateTariffStep(routeStops, safeOriginIdx, safeDestIdx),
    [routeStops, safeOriginIdx, safeDestIdx]
  );

  const activeTariffStep: TariffStepId = manualStepOverride ?? autoTariffStep;
  const activeTariffInfo = useMemo(
    () => TARIFF_STEPS.find((s) => s.id === activeTariffStep) ?? TARIFF_STEPS[1],
    [activeTariffStep]
  );

  // Ticket Selection & Cart State
  const [categoryFilter, setCategoryFilter] = useState<'alle' | TicketCategoryGroup>('alle');
  const [isReturnTrip, setIsReturnTrip] = useState<boolean>(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bar');
  const [cashGivenInput, setCashGivenInput] = useState<string>('');

  // UI View & Modals
  const [mobileSection, setMobileSection] = useState<'strecke' | 'tickets' | 'kasse'>('strecke');
  const [isPrinterModalOpen, setIsPrinterModalOpen] = useState<boolean>(false);
  const [isJournalModalOpen, setIsJournalModalOpen] = useState<boolean>(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState<boolean>(false);
  const [previewTicket, setPreviewTicket] = useState<IssuedTicket | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!feedbackBanner) return;
    const timer = setTimeout(() => setFeedbackBanner(null), 4200);
    return () => clearTimeout(timer);
  }, [feedbackBanner]);

  const handleSelectLine = (lineId: string) => {
    setSelectedLineId(lineId);
    setIsReversed(false);
    setOriginStopIdx(0);
    setDestStopIdx(2);
    setManualStepOverride(null);
  };

  const handleReverseDirection = () => {
    setIsReversed((prev) => !prev);
    setOriginStopIdx(0);
    setDestStopIdx(Math.min(2, routeStops.length - 1));
    setManualStepOverride(null);
  };

  const handleNextStop = () => {
    if (safeOriginIdx < routeStops.length - 1) {
      const nextOrigin = safeOriginIdx + 1;
      setOriginStopIdx(nextOrigin);
      if (safeDestIdx <= nextOrigin) {
        setDestStopIdx(Math.min(nextOrigin + 1, routeStops.length - 1));
      }
      setManualStepOverride(null);
    }
  };

  const filteredProducts = useMemo(() => {
    if (categoryFilter === 'alle') return TICKET_PRODUCTS;
    return TICKET_PRODUCTS.filter((p) => p.group === categoryFilter);
  }, [categoryFilter]);

  const cartTotal = useMemo(
    () => Number(cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0).toFixed(2)),
    [cart]
  );

  const totalItemsCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const parsedCashGiven = useMemo(() => {
    const normalized = cashGivenInput.replace(',', '.');
    const val = parseFloat(normalized);
    return Number.isFinite(val) ? val : null;
  }, [cashGivenInput]);

  const cashChange = useMemo(() => {
    if (paymentMethod !== 'bar' || parsedCashGiven === null) return null;
    return Number((parsedCashGiven - cartTotal).toFixed(2));
  }, [paymentMethod, parsedCashGiven, cartTotal]);

  const addProductToCart = (product: TicketProduct, qtyDelta = 1) => {
    const unitPrice = getProductPrice(product, activeTariffStep, isReturnTrip);
    const supportsReturn =
      product.group === 'einzel' ||
      product.id === 'fahrrad-einzel' ||
      product.id === 'hund-ticket' ||
      product.id === 'rufbus-zuschlag';
    const actualReturn = isReturnTrip && supportsReturn;

    setCart((prev) => {
      const existingIdx = prev.findIndex(
        (item) =>
          item.productId === product.id &&
          item.tariffStep === activeTariffStep &&
          item.originStop === originStop.shortName &&
          item.destinationStop === destStop.shortName &&
          item.isReturnTrip === actualReturn
      );

      if (existingIdx >= 0) {
        const updated = [...prev];
        const newQty = updated[existingIdx].quantity + qtyDelta;
        if (newQty <= 0) {
          updated.splice(existingIdx, 1);
        } else {
          updated[existingIdx] = { ...updated[existingIdx], quantity: newQty };
        }
        return updated;
      }

      if (qtyDelta <= 0) return prev;

      const newItem: CartItem = {
        id: `${product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        productId: product.id,
        productName: product.name,
        group: product.group,
        originStop: originStop.shortName,
        destinationStop: destStop.shortName,
        originZone: originStop.zone,
        destinationZone: destStop.zone,
        tariffStep: activeTariffStep,
        tariffLabel: activeTariffInfo.shortLabel,
        lineNumber: activeLine.number,
        isReturnTrip: actualReturn,
        unitPrice,
        quantity: qtyDelta,
        vatRate: product.vatRate,
        validityLabel: product.validityLabel,
      };
      return [...prev, newItem];
    });
  };

  const getProductCartQuantity = (productId: string): number => {
    return cart
      .filter(
        (item) =>
          item.productId === productId &&
          item.tariffStep === activeTariffStep &&
          item.originStop === originStop.shortName &&
          item.destinationStop === destStop.shortName
      )
      .reduce((sum, item) => sum + item.quantity, 0);
  };

  const updateCartItemQty = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === itemId ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const clearCart = () => {
    setCart([]);
    setCashGivenInput('');
  };

  // Printer connection handlers
  const handleConnectBluetooth = async () => {
    updatePrinterSettings({ lastError: null });
    try {
      const { deviceName } = await connectBluetoothPrinter(() => {
        setPrinterStatus((prev) => ({
          ...prev,
          mode: 'disconnected',
          deviceName: null,
        }));
        setFeedbackBanner({
          type: 'info',
          text: 'Bluetooth-Bondrucker wurde getrennt.',
        });
      });
      setPrinterStatus((prev) => ({
        ...prev,
        mode: 'bluetooth',
        deviceName,
        lastError: null,
      }));
      setFeedbackBanner({
        type: 'success',
        text: `Bluetooth-Drucker "${deviceName}" verbunden.`,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Bluetooth-Verbindung fehlgeschlagen.';
      updatePrinterSettings({ lastError: message });
    }
  };

  const handleConnectSerial = async () => {
    updatePrinterSettings({ lastError: null });
    try {
      const { deviceName } = await connectSerialPrinter(() => {
        setPrinterStatus((prev) => ({
          ...prev,
          mode: 'disconnected',
          deviceName: null,
        }));
      });
      setPrinterStatus((prev) => ({
        ...prev,
        mode: 'serial',
        deviceName,
        lastError: null,
      }));
      setFeedbackBanner({
        type: 'success',
        text: `${deviceName} verbunden.`,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'USB/Serial-Verbindung fehlgeschlagen.';
      updatePrinterSettings({ lastError: message });
    }
  };

  const handleSelectIPadMode = (
    mode: 'airprint' | 'passprnt' | 'bridge',
    deviceName: string
  ) => {
    updatePrinterSettings({
      mode,
      deviceName,
      lastError: null,
    });
    setFeedbackBanner({
      type: 'success',
      text: `Druck-Modus "${deviceName}" aktiviert.`,
    });
  };

  const handleDisconnectPrinter = async () => {
    await disconnectPrinter();
    updatePrinterSettings({
      mode: 'disconnected',
      deviceName: null,
      lastError: null,
    });
  };

  const handleTestPrint = async () => {
    if (printerStatus.mode === 'disconnected' || printerStatus.mode === 'airprint') {
      setFeedbackBanner({
        type: 'info',
        text: 'Systemdruck / iPadOS AirPrint Testbon wird geöffnet.',
      });
      setTimeout(() => window.print(), 100);
      return;
    }

    if (printerStatus.mode === 'passprnt') {
      const html = `<html><body style="font-family:monospace;font-size:24px;padding:12px;"><h2 style="text-align:center;">OSTALBMOBIL TESTBON</h2><p>Star PassPRNT Verbindung aktiv.<br>Rolle: ${printerStatus.paperWidth} mm<br>Wagen: ${driver.vehicleId}</p></body></html>`;
      triggerStarPassPrnt(html, printerStatus.paperWidth);
      return;
    }

    updatePrinterSettings({ isPrinting: true, lastError: null });
    try {
      const bytes = buildTestPrintEscPos(driver, {
        paperWidth: printerStatus.paperWidth,
        autoCut: printerStatus.autoCut,
        useAsciiFallback: printerStatus.useAsciiFallback,
      });
      if (printerStatus.mode === 'bridge') {
        await sendBytesViaHttpBridge(printerStatus.bridgeUrl, bytes);
      } else {
        await sendBytesToPrinter(bytes);
      }
      setFeedbackBanner({
        type: 'success',
        text: 'Testbon erfolgreich an Bondrucker gesendet.',
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Fehler beim Senden des Testbons.';
      updatePrinterSettings({ lastError: message });
    } finally {
      updatePrinterSettings({ isPrinting: false });
    }
  };

  // Issue & Print Ticket
  const handleIssueAndPrint = async (triggerSystemPrintIfDisconnected = false) => {
    if (cart.length === 0) return;

    const newTicket: IssuedTicket = {
      id: `tkt-${Date.now()}`,
      ticketNumber: generateTicketNumber(issuedTickets.length),
      timestamp: new Date().toISOString(),
      driverId: driver.driverId,
      vehicleId: driver.vehicleId,
      lineNumber: activeLine.number,
      lineName: activeLine.name,
      originStop: originStop.name,
      destinationStop: destStop.name,
      originZone: originStop.zone,
      destinationZone: destStop.zone,
      tariffStep: activeTariffStep,
      items: cart,
      totalAmount: cartTotal,
      paymentMethod,
      cashGiven:
        paymentMethod === 'bar' && parsedCashGiven !== null ? parsedCashGiven : undefined,
      cashChange:
        paymentMethod === 'bar' && cashChange !== null && cashChange >= 0
          ? cashChange
          : undefined,
      voided: false,
      printedVia: printerStatus.mode === 'disconnected' ? 'vorschau' : printerStatus.mode,
      validationCode: generateValidationCode(),
    };

    const shouldUseSystemPrint =
      printerStatus.mode === 'airprint' ||
      (printerStatus.mode === 'disconnected' && triggerSystemPrintIfDisconnected);

    if (printerStatus.mode === 'bluetooth' || printerStatus.mode === 'serial' || printerStatus.mode === 'bridge') {
      updatePrinterSettings({ isPrinting: true, lastError: null });
      try {
        const bytes = buildTicketEscPos(newTicket, driver, {
          paperWidth: printerStatus.paperWidth,
          autoCut: printerStatus.autoCut,
          printQrCode: printerStatus.printQrCode,
          useAsciiFallback: printerStatus.useAsciiFallback,
        });
        if (printerStatus.mode === 'bridge') {
          await sendBytesViaHttpBridge(printerStatus.bridgeUrl, bytes);
          newTicket.printedVia = 'bridge';
        } else {
          const via = await sendBytesToPrinter(bytes);
          newTicket.printedVia = via;
        }
        setFeedbackBanner({
          type: 'success',
          text: `Fahrschein #${newTicket.ticketNumber} gedruckt (${formatEuro(newTicket.totalAmount)}).`,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Druckfehler';
        updatePrinterSettings({ lastError: msg });
        setFeedbackBanner({
          type: 'error',
          text: `Druckfehler: ${msg}. Bon im Journal gespeichert.`,
        });
      } finally {
        updatePrinterSettings({ isPrinting: false });
      }
    } else if (printerStatus.mode === 'passprnt') {
      newTicket.printedVia = 'passprnt';
      setFeedbackBanner({
        type: 'success',
        text: `Fahrschein #${newTicket.ticketNumber} an Star PassPRNT übergeben.`,
      });
      const html = buildTicketHtmlForPassPrnt(newTicket, driver, printerStatus.paperWidth);
      setTimeout(() => triggerStarPassPrnt(html, printerStatus.paperWidth), 120);
    } else {
      setFeedbackBanner({
        type: 'success',
        text: `Fahrschein #${newTicket.ticketNumber} erstellt (${formatEuro(newTicket.totalAmount)}).`,
      });
    }

    setIssuedTickets((prev) => [newTicket, ...prev]);
    setPreviewTicket(newTicket);
    setCart([]);
    setCashGivenInput('');

    if (shouldUseSystemPrint) {
      setTimeout(() => {
        window.print();
      }, 150);
    }
  };

  const handleReprintTicket = async (ticket: IssuedTicket) => {
    setPreviewTicket(ticket);
    if (printerStatus.mode === 'bluetooth' || printerStatus.mode === 'serial' || printerStatus.mode === 'bridge') {
      updatePrinterSettings({ isPrinting: true, lastError: null });
      try {
        const bytes = buildTicketEscPos(ticket, driver, {
          paperWidth: printerStatus.paperWidth,
          autoCut: printerStatus.autoCut,
          printQrCode: printerStatus.printQrCode,
          useAsciiFallback: printerStatus.useAsciiFallback,
        });
        if (printerStatus.mode === 'bridge') {
          await sendBytesViaHttpBridge(printerStatus.bridgeUrl, bytes);
        } else {
          await sendBytesToPrinter(bytes);
        }
        setFeedbackBanner({
          type: 'success',
          text: `Nachdruck #${ticket.ticketNumber} an Drucker gesendet.`,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Druckfehler';
        setFeedbackBanner({ type: 'error', text: `Nachdruck fehlgeschlagen: ${msg}` });
      } finally {
        updatePrinterSettings({ isPrinting: false });
      }
    } else if (printerStatus.mode === 'passprnt') {
      const html = buildTicketHtmlForPassPrnt(ticket, driver, printerStatus.paperWidth);
      triggerStarPassPrnt(html, printerStatus.paperWidth);
    } else if (printerStatus.mode === 'airprint') {
      setTimeout(() => window.print(), 120);
    } else {
      setIsJournalModalOpen(false);
      setIsReceiptModalOpen(true);
    }
  };

  const handlePrintShiftReport = async () => {
    if (printerStatus.mode === 'bluetooth' || printerStatus.mode === 'serial' || printerStatus.mode === 'bridge') {
      updatePrinterSettings({ isPrinting: true, lastError: null });
      try {
        const bytes = buildShiftReportEscPos(issuedTickets, driver, {
          paperWidth: printerStatus.paperWidth,
          autoCut: printerStatus.autoCut,
          useAsciiFallback: printerStatus.useAsciiFallback,
        });
        if (printerStatus.mode === 'bridge') {
          await sendBytesViaHttpBridge(printerStatus.bridgeUrl, bytes);
        } else {
          await sendBytesToPrinter(bytes);
        }
        setFeedbackBanner({
          type: 'success',
          text: 'Schichtbericht (Z-Bon) erfolgreich gedruckt.',
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Druckfehler';
        setFeedbackBanner({ type: 'error', text: `Z-Bon Fehler: ${msg}` });
      } finally {
        updatePrinterSettings({ isPrinting: false });
      }
    } else if (printerStatus.mode === 'passprnt') {
      const html = buildShiftHtmlForPassPrnt(issuedTickets, driver, printerStatus.paperWidth);
      triggerStarPassPrnt(html, printerStatus.paperWidth);
    } else {
      setFeedbackBanner({
        type: 'info',
        text: 'Für direkten Z-Bon-Druck bitte Bluetooth-, Bridge- oder PassPRNT-Modus wählen.',
      });
    }
  };

  const handleVoidTicket = (ticketId: string, reason: string) => {
    setIssuedTickets((prev) =>
      prev.map((t) => (t.id === ticketId ? { ...t, voided: true, voidReason: reason } : t))
    );
    if (previewTicket?.id === ticketId) {
      setPreviewTicket((prev) => (prev ? { ...prev, voided: true, voidReason: reason } : null));
    }
    setFeedbackBanner({
      type: 'info',
      text: 'Fahrschein wurde im Schichtjournal storniert.',
    });
  };

  const handleResetShift = () => {
    setIssuedTickets([]);
    setPreviewTicket(null);
    setDriver((prev) => ({ ...prev, shiftStartedAt: new Date().toISOString() }));
    setFeedbackBanner({
      type: 'success',
      text: 'Neue Schicht gestartet. Zähler zurückgesetzt.',
    });
  };

  // Live draft preview when cart has items, otherwise latest issued ticket
  const activeReceiptToDisplay: IssuedTicket = useMemo(() => {
    if (cart.length > 0) {
      return {
        id: 'draft',
        ticketNumber: generateTicketNumber(issuedTickets.length),
        timestamp: new Date().toISOString(),
        driverId: driver.driverId,
        vehicleId: driver.vehicleId,
        lineNumber: activeLine.number,
        lineName: activeLine.name,
        originStop: originStop.name,
        destinationStop: destStop.name,
        originZone: originStop.zone,
        destinationZone: destStop.zone,
        tariffStep: activeTariffStep,
        items: cart,
        totalAmount: cartTotal,
        paymentMethod,
        cashGiven:
          paymentMethod === 'bar' && parsedCashGiven !== null ? parsedCashGiven : undefined,
        cashChange:
          paymentMethod === 'bar' && cashChange !== null && cashChange >= 0
            ? cashChange
            : undefined,
        voided: false,
        printedVia: 'vorschau',
        validationCode: 'VORSCHAU',
      };
    }
    if (previewTicket) return previewTicket;
    return {
      id: 'sample',
      ticketNumber: generateTicketNumber(issuedTickets.length),
      timestamp: new Date().toISOString(),
      driverId: driver.driverId,
      vehicleId: driver.vehicleId,
      lineNumber: activeLine.number,
      lineName: activeLine.name,
      originStop: originStop.name,
      destinationStop: destStop.name,
      originZone: originStop.zone,
      destinationZone: destStop.zone,
      tariffStep: activeTariffStep,
      items: [
        {
          id: 'sample-item',
          productId: 'einzel-erw',
          productName: 'Einzelfahrschein Erwachsene',
          group: 'einzel',
          originStop: originStop.shortName,
          destinationStop: destStop.shortName,
          originZone: originStop.zone,
          destinationZone: destStop.zone,
          tariffStep: activeTariffStep,
          tariffLabel: activeTariffInfo.shortLabel,
          lineNumber: activeLine.number,
          isReturnTrip: false,
          unitPrice: getProductPrice(TICKET_PRODUCTS[0], activeTariffStep, false),
          quantity: 1,
          vatRate: 7,
          validityLabel: TICKET_PRODUCTS[0].validityLabel,
        },
      ],
      totalAmount: getProductPrice(TICKET_PRODUCTS[0], activeTariffStep, false),
      paymentMethod: 'bar',
      voided: false,
      printedVia: 'vorschau',
      validationCode: 'MUSTER01',
    };
  }, [
    cart,
    previewTicket,
    issuedTickets.length,
    driver.driverId,
    driver.vehicleId,
    activeLine.number,
    activeLine.name,
    originStop.name,
    originStop.shortName,
    originStop.zone,
    destStop.name,
    destStop.shortName,
    destStop.zone,
    activeTariffStep,
    activeTariffInfo.shortLabel,
    cartTotal,
    paymentMethod,
    parsedCashGiven,
    cashChange,
  ]);

  const shiftRevenue = useMemo(
    () =>
      issuedTickets
        .filter((t) => !t.voided)
        .reduce((sum, t) => sum + t.totalAmount, 0),
    [issuedTickets]
  );

  const getProductIcon = (product: TicketProduct) => {
    if (product.id.includes('fahrrad')) return <Bike className="w-4 h-4 shrink-0" />;
    if (product.id.includes('hund')) return <Dog className="w-4 h-4 shrink-0" />;
    if (product.id.includes('gruppe')) return <Users className="w-4 h-4 shrink-0" />;
    if (product.group === 'zeit') return <Clock className="w-4 h-4 shrink-0" />;
    return <Ticket className="w-4 h-4 shrink-0" />;
  };

  return (
    <>
    <div className="no-print min-h-screen flex flex-col bg-[#F3F5F8] dark:bg-[#0B111B] text-slate-900 dark:text-slate-100">
      {/* Top Bar (Strict 3-Zone Contract) */}
      <header className="sticky top-0 z-30 h-14 sm:h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-[#0057A3] text-white flex items-center justify-center shrink-0">
            <Bus className="w-4 h-4" />
          </div>
          <span className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            OstalbTicket
          </span>
        </div>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600 dark:text-slate-300">
          <button
            onClick={() => setIsJournalModalOpen(false)}
            className="hover:text-[#0057A3] dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            Fahrscheindrucker
          </button>
          <button
            onClick={() => setIsJournalModalOpen(true)}
            className="hover:text-[#0057A3] dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 tabular-nums"
          >
            Schichtjournal ({issuedTickets.filter((t) => !t.voided).length})
          </button>
          <button
            onClick={() => setIsReceiptModalOpen(true)}
            className="hover:text-[#0057A3] dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            Bon-Vorschau
          </button>
          <button
            onClick={() => setDarkMode((d) => !d)}
            className="hover:text-[#0057A3] dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 flex items-center gap-1.5"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{darkMode ? 'Tagmodus' : 'Nachtschicht'}</span>
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setDarkMode((d) => !d)}
            className="md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label={darkMode ? 'Tagmodus aktivieren' : 'Nachtschicht aktivieren'}
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setIsPrinterModalOpen(true)}
            className={`min-h-[40px] px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              printerStatus.mode !== 'disconnected'
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-[#0057A3] hover:bg-[#004685] text-white'
            }`}
          >
            <Bluetooth className="w-4 h-4 shrink-0" />
            <span>
              {printerStatus.mode !== 'disconnected'
                ? `${printerStatus.deviceName}`
                : 'Bondrucker verbinden'}
            </span>
          </button>
        </div>
      </header>

      {/* Secondary Operational Context Strip (Driver, Active Route, Shift Sum - Unboxed Metadata) */}
      <div className="bg-white/80 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-2 font-medium tabular-nums">
          <span className="font-bold text-slate-900 dark:text-slate-100">
            Linie {activeLine.number}
          </span>
          <span aria-hidden="true">·</span>
          <span className="truncate max-w-[260px] sm:max-w-none">{activeLine.name}</span>
          <span aria-hidden="true">·</span>
          <span>
            Wagen {driver.vehicleId} ({driver.driverId})
          </span>
        </div>

        <div className="flex items-center gap-4 tabular-nums">
          <button
            onClick={() => setIsJournalModalOpen(true)}
            className="md:hidden font-semibold text-[#0057A3] dark:text-sky-400 flex items-center gap-1 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Journal ({issuedTickets.filter((t) => !t.voided).length})</span>
          </button>
          <span>
            Schichtumsatz:{' '}
            <strong className="font-mono text-slate-900 dark:text-slate-100">
              {formatEuro(shiftRevenue)}
            </strong>
          </span>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackBanner && (
        <div className="px-4 lg:px-6 pt-3">
          <div
            className={`px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-3 ${
              feedbackBanner.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                : feedbackBanner.type === 'error'
                ? 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800 text-red-800 dark:text-red-300'
                : 'bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-300'
            }`}
          >
            <span>{feedbackBanner.text}</span>
            <button
              onClick={() => setFeedbackBanner(null)}
              className="underline text-xs cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* Mobile / Portrait Tablet Section Switcher */}
      <div className="lg:hidden px-4 pt-3">
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl">
          <button
            onClick={() => setMobileSection('strecke')}
            className={`min-h-[44px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              mobileSection === 'strecke'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            1. Bis wohin?
          </button>
          <button
            onClick={() => setMobileSection('tickets')}
            className={`min-h-[44px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              mobileSection === 'tickets'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            2. Tickets
          </button>
          <button
            onClick={() => setMobileSection('kasse')}
            className={`min-h-[44px] rounded-lg text-xs font-bold transition-colors tabular-nums cursor-pointer ${
              mobileSection === 'kasse'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            3. Kasse ({totalItemsCount})
          </button>
        </div>
      </div>

      {/* Main 3-Column Tablet / Desktop Driver Cockpit */}
      <main className="flex-1 p-4 lg:p-5 pb-28 lg:pb-6 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 max-w-[1680px] w-full mx-auto items-start">
        {/* COLUMN 1: LINIE, EINSTIEG & ZIELHALTESTELLE ("Bis wohin?") */}
        <section
          className={`lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 ${
            mobileSection === 'strecke' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Linie & Zielhaltestelle
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Einstieg und Ziel wählen — Preisstufe berechnet sich automatisch
              </p>
            </div>
            <button
              onClick={handleReverseDirection}
              className="min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
              title="Fahrtrichtung umkehren"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Wenden</span>
            </button>
          </div>

          {/* Bus Line Selector */}
          <div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              Buslinie wählen
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {BUS_LINES.map((line) => {
                const active = line.id === selectedLineId;
                return (
                  <button
                    key={line.id}
                    onClick={() => handleSelectLine(line.id)}
                    className={`min-h-[46px] px-2 py-2 rounded-xl font-mono text-sm font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0057A3] text-white shadow-sm'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {line.number}
                  </button>
                );
              })}
            </div>
            <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
              {activeLine.operator} · {isReversed ? 'Rückfahrt' : 'Hinfahrt'}
            </div>
          </div>

          {/* Current Origin Stop + Next Stop button */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="origin-stop-select"
                className="text-xs font-semibold text-slate-500 dark:text-slate-400"
              >
                Einstieg (Aktuelle Haltestelle)
              </label>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                Zone {originStop.zone} · {originStop.zoneName}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <select
                id="origin-stop-select"
                value={safeOriginIdx}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setOriginStopIdx(next);
                  setManualStepOverride(null);
                }}
                className="flex-1 h-12 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white cursor-pointer"
              >
                {routeStops.map((s, idx) => (
                  <option key={s.id} value={idx}>
                    {idx + 1}. {s.name} (Z{s.zone})
                  </option>
                ))}
              </select>

              <button
                onClick={handleNextStop}
                disabled={safeOriginIdx >= routeStops.length - 1}
                className="h-12 px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center gap-1 transition-colors shrink-0 cursor-pointer"
                title="Zur nächsten Haltestelle weiterschalten"
              >
                <span>Nächster Halt</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Destination Stop Grid ("Bis wohin?") */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Zielhaltestelle (Bis wohin?)
              </span>
              <span className="text-xs font-mono font-bold text-[#0057A3] dark:text-sky-400 tabular-nums">
                {activeTariffInfo.label}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2 max-h-[340px] overflow-y-auto pr-1">
              {routeStops.map((stop, idx) => {
                const isSelected = idx === safeDestIdx;
                const isOrigin = idx === safeOriginIdx;
                const stepPreview = calculateTariffStep(routeStops, safeOriginIdx, idx);
                return (
                  <button
                    key={stop.id}
                    onClick={() => {
                      setDestStopIdx(idx);
                      setManualStepOverride(null);
                    }}
                    className={`min-h-[52px] px-3 py-2 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      isSelected
                        ? 'bg-[#0057A3] border-[#0057A3] text-white'
                        : isOrigin
                        ? 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:border-slate-300'
                        : 'bg-white dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:border-[#0057A3]/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{stop.shortName}</div>
                      <div
                        className={`text-[11px] font-mono tabular-nums truncate ${
                          isSelected ? 'text-sky-100' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        Z{stop.zone} · {stepPreview === 'K' ? 'Kurz' : `PS ${stepPreview}`}
                      </div>
                    </div>
                    {isSelected && <MapPin className="w-4 h-4 shrink-0 text-amber-300" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Direct Tariff Zone / Preisstufe Override */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Preisstufe direkt wählen
              </span>
              {manualStepOverride && (
                <button
                  onClick={() => setManualStepOverride(null)}
                  className="text-xs font-semibold text-[#0057A3] dark:text-sky-400 hover:underline cursor-pointer"
                >
                  Auto ({autoTariffStep === 'K' ? 'Kurz' : `PS ${autoTariffStep}`})
                </button>
              )}
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {TARIFF_STEPS.map((step) => {
                const active = activeTariffStep === step.id;
                return (
                  <button
                    key={step.id}
                    onClick={() => setManualStepOverride(step.id)}
                    className={`min-h-[42px] px-1.5 py-1.5 rounded-lg text-xs font-bold font-mono tabular-nums transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-400 text-slate-950 shadow-sm'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {step.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* COLUMN 2: FAHRKARTEN-AUSWAHL ("ALLES mögliche") */}
        <section
          className={`lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 ${
            mobileSection === 'tickets' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Fahrkarten & Tarife
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {originStop.shortName} → {destStop.shortName} ·{' '}
                <strong className="text-slate-800 dark:text-slate-200">
                  {activeTariffInfo.shortLabel}
                </strong>
              </p>
            </div>

            {/* Hin- & Rückfahrt Toggle */}
            <button
              onClick={() => setIsReturnTrip((r) => !r)}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                isReturnTrip
                  ? 'bg-amber-400 border-amber-500 text-slate-950'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>{isReturnTrip ? 'Hin- & Rückfahrt (2×)' : 'Einfache Fahrt'}</span>
            </button>
          </div>

          {/* Category Filter Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl overflow-x-auto">
            {(
              [
                { id: 'alle', label: 'Alle' },
                { id: 'einzel', label: 'Einzel' },
                { id: 'tages', label: 'Tageskarten' },
                { id: 'zusatz', label: 'Fahrrad & Zusatz' },
                { id: 'zeit', label: 'Zeitkarten' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setCategoryFilter(tab.id)}
                className={`min-h-[42px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === tab.id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Product Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[600px] overflow-y-auto pr-1">
            {filteredProducts.map((product) => {
              const price = getProductPrice(product, activeTariffStep, isReturnTrip);
              const inCartQty = getProductCartQuantity(product.id);

              return (
                <div
                  key={product.id}
                  className={`p-3.5 rounded-xl border transition-colors flex flex-col justify-between gap-3 ${
                    inCartQty > 0
                      ? 'border-[#0057A3] bg-sky-50/50 dark:bg-[#0057A3]/15'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/50 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <button
                    onClick={() => addProductToCart(product, 1)}
                    className="text-left w-full cursor-pointer group"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-sm leading-snug group-hover:text-[#0057A3] dark:group-hover:text-sky-400 transition-colors">
                        {getProductIcon(product)}
                        <span>{product.shortName}</span>
                      </div>
                      <span className="text-base font-extrabold font-mono tabular-nums text-[#0057A3] dark:text-sky-400 shrink-0">
                        {formatEuro(price)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
                      {product.description}
                    </p>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                      {product.validityLabel}
                    </div>
                  </button>

                  {/* Touch Quantity Controls */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-700/60">
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {product.pricingMode === 'fixed'
                        ? 'Festpreis'
                        : activeTariffInfo.shortLabel}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {inCartQty > 0 && (
                        <>
                          <button
                            onClick={() => addProductToCart(product, -1)}
                            className="w-10 h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center text-slate-800 dark:text-slate-100 cursor-pointer"
                            aria-label={`${product.shortName} reduzieren`}
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="w-7 text-center font-mono font-bold text-sm tabular-nums text-slate-900 dark:text-white">
                            {inCartQty}
                          </span>
                        </>
                      )}
                      <button
                        onClick={() => addProductToCart(product, 1)}
                        className="h-10 px-3 rounded-lg bg-[#0057A3] hover:bg-[#004685] text-white text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                        aria-label={`${product.shortName} hinzufügen`}
                      >
                        <Plus className="w-4 h-4" />
                        <span>{inCartQty > 0 ? '' : 'Wählen'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* COLUMN 3: WARENKORB, KASSIEREN & BONDRUCK */}
        <section
          className={`lg:col-span-3 space-y-4 ${
            mobileSection === 'kasse' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Warenkorb & Kasse
              </h2>
              {cart.length > 0 && (
                <button
                  onClick={clearCart}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Leeren</span>
                </button>
              )}
            </div>

            {/* Cart Items List */}
            {cart.length === 0 ? (
              <div className="py-6 px-3 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Noch keine Fahrkarte gewählt
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Tippen Sie links auf das Ziel und wählen Sie Erwachsene, Kind, Fahrrad oder Tageskarte.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[240px] overflow-y-auto">
                {cart.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {item.productName}
                        {item.isReturnTrip ? ' (Hin/Rück)' : ''}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.originStop} → {item.destinationStop} · {item.tariffLabel}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1.5">
                        <button
                          onClick={() => updateCartItemQty(item.id, -1)}
                          className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          aria-label="Anzahl verringern"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center font-mono text-xs font-bold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateCartItemQty(item.id, 1)}
                          className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          aria-label="Anzahl erhöhen"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-sm font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                        {formatEuro(item.unitPrice * item.quantity)}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        je {formatEuro(item.unitPrice)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Total Display */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-baseline justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Gesamtbetrag
              </span>
              <span className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                {formatEuro(cartTotal)}
              </span>
            </div>

            {/* Payment Method */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Zahlungsart
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'bar', label: 'Bar', icon: Wallet },
                    { id: 'ec', label: 'EC / Karte', icon: CreditCard },
                    { id: 'gutschein', label: 'Abo / Frei', icon: Check },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  const active = paymentMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => setPaymentMethod(m.id)}
                      className={`min-h-[44px] px-2 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-900 dark:bg-sky-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Cash Change Calculator */}
            {paymentMethod === 'bar' && cartTotal > 0 && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    Gegeben (Rückgeldrechner)
                  </span>
                  {cashGivenInput && (
                    <button
                      onClick={() => setCashGivenInput('')}
                      className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-5 gap-1">
                  {[
                    { label: 'Passend', val: cartTotal },
                    { label: '5 €', val: 5 },
                    { label: '10 €', val: 10 },
                    { label: '20 €', val: 20 },
                    { label: '50 €', val: 50 },
                  ].map((btn) => (
                    <button
                      key={btn.label}
                      onClick={() => setCashGivenInput(btn.val.toFixed(2).replace('.', ','))}
                      className="min-h-[38px] px-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-bold font-mono tabular-nums text-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={cashGivenInput}
                    onChange={(e) => setCashGivenInput(e.target.value)}
                    placeholder="Betrag in €"
                    className="w-28 h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-sm font-bold text-slate-900 dark:text-white"
                  />
                  <div className="text-right">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Rückgeld</div>
                    <div
                      className={`text-base font-extrabold font-mono tabular-nums ${
                        cashChange !== null && cashChange < 0
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {cashChange !== null ? formatEuro(cashChange) : '0,00 €'}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Primary Print Action Buttons */}
            <div className="space-y-2 pt-1">
              <button
                onClick={() => handleIssueAndPrint(printerStatus.mode === 'disconnected')}
                disabled={cart.length === 0 || printerStatus.isPrinting}
                className="w-full min-h-[56px] px-4 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2.5 shadow-sm transition-colors cursor-pointer"
              >
                <Printer className="w-5 h-5 shrink-0" />
                <span>
                  {printerStatus.isPrinting
                    ? 'Druckt auf Bondrucker...'
                    : printerStatus.mode === 'bluetooth'
                    ? 'Fahrschein drucken (Bluetooth)'
                    : printerStatus.mode === 'passprnt'
                    ? 'Fahrschein drucken (PassPRNT)'
                    : printerStatus.mode === 'airprint'
                    ? 'Fahrschein drucken (AirPrint)'
                    : printerStatus.mode === 'bridge'
                    ? 'Fahrschein drucken (Bridge)'
                    : printerStatus.mode === 'serial'
                    ? 'Fahrschein drucken (USB)'
                    : 'Fahrschein ausstellen & drucken'}
                </span>
              </button>

              <button
                onClick={() => setIsReceiptModalOpen(true)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                <span>Thermobon-Vorschau ({printerStatus.paperWidth} mm)</span>
              </button>
            </div>
          </div>

          {/* Embedded Mini Thermal Receipt Preview on Desktop */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 hidden lg:block">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {cart.length > 0
                  ? 'Live-Vorschau (Aktueller Warenkorb)'
                  : previewTicket
                  ? `Letzter Bon (#${previewTicket.ticketNumber})`
                  : 'Muster-Thermobon'}
              </span>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {printerStatus.paperWidth} mm
              </span>
            </div>
            <div className="overflow-x-auto pb-1">
              <ThermalReceiptPreview
                ticket={activeReceiptToDisplay}
                driver={driver}
                paperWidth={printerStatus.paperWidth}
                showQrCode={printerStatus.printQrCode}
                isPrintTarget={false}
              />
            </div>
          </div>
        </section>
      </main>

      {/* Mobile / Portrait Tablet Sticky Checkout Bar (<= 12% viewport height) */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {totalItemsCount} Ticket{totalItemsCount === 1 ? '' : 's'} · {activeTariffInfo.shortLabel}
          </div>
          <div className="text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatEuro(cartTotal)}
          </div>
        </div>
        <button
          onClick={() => {
            if (cart.length === 0) {
              setMobileSection('tickets');
            } else {
              handleIssueAndPrint(printerStatus.mode === 'disconnected');
            }
          }}
          disabled={printerStatus.isPrinting}
          className="min-h-[48px] px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs sm:text-sm flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>{cart.length === 0 ? 'Ticket wählen' : 'Drucken'}</span>
        </button>
      </div>

      {/* Thermal Receipt Full Preview Modal */}
      {isReceiptModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Thermobon-Vorschau ({printerStatus.paperWidth} mm)
              </h3>
              <button
                onClick={() => setIsReceiptModalOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-5 overflow-y-auto bg-slate-100 dark:bg-slate-950/60">
              <ThermalReceiptPreview
                ticket={activeReceiptToDisplay}
                driver={driver}
                paperWidth={printerStatus.paperWidth}
                showQrCode={printerStatus.printQrCode}
              />
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0057A3] hover:bg-[#004685] text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>AirPrint / PDF</span>
                </button>
                <button
                  onClick={() => {
                    const bytes = buildTicketEscPos(activeReceiptToDisplay, driver, {
                      paperWidth: printerStatus.paperWidth,
                      autoCut: printerStatus.autoCut,
                      printQrCode: printerStatus.printQrCode,
                      useAsciiFallback: printerStatus.useAsciiFallback,
                    });
                    downloadEscPosFile(
                      bytes,
                      `fahrschein-${activeReceiptToDisplay.ticketNumber}.bin`
                    );
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  ESC/POS (.bin)
                </button>
              </div>
              <button
                onClick={() => setIsReceiptModalOpen(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-bold cursor-pointer"
              >
                Schließen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printer Modal */}
      <PrinterModal
        isOpen={isPrinterModalOpen}
        onClose={() => setIsPrinterModalOpen(false)}
        status={printerStatus}
        onConnectBluetooth={handleConnectBluetooth}
        onConnectSerial={handleConnectSerial}
        onSelectMode={handleSelectIPadMode}
        onDisconnect={handleDisconnectPrinter}
        onTestPrint={handleTestPrint}
        onUpdateSettings={updatePrinterSettings}
      />

      {/* Shift Journal Modal */}
      <ShiftJournalModal
        isOpen={isJournalModalOpen}
        onClose={() => setIsJournalModalOpen(false)}
        tickets={issuedTickets}
        driver={driver}
        onUpdateDriver={(patch) => setDriver((prev) => ({ ...prev, ...patch }))}
        onReprintTicket={handleReprintTicket}
        onVoidTicket={handleVoidTicket}
        onPrintShiftReport={handlePrintShiftReport}
        onResetShift={handleResetShift}
      />
    </div>

    {/* Dedicated Print-Only Sheet (Safari/iPadOS AirPrint compatible) */}
    <div className="print-only-sheet">
      <ThermalReceiptPreview
        ticket={activeReceiptToDisplay}
        driver={driver}
        paperWidth={printerStatus.paperWidth}
        showQrCode={printerStatus.printQrCode}
        isPrintTarget={true}
      />
    </div>
    </>
  );
}
