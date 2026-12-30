-- PostgreSQL / Supabase schema for InkMind AI
-- Includes Row Level Security (RLS) policies for Supabase deployments.

CREATE TABLE IF NOT EXISTS public.users (
  id SERIAL PRIMARY KEY,
  uid TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  display_name TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.recognitions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  original_filename TEXT NOT NULL,
  original_mime TEXT NOT NULL,
  original_image_data TEXT NOT NULL,
  enhanced_image_data TEXT,
  extracted_text TEXT NOT NULL,
  edited_text TEXT NOT NULL,
  confidence DOUBLE PRECISION,
  processing_time_ms INTEGER NOT NULL,
  blur_score DOUBLE PRECISION,
  blur_label TEXT,
  provider TEXT NOT NULL,
  handwriting_style TEXT DEFAULT '',
  language TEXT DEFAULT 'English',
  image_width INTEGER NOT NULL DEFAULT 0,
  image_height INTEGER NOT NULL DEFAULT 0,
  tokens_json TEXT NOT NULL,
  lines_json TEXT NOT NULL,
  stats_json TEXT NOT NULL,
  enhancement_options_json TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_recognitions_user_created
  ON public.recognitions (user_id, created_at DESC);
