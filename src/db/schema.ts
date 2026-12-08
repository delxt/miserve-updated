import {
  pgTable,
  pgEnum,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  uuid,
  index,
  date,
  numeric,
  primaryKey,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const userRole = pgEnum("user_role", ["requester", "technician", "admin"]);
export const requesterType = pgEnum("requester_type", ["student", "faculty", "staff"]);
export const ticketStatus = pgEnum("ticket_status", [
  "pending",
  "assigned",
  "in_progress",
  "on_hold",
  "resolved",
  "closed",
  "cancelled",
]);
export const ticketPriority = pgEnum("ticket_priority", ["low", "normal", "high", "urgent"]);
export const eventType = pgEnum("event_type", [
  "created",
  "comment",
  "status_change",
  "assignment",
  "rating",
  // MIS office updated the action taken / further actions / remarks (paper form fields).
  "action",
]);

export const departments = pgTable("departments", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  code: text("code"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  description: text("description"),
  // Request types are two levels in the original MIServe (e.g. Network › Setup).
  parentId: integer("parent_id"),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
  // How urgent a request of this type is, and its Citizen's Charter class
  // (simple | complex | highly_technical). See src/lib/urgency.ts.
  priority: ticketPriority("priority").notNull().default("normal"),
  charterClass: text("charter_class").notNull().default("simple"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  fullName: text("full_name").notNull(),
  role: userRole("role").notNull().default("requester"),
  requesterType: requesterType("requester_type"),
  idNumber: text("id_number"),
  phone: text("phone"),
  // Job title printed under the signature on the request form (MIS Technician, OJT, …).
  position: text("position"),
  googleId: text("google_id"),
  // Set when an admin issues a temporary password; the user must pick a new one.
  mustChangePassword: boolean("must_change_password").notNull().default(false),
  // Sidebar color the user picked (#rrggbb); null = the default white sidebar.
  sidebarColor: text("sidebar_color"),
  departmentId: integer("department_id").references(() => departments.id),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    // sha256 of the cookie token; the raw token is never stored
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const tickets = pgTable(
  "tickets",
  {
    id: serial("id").primaryKey(),
    // Ticket number shown to people, e.g. 03032026-7755 (MMDDYYYY-####)
    code: text("code").unique(),
    // Set for requests filed by a signed-in account; null for public (no-account) requests.
    requesterId: uuid("requester_id").references(() => users.id),
    // Requester details typed into the public form (also copied for account requests).
    requesterName: text("requester_name"),
    requesterEmail: text("requester_email"),
    requesterPhone: text("requester_phone"),
    requesterType: requesterType("requester_type"),
    requesterIdNumber: text("requester_id_number"),
    // when the requester agreed to the data privacy notice (RA 10173)
    consentAt: timestamp("consent_at", { withTimezone: true }),
    departmentId: integer("department_id").references(() => departments.id),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id),
    subject: text("subject").notNull(),
    description: text("description").notNull(),
    location: text("location"),
    contactNumber: text("contact_number"),
    priority: ticketPriority("priority").notNull().default("normal"),
    status: ticketStatus("status").notNull().default("pending"),
    assignedToId: uuid("assigned_to_id").references(() => users.id),
    rating: integer("rating"),
    feedback: text("feedback"),
    // From the original MIServe: every request type picked (JSON array of names),
    // the "Others" text, and the MIS office's action taken / further actions / remarks.
    requestTypes: text("request_types"),
    requestTypeSpecify: text("request_type_specify"),
    actionTaken: text("action_taken"),
    furtherActions: text("further_actions"),
    remarks: text("remarks"),
    // Last "still waiting to be taken" reminder sent to MIS staff.
    lastRemindedAt: timestamp("last_reminded_at", { withTimezone: true }),
    // The day the requester needs it (read from what they wrote, staff can correct it),
    // and the last day MIS staff were reminded about it.
    neededOn: date("needed_on"),
    neededRemindedOn: date("needed_reminded_on"),
    // Since when a requester message has waited for an MIS reply, and when MIS staff were
    // last emailed about it (cleared when staff reply).
    messageWaitingSince: timestamp("message_waiting_since", { withTimezone: true }),
    messageRemindedAt: timestamp("message_reminded_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
  },
  (t) => [
    index("tickets_requester_idx").on(t.requesterId),
    index("tickets_assigned_idx").on(t.assignedToId),
    index("tickets_status_idx").on(t.status),
  ],
);

export const ticketEvents = pgTable(
  "ticket_events",
  {
    id: serial("id").primaryKey(),
    ticketId: integer("ticket_id")
      .notNull()
      .references(() => tickets.id, { onDelete: "cascade" }),
    // null when the public requester acted through their tracking link
    actorId: uuid("actor_id").references(() => users.id),
    actorName: text("actor_name"),
    type: eventType("type").notNull(),
    body: text("body"),
    fromStatus: ticketStatus("from_status"),
    toStatus: ticketStatus("to_status"),
    // internal notes are visible to MIS staff only
    internal: boolean("internal").notNull().default(false),
    // Imported from the old system ("created", "h:<history id>", "m:<message id>"), so a
    // newer dump only adds what is missing.
    legacyRef: text("legacy_ref"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("ticket_events_ticket_idx").on(t.ticketId),
    uniqueIndex("ticket_events_legacy_idx").on(t.ticketId, t.legacyRef),
  ],
);

export const attachments = pgTable(
  "attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ticketId: integer("ticket_id")
      .notNull()
      .references(() => tickets.id, { onDelete: "cascade" }),
    uploaderId: uuid("uploader_id").references(() => users.id),
    uploaderName: text("uploader_name"),
    // The message the file was sent with (null = sent with the request itself).
    eventId: integer("event_id").references(() => ticketEvents.id, { onDelete: "set null" }),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    size: integer("size").notNull(),
    storagePath: text("storage_path").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("attachments_ticket_idx").on(t.ticketId)],
);

// ---- Landing page content (managed by admins) ----

export const teamMembers = pgTable("team_members", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  position: text("position").notNull(),
  photoPath: text("photo_path"),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
});

export const faqs = pgTable("faqs", {
  id: serial("id").primaryKey(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
});

export const galleryAlbums = pgTable("gallery_albums", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  heldOn: text("held_on"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const galleryPhotos = pgTable(
  "gallery_photos",
  {
    id: serial("id").primaryKey(),
    albumId: integer("album_id")
      .notNull()
      .references(() => galleryAlbums.id, { onDelete: "cascade" }),
    path: text("path").notNull(),
    caption: text("caption"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("gallery_photos_album_idx").on(t.albumId)],
);

export const siteSettings = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// ---- MIS office tools (from the original MIServe admin) ----

const money = (name: string) => numeric(name, { precision: 12, scale: 2 });
const ts = (name: string) => timestamp(name, { withTimezone: true });

export const equipmentStatus = pgEnum("equipment_status", ["active", "inactive", "in_repair", "retired"]);

export const equipment = pgTable(
  "equipment",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    type: text("type").notNull(),
    serialNo: text("serial_no"),
    model: text("model"),
    // Property number / asset tag printed on the inventory sticker.
    propertyNo: text("property_no"),
    // Office that owns the item.
    departmentId: integer("department_id").references(() => departments.id),
    // Who holds it now (M.R. to), and since when.
    holderName: text("holder_name"),
    holderId: uuid("holder_id").references(() => users.id),
    releasedAt: ts("released_at"),
    expectedReturnAt: ts("expected_return_at"),
    status: equipmentStatus("status").notNull().default("active"),
    location: text("location"),
    description: text("description"),
    notes: text("notes"),
    fundCluster: text("fund_cluster"),
    purchaseDate: date("purchase_date"),
    purchaseCost: money("purchase_cost"),
    currentValue: money("current_value"),
    photoPath: text("photo_path"),
    legacyId: integer("legacy_id").unique(),
    createdById: uuid("created_by_id").references(() => users.id),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("equipment_department_idx").on(t.departmentId)],
);

export const repairType = pgEnum("repair_type", ["repair", "maintenance", "replacement", "inspection"]);
export const repairStatus = pgEnum("repair_status", ["pending", "in_progress", "completed", "on_hold"]);

/** Repair / maintenance history of equipment (the old "equipment audit trail"). */
export const equipmentRepairs = pgTable(
  "equipment_repairs",
  {
    id: serial("id").primaryKey(),
    equipmentId: integer("equipment_id").references(() => equipment.id, { onDelete: "set null" }),
    equipmentName: text("equipment_name").notNull(),
    equipmentSerial: text("equipment_serial"),
    equipmentType: text("equipment_type"),
    ticketId: integer("ticket_id").references(() => tickets.id, { onDelete: "set null" }),
    issue: text("issue"),
    type: repairType("type").notNull().default("repair"),
    technicianName: text("technician_name").notNull(),
    technicianId: uuid("technician_id").references(() => users.id),
    status: repairStatus("status").notNull().default("pending"),
    costEstimate: money("cost_estimate"),
    actualCost: money("actual_cost"),
    partsReplaced: text("parts_replaced"),
    notes: text("notes"),
    location: text("location"),
    startedAt: ts("started_at"),
    completedAt: ts("completed_at"),
    legacyId: integer("legacy_id").unique(),
    createdById: uuid("created_by_id").references(() => users.id),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("equipment_repairs_equipment_idx").on(t.equipmentId)],
);

export const gridStatus = pgEnum("maintenance_grid_status", ["planned", "done"]);

/** Offices that appear on the yearly maintenance schedule (paper form F-ADF-MIS-005). */
export const maintenanceOffices = pgTable("maintenance_offices", {
  departmentId: integer("department_id")
    .primaryKey()
    .references(() => departments.id, { onDelete: "cascade" }),
  sortOrder: integer("sort_order").notNull().default(0),
});

/** One cell of the yearly schedule: an office's visit in a month, planned or done. */
export const maintenanceGrid = pgTable(
  "maintenance_grid",
  {
    id: serial("id").primaryKey(),
    departmentId: integer("department_id")
      .notNull()
      .references(() => departments.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    month: integer("month").notNull(),
    status: gridStatus("status").notNull().default("planned"),
    createdById: uuid("created_by_id").references(() => users.id),
    // Visit results: ICT units in the office and how many were maintained on this visit.
    totalUnits: integer("total_units"),
    maintainedUnits: integer("maintained_units"),
    visitedOn: date("visited_on"),
    notes: text("notes"),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("maintenance_grid_cell_idx").on(t.departmentId, t.year, t.month)],
);

/** "Prepared by" block printed on each year's schedule. */
export const maintenancePrepared = pgTable("maintenance_prepared", {
  year: integer("year").primaryKey(),
  preparedBy: text("prepared_by"),
  position: text("position"),
  preparedDate: date("prepared_date"),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const checklistStatus = pgEnum("checklist_status", ["draft", "completed", "reviewed"]);

/** ICT Maintenance Checklist (paper form F-ADF-MIS-004), one per office visit. */
export const ictChecklists = pgTable("ict_checklists", {
  id: serial("id").primaryKey(),
  department: text("department").notNull(),
  departmentId: integer("department_id").references(() => departments.id),
  propertyNo: text("property_no"),
  fundCluster: text("fund_cluster"),
  checkedById: uuid("checked_by_id").references(() => users.id),
  checkedByName: text("checked_by_name").notNull(),
  checkDate: date("check_date").notNull(),
  status: checklistStatus("status").notNull().default("draft"),
  notes: text("notes"),
  legacyId: integer("legacy_id").unique(),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const ictChecklistItems = pgTable(
  "ict_checklist_items",
  {
    id: serial("id").primaryKey(),
    checklistId: integer("checklist_id")
      .notNull()
      .references(() => ictChecklists.id, { onDelete: "cascade" }),
    section: text("section").notNull(),
    text: text("text").notNull(),
    checked: boolean("checked").notNull().default(false),
    remarks: text("remarks"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("ict_checklist_items_checklist_idx").on(t.checklistId)],
);

export const resetStatus = pgEnum("reset_status", ["pending", "approved", "rejected"]);

/** "Forgot password" requests that an admin approves (no email needed). */
export const passwordResetRequests = pgTable("password_reset_requests", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  reason: text("reason"),
  status: resetStatus("status").notNull().default("pending"),
  adminNotes: text("admin_notes"),
  handledById: uuid("handled_by_id").references(() => users.id),
  createdAt: ts("created_at").notNull().defaultNow(),
  handledAt: ts("handled_at"),
});

/** When each staff member last opened a request — drives the unread message marks. */
export const ticketReads = pgTable(
  "ticket_reads",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    ticketId: integer("ticket_id")
      .notNull()
      .references(() => tickets.id, { onDelete: "cascade" }),
    readAt: ts("read_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.ticketId] })],
);

export const notificationType = pgEnum("notification_type", ["new_request", "assigned", "reminder", "scheduled", "update"]);

/** In-app notices for MIS staff (new requests, requests assigned to them). */
export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    ticketId: integer("ticket_id")
      .notNull()
      .references(() => tickets.id, { onDelete: "cascade" }),
    type: notificationType("type").notNull(),
    // Who caused it (the requester's name, or the admin who assigned it).
    actorName: text("actor_name"),
    // For requester notices ("update"): what happened, in one sentence.
    body: text("body"),
    readAt: ts("read_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)],
);

// ---- Inventory forms: offices list the ICT items they hold (public link) ----

/** One inventory round (e.g. "Inventory 2026"), sent to every office as a public link. */
export const inventoryForms = pgTable("inventory_forms", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  instructions: text("instructions"),
  // Secret part of the public link; switching the form off closes it.
  token: text("token").notNull().unique(),
  active: boolean("active").notNull().default(true),
  createdById: uuid("created_by_id").references(() => users.id),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const inventorySubmissions = pgTable(
  "inventory_submissions",
  {
    id: serial("id").primaryKey(),
    formId: integer("form_id")
      .notNull()
      .references(() => inventoryForms.id, { onDelete: "cascade" }),
    departmentId: integer("department_id").references(() => departments.id, { onDelete: "set null" }),
    submitterName: text("submitter_name").notNull(),
    submitterEmail: text("submitter_email"),
    // Secret for the sender's status page (waiting / approved / not approved).
    accessKey: text("access_key"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("inventory_submissions_form_idx").on(t.formId)],
);

export const submissionItemStatus = pgEnum("submission_item_status", ["pending", "added", "updated", "rejected"]);

export const inventorySubmissionItems = pgTable(
  "inventory_submission_items",
  {
    id: serial("id").primaryKey(),
    submissionId: integer("submission_id")
      .notNull()
      .references(() => inventorySubmissions.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    type: text("type").notNull(),
    serialNo: text("serial_no"),
    propertyNo: text("property_no"),
    holderName: text("holder_name"),
    location: text("location"),
    // serviceable | needs_repair | unserviceable
    condition: text("condition").notNull().default("serviceable"),
    notes: text("notes"),
    photoPath: text("photo_path"),
    status: submissionItemStatus("status").notNull().default("pending"),
    equipmentId: integer("equipment_id").references(() => equipment.id, { onDelete: "set null" }),
    reviewedById: uuid("reviewed_by_id").references(() => users.id),
    reviewedAt: ts("reviewed_at"),
  },
  (t) => [index("inventory_submission_items_sub_idx").on(t.submissionId)],
);

// Campus network outages, logged by MIS staff, for the network-availability target.
export const networkOutages = pgTable(
  "network_outages",
  {
    id: serial("id").primaryKey(),
    startedAt: ts("started_at").notNull(),
    // null while the outage is still going on
    endedAt: ts("ended_at"),
    // what was down / why, e.g. "ISP fiber cut — whole campus"
    cause: text("cause").notNull(),
    createdById: uuid("created_by_id").references(() => users.id),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("network_outages_started_idx").on(t.startedAt)],
);

export type User = typeof users.$inferSelect;
export type Ticket = typeof tickets.$inferSelect;
export type TicketStatus = (typeof ticketStatus.enumValues)[number];
export type TicketPriority = (typeof ticketPriority.enumValues)[number];
export type UserRole = (typeof userRole.enumValues)[number];

/**
 * Recurring MIS-generated institutional reports identified for automation (OPCR target:
 * automate at least 60%). A report counts as automated from `automatedOn`.
 */
export const recurringReports = pgTable("recurring_reports", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  // when it became automated; null = not automated yet
  automatedOn: date("automated_on"),
  // the system that produces it now, e.g. "BISUOne"
  system: text("system"),
  // what was done / how it helps (printed in the report)
  notes: text("notes"),
  createdById: uuid("created_by_id").references(() => users.id),
  createdAt: ts("created_at").notNull().defaultNow(),
});
