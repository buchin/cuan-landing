-- Migration 0001: Create sponsor_profiles table for persistent self-service sponsor profiles
CREATE TABLE IF NOT EXISTS sponsor_profiles (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  email_md5 TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  dojo_sponsor_id TEXT,
  order_id TEXT,
  brand_name TEXT NOT NULL,
  website_url TEXT NOT NULL DEFAULT '',
  slogan TEXT NOT NULL DEFAULT '',
  github_username TEXT NOT NULL DEFAULT '',
  logo_url TEXT NOT NULL DEFAULT '',
  logo_path TEXT NOT NULL DEFAULT '',
  amount_idr INTEGER NOT NULL DEFAULT 100000,
  paid_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sponsor_profiles_email_md5 ON sponsor_profiles(email_md5);
CREATE INDEX IF NOT EXISTS idx_sponsor_profiles_dojo_id ON sponsor_profiles(dojo_sponsor_id);
