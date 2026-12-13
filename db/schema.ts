import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
export const rooms = sqliteTable('rooms', {
  code: text('code').primaryKey(),
  revision: integer('revision').notNull(),
  state: text('state').notNull(),
  expires: integer('expires').notNull()
});
export const presence = sqliteTable('presence', {
  visitor: text('visitor').primaryKey(),
  nickname: text('nickname').notNull(),
  location: text('location').notNull(),
  seen: integer('seen').notNull()
});

export const arcadeVisitors = sqliteTable('arcade_visitors', {
  visitor: text('visitor').primaryKey(),
  firstDay: integer('first_day').notNull(),
  lastDay: integer('last_day').notNull()
});
