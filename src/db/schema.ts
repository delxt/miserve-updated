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
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("ticket_events_ticket_idx").on(t.ticketId)],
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

export type User = typeof users.$inferSelect;
export type Ticket = typeof tickets.$inferSelect;
export type TicketStatus = (typeof ticketStatus.enumValues)[number];
export type TicketPriority = (typeof ticketPriority.enumValues)[number];
export type UserRole = (typeof userRole.enumValues)[number];
