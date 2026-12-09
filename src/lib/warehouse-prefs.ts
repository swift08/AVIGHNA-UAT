export type WarehouseFontSize = "normal" | "large" | "xlarge";
export type WarehouseLang = "en" | "kn";

export type WarehousePrefs = {
  fontSize: WarehouseFontSize;
  lang: WarehouseLang;
};

const STORAGE_KEY = "avighna.warehouse.prefs.v1";
const CHANGE_EVENT = "avighna-warehouse-prefs";

const DEFAULTS: WarehousePrefs = {
  fontSize: "large",
  lang: "en",
};

export const WAREHOUSE_FONT_SCALE: Record<WarehouseFontSize, number> = {
  normal: 1,
  large: 1.18,
  xlarge: 1.36,
};

type UiKey =
  | "navWarehouse"
  | "navSettings"
  | "heading"
  | "help"
  | "customer"
  | "supplier"
  | "takePhoto"
  | "openingCamera"
  | "emptyTitle"
  | "emptyCustomer"
  | "emptySupplier"
  | "photoSaved"
  | "settingsTitle"
  | "settingsHelp"
  | "fontSize"
  | "fontNormal"
  | "fontLarge"
  | "fontXlarge"
  | "language"
  | "langEnglish"
  | "langKannada"
  | "backToList";

const EN: Record<UiKey, string> = {
  navWarehouse: "Warehouse",
  navSettings: "Settings",
  heading: "Warehouse",
  help: "Tap the big green button to take a photo.",
  customer: "Customer",
  supplier: "Supplier",
  takePhoto: "Take photo",
  openingCamera: "Opening camera…",
  emptyTitle: "Nothing to photo",
  emptyCustomer: "Customer deliveries will show up here.",
  emptySupplier: "Supplier goods will show up here.",
  photoSaved: "Photo saved",
  settingsTitle: "Settings",
  settingsHelp: "Make text bigger or switch language. Names stay in English.",
  fontSize: "Text size",
  fontNormal: "Normal",
  fontLarge: "Large",
  fontXlarge: "Extra large",
  language: "Language",
  langEnglish: "English",
  langKannada: "ಕನ್ನಡ",
  backToList: "Back to list",
};

/** UI chrome only — never used for customer / supplier / product names. */
const KN: Record<UiKey, string> = {
  navWarehouse: "ಗೋದಾಮು",
  navSettings: "ಸೆಟ್ಟಿಂಗ್",
  heading: "ಗೋದಾಮು",
  help: "ಫೋಟೋ ತೆಗೆಯಲು ದೊಡ್ಡ ಹಸಿರು ಬಟನ್ ಒತ್ತಿ.",
  customer: "ಗ್ರಾಹಕ",
  supplier: "ಪೂರೈಕೆದಾರ",
  takePhoto: "ಫೋಟೋ ತೆಗೆಯಿರಿ",
  openingCamera: "ಕ್ಯಾಮೆರಾ ತೆರೆಯುತ್ತಿದೆ…",
  emptyTitle: "ಫೋಟೋಗೆ ಏನೂ ಇಲ್ಲ",
  emptyCustomer: "ಗ್ರಾಹಕ ವಿತರಣೆಗಳು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.",
  emptySupplier: "ಪೂರೈಕೆದಾರ ಸರಕುಗಳು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.",
  photoSaved: "ಫೋಟೋ ಉಳಿಸಲಾಗಿದೆ",
  settingsTitle: "ಸೆಟ್ಟಿಂಗ್‌ಗಳು",
  settingsHelp: "ಅಕ್ಷರ ದೊಡ್ಡದಾಗಿಸಿ ಅಥವಾ ಭಾಷೆ ಬದಲಾಯಿಸಿ. ಹೆಸರುಗಳು ಇಂಗ್ಲಿಷ್‌ನಲ್ಲೇ ಇರುತ್ತವೆ.",
  fontSize: "ಅಕ್ಷರದ ಗಾತ್ರ",
  fontNormal: "ಸಾಮಾನ್ಯ",
  fontLarge: "ದೊಡ್ಡದು",
  fontXlarge: "ತುಂಬಾ ದೊಡ್ಡದು",
  language: "ಭಾಷೆ",
  langEnglish: "English",
  langKannada: "ಕನ್ನಡ",
  backToList: "ಪಟ್ಟಿಗೆ ಹಿಂದಿರುಗಿ",
};

function readStored(): WarehousePrefs {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<WarehousePrefs>;
    const fontSize =
      parsed.fontSize === "normal" ||
      parsed.fontSize === "large" ||
      parsed.fontSize === "xlarge"
        ? parsed.fontSize
        : DEFAULTS.fontSize;
    const lang = parsed.lang === "kn" || parsed.lang === "en" ? parsed.lang : DEFAULTS.lang;
    return { fontSize, lang };
  } catch {
    return DEFAULTS;
  }
}

export function getWarehousePrefs(): WarehousePrefs {
  return readStored();
}

export function setWarehousePrefs(next: Partial<WarehousePrefs>): WarehousePrefs {
  const merged: WarehousePrefs = { ...readStored(), ...next };
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: merged }));
  }
  return merged;
}

export function subscribeWarehousePrefs(listener: (prefs: WarehousePrefs) => void) {
  if (typeof window === "undefined") return () => {};
  const handler = () => listener(readStored());
  window.addEventListener(CHANGE_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(CHANGE_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

export function warehouseUi(lang: WarehouseLang, key: UiKey): string {
  return (lang === "kn" ? KN : EN)[key];
}
