import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

// Datenmodell nach Plan 01 und ADR 0003. Inhalte von Quiz und Version sind JSON-Dokumente (Zod-Schema folgt in
// T-04). Durchgänge enthalten keine Daten, die Personen erkennbar machen (AK-6).
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

export const quizzes = pgTable('quizzes', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  draft: jsonb('draft').notNull().default({}),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const quizVersions = pgTable(
  'quiz_versions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    quizId: uuid('quiz_id')
      .notNull()
      .references(() => quizzes.id, { onDelete: 'cascade' }),
    number: integer('number').notNull(),
    content: jsonb('content').notNull(),
    publishedAt: timestamp('published_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique('quiz_versions_quiz_number').on(table.quizId, table.number)],
);

export const groups = pgTable('groups', {
  id: uuid('id').primaryKey().defaultRandom(),
  quizId: uuid('quiz_id')
    .notNull()
    .references(() => quizzes.id, { onDelete: 'cascade' }),
  label: text('label').notNull(),
  playCode: text('play_code').notNull().unique(),
  reportTokenHash: text('report_token_hash').notNull().unique(),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  createdAt: createdAt(),
});

export const runs = pgTable(
  'runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    quizVersionId: uuid('quiz_version_id')
      .notNull()
      .references(() => quizVersions.id, { onDelete: 'cascade' }),
    groupId: uuid('group_id').references(() => groups.id, { onDelete: 'cascade' }),
    answers: jsonb('answers').notNull(),
    result: jsonb('result').notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    index('runs_version_group').on(table.quizVersionId, table.groupId),
    index('runs_created_at').on(table.createdAt),
  ],
);

// Tabellen von Better Auth für den Admin-Login (ADR 0002). Sie enthalten nur das Admin-Konto; IP-Adressen werden
// nicht gespeichert (advanced.ipAddress.disableIpTracking in src/server/auth.ts).
const authTimestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
};

export const authUser = pgTable('auth_user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  ...authTimestamps,
});

export const authSession = pgTable('auth_session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  token: text('token').notNull().unique(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id')
    .notNull()
    .references(() => authUser.id, { onDelete: 'cascade' }),
  ...authTimestamps,
});

export const authAccount = pgTable('auth_account', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id')
    .notNull()
    .references(() => authUser.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
  scope: text('scope'),
  password: text('password'),
  ...authTimestamps,
});

export const authVerification = pgTable('auth_verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  ...authTimestamps,
});

// AI Heroes (Spec 02, Plan „Tabellen“, ADR 0007 und 0008). Gespeichert werden nur Kunden, Inhaltsstände, Gruppen,
// Zähler und Berichte, getrennt davon Kontaktanfragen. Keine dauerhaften Einzelspiele oder Hero Cards (AK-33).
// Gelöscht wird über die Gruppe per Kaskade (Zähler, Gesamtzahl, Bericht; AK-31) und über den Kontakt (Weitergaben).
// Kunden und Inhaltsstände löschen nichts mit: Was beim Kunden mitgeht, entscheidet der Löschlauf (AK-34).
export const heroCustomers = pgTable('hero_customers', {
  id: uuid('id').primaryKey().defaultRandom(),
  label: text('label').notNull(),
  engagementEndsOn: date('engagement_ends_on').notNull(),
  draft: jsonb('draft').notNull().default({}),
  createdAt: createdAt(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const heroContentVersions = pgTable(
  'hero_content_versions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => heroCustomers.id),
    number: integer('number').notNull(),
    content: jsonb('content').notNull(),
    publishedAt: timestamp('published_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique('hero_content_versions_customer_number').on(table.customerId, table.number)],
);

// Einzige Ausnahme für Einzelantworten: freiwillig und befristet, ohne Gruppenbezug (ADR 0010).
export const heroSavedGames = pgTable(
  'hero_saved_games',
  {
    codeHash: text('code_hash').primaryKey(),
    rotation: integer('rotation').notNull(),
    answers: jsonb('answers').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => [check('hero_saved_games_rotation', sql`${table.rotation} between 0 and 7`)],
);

export const heroGroups = pgTable('hero_groups', {
  id: uuid('id').primaryKey().defaultRandom(),
  customerId: uuid('customer_id')
    .notNull()
    .references(() => heroCustomers.id),
  contentVersionId: uuid('content_version_id')
    .notNull()
    .references(() => heroContentVersions.id),
  label: text('label').notNull(),
  playCode: text('play_code').notNull().unique(),
  closedAt: timestamp('closed_at', { withTimezone: true }),
  releaseBlocked: boolean('release_blocked').notNull().default(false),
  createdAt: createdAt(),
});

const heroGroupId = () =>
  uuid('group_id')
    .notNull()
    .references(() => heroGroups.id, { onDelete: 'cascade' });

// Zähler ohne Zeitstempel (ADR 0007): je Gruppe, Rolle, Discovery-Dimension und Stufe nur eine Anzahl.
export const heroTallies = pgTable(
  'hero_tallies',
  {
    groupId: heroGroupId(),
    role: text('role').notNull(),
    dimension: text('dimension').notNull(),
    level: integer('level').notNull(),
    count: integer('count').notNull().default(0),
  },
  (table) => [
    primaryKey({ columns: [table.groupId, table.role, table.dimension, table.level] }),
    check('hero_tallies_level', sql`${table.level} between 0 and 3`),
  ],
);

export const heroTotals = pgTable('hero_totals', {
  groupId: heroGroupId().primaryKey(),
  firstPlays: integer('first_plays').notNull().default(0),
});

export const heroReports = pgTable('hero_reports', {
  groupId: heroGroupId().primaryKey(),
  content: jsonb('content').notNull(),
  createdAt: createdAt(),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  releasedAt: timestamp('released_at', { withTimezone: true }),
  tokenHash: text('token_hash').unique(),
});

// Kontaktanfragen nur mit Bezug zum Kunden (ADR 0008). `last_contact_at` startet wie `created_at` mit now(); beide
// Standardwerte sind in einer Transaktion gleich, die Löschfrist (AK-34) hat so immer einen Ausgangspunkt.
export const heroContacts = pgTable('hero_contacts', {
  id: uuid('id').primaryKey().defaultRandom(),
  customerId: uuid('customer_id')
    .notNull()
    .references(() => heroCustomers.id),
  name: text('name').notNull(),
  email: text('email').notNull(),
  wishes: text('wishes').array().notNull(),
  roles: text('roles').array().notNull().default([]),
  consentShare: boolean('consent_share').notNull().default(false),
  shareRevokedAt: timestamp('share_revoked_at', { withTimezone: true }),
  createdAt: createdAt(),
  lastContactAt: timestamp('last_contact_at', { withTimezone: true }).notNull().defaultNow(),
});

export const heroContactShares = pgTable('hero_contact_shares', {
  id: uuid('id').primaryKey().defaultRandom(),
  contactId: uuid('contact_id')
    .notNull()
    .references(() => heroContacts.id, { onDelete: 'cascade' }),
  recipient: text('recipient').notNull(),
  sharedAt: timestamp('shared_at', { withTimezone: true }).notNull().defaultNow(),
  revocationNotifiedAt: timestamp('revocation_notified_at', { withTimezone: true }),
});
