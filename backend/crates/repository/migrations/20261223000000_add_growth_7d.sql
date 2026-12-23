-- Player growth over the last 7 days, in percent (NULL when not enough data).
ALTER TABLE servers ADD COLUMN growth_7d INTEGER;
