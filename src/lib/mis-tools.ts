/** Shared lists and helpers for the MIS office tools (equipment, maintenance, checklists). */

export const EQUIPMENT_TYPES = ["Laptop", "Desktop", "Printer", "Server", "Network Device", "Peripheral", "Other"];

export const FUND_CLUSTERS = [
  "General Fund (GF)",
  "Special Trust Fund (STF)",
  "Internally Generated Fund (IGF)",
  "Trust Fund",
];

export const EQUIPMENT_STATUS = ["active", "inactive", "in_repair", "retired"] as const;
export type EquipmentStatus = (typeof EQUIPMENT_STATUS)[number];
export const EQUIPMENT_STATUS_LABELS: Record<EquipmentStatus, string> = {
  active: "Active",
  inactive: "Inactive",
  in_repair: "In repair",
  retired: "Retired",
};
/** Wording on the inventory sticker ("Condition"). */
export const EQUIPMENT_CONDITION: Record<EquipmentStatus, string> = {
  active: "Serviceable",
  inactive: "Unserviceable",
  in_repair: "Under Repair",
  retired: "Retired",
};

export const REPAIR_TYPES = ["repair", "maintenance", "replacement", "inspection"] as const;
export const REPAIR_STATUS = ["pending", "in_progress", "completed", "on_hold"] as const;
export type RepairStatus = (typeof REPAIR_STATUS)[number];
export const REPAIR_STATUS_LABELS: Record<RepairStatus, string> = {
  pending: "Pending",
  in_progress: "In progress",
  completed: "Completed",
  on_hold: "On hold",
};

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");

const peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
export function fmtPeso(v: string | number | null | undefined) {
  if (v === null || v === undefined || v === "") return "—";
  const n = Number(v);
  return Number.isFinite(n) ? peso.format(n) : "—";
}

/** Today's date in Manila as YYYY-MM-DD. */
export function manilaToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(now);
}

/** "YYYY-MM-DDTHH:mm" from a datetime-local input, read as Manila time. */
export function fromManilaInput(v: string | null | undefined): Date | null {
  if (!v) return null;
  const d = new Date(`${v.length === 10 ? `${v}T00:00` : v}:00+08:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** A Date as the value of a datetime-local input, in Manila time. */
export function toManilaInput(d: Date | string | null | undefined) {
  if (!d) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(d));
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${g("year")}-${g("month")}-${g("day")}T${g("hour")}:${g("minute")}`;
}

/** Money input: blank → null, otherwise a 2-decimal string. */
export function moneyOrNull(v: FormDataEntryValue | null): string | null | "invalid" {
  const s = String(v ?? "").replace(/[,₱\s]/g, "");
  if (!s) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0 || n > 9_999_999_999) return "invalid";
  return n.toFixed(2);
}

export const str = (v: FormDataEntryValue | null, max = 500) => {
  const s = String(v ?? "").trim().slice(0, max);
  return s || null;
};

/** ICT Maintenance Checklist items (paper form F-ADF-MIS-004). */
export const CHECKLIST_SECTIONS: { key: string; title: string; items: string[] }[] = [
  {
    key: "servers_workstations",
    title: "On Servers & Workstations",
    items: [
      "Check for and install Windows updates.",
      "Check for and install Office updates.",
      "Check Windows event logs, and correct ALL errors and potential issues identified there.",
      "Monitor and maintain virus protection.",
      "Check for games, memory-intensive screen savers, and other programs that shouldn't be installed. It's especially important that no one install/play games or run other programs directly from the Chronicle server; this can seriously affect performance. If any inappropriate programs are found, uninstall them and notify management as necessary.",
      "Check with users to see if they are experiencing any computer or software problems.",
      "Periodically clean machines internally.",
    ],
  },
  {
    key: "workstations_only",
    title: "On Workstations Only",
    items: [
      "Periodically defragment the hard drive.",
      "Regularly run anti-virus and Ad-aware to scan for and remove ad and spyware. (This should be unnecessary on servers since users should never browse the internet directly from a server)",
    ],
  },
  {
    key: "servers_only",
    title: "On the Servers Only",
    items: [
      "Monitor drive space on the Chronicle server and on the file server.",
      "Maintain regular, rotating network backups that include Chronicle's backup folder, QuickBooks data file(s), and any other key data. (However, do NOT directly back up on the Chronicle server; only back up from the backup folder Chronicle writes to your network)",
      "Regularly run anti-virus and Ad-aware to scan for and remove ad and spyware. (This should be unnecessary on servers since users should never browse the internet directly from a server)",
    ],
  },
  {
    key: "general",
    title: "General",
    items: [
      "Check the firewall, making sure ports are closed except as needed for Chronicle and our other applications.",
      "Setup and maintain spam filtering.",
      "Make sure each computer has adequate memory, processor, hard drive space, etc., and suggest an upgrade plan to periodically replace obsolete machines.",
      "Make sure cables and switches are up to date and sufficient.",
      "Organize all software by computer/user so you know what you have and so you can quickly find it if you need to reinstall any software.",
      "Arrange for someone to cover for you in case a network problem occurs when you are unavailable or away.",
    ],
  },
];
