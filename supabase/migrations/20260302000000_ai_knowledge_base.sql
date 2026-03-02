-- AI Knowledge Base: dynamic context for Lumio AI
-- Admin adds articles/announcements here; the edge function reads them at runtime

CREATE TABLE IF NOT EXISTS ai_knowledge_base (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title       TEXT NOT NULL,
  content     TEXT NOT NULL,
  source_url  TEXT,
  category    TEXT NOT NULL DEFAULT 'article',
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for edge function query (active entries, newest first)
CREATE INDEX IF NOT EXISTS idx_ai_kb_active ON ai_knowledge_base (is_active, created_at DESC);

-- RLS: service role can do everything, anon can read active entries
ALTER TABLE ai_knowledge_base ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access" ON ai_knowledge_base
  FOR ALL USING (TRUE) WITH CHECK (TRUE);

CREATE POLICY "Anon read active entries" ON ai_knowledge_base
  FOR SELECT USING (is_active = TRUE);

-- Allow the edge function (uses service_role) and admin to manage
GRANT ALL ON ai_knowledge_base TO service_role;
GRANT SELECT ON ai_knowledge_base TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON ai_knowledge_base TO authenticated;
