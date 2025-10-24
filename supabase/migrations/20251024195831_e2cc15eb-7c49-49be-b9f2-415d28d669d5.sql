-- Add spotlight_image column to user_contracts table
ALTER TABLE user_contracts ADD COLUMN IF NOT EXISTS spotlight_image text;