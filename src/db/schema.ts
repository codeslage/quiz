import { index, integer, jsonb, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';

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
