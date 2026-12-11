import { sqliteTable, text, integer, blob } from "drizzle-orm/sqlite-core";

export const expenses = sqliteTable("expenses", {
  id: text().primaryKey(),
  title: text().notNull(),
  day: text().notNull(),
  segment: text().notNull(),
  payer: text().notNull(),
  currency: text().notNull(),
  cents: integer().notNull(),
  provisional: integer().notNull(),
  revision: integer().notNull(),
  deleted: integer().notNull().default(0),
  mime: text(),
  photo: blob(),
});
