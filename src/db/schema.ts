import { relations } from 'drizzle-orm';
import {
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').default(''),
  createdAt: timestamp('created_at').defaultNow(),
});

export const recognitions = pgTable('recognitions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  originalFilename: text('original_filename').notNull(),
  originalMime: text('original_mime').notNull(),
  originalImageData: text('original_image_data').notNull(),
  enhancedImageData: text('enhanced_image_data'),
  extractedText: text('extracted_text').notNull(),
  editedText: text('edited_text').notNull(),
  confidence: doublePrecision('confidence'),
  processingTimeMs: integer('processing_time_ms').notNull(),
  blurScore: doublePrecision('blur_score'),
  blurLabel: text('blur_label'),
  provider: text('provider').notNull(),
  handwritingStyle: text('handwriting_style').default(''),
  language: text('language').default('English'),
  imageWidth: integer('image_width').notNull().default(0),
  imageHeight: integer('image_height').notNull().default(0),
  tokensJson: text('tokens_json').notNull(),
  linesJson: text('lines_json').notNull(),
  statsJson: text('stats_json').notNull(),
  enhancementOptionsJson: text('enhancement_options_json'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  recognitions: many(recognitions),
}));

export const recognitionsRelations = relations(recognitions, ({ one }) => ({
  user: one(users, {
    fields: [recognitions.userId],
    references: [users.id],
  }),
}));
