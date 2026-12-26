-- Highest number of players ever recorded, and when it was reached.
-- Kept up to date by the query that saves the status of the servers.
ALTER TABLE servers ADD COLUMN peak_players INTEGER;
ALTER TABLE servers ADD COLUMN peak_date TIMESTAMPTZ;

-- Reading the whole ping history is slow, and the API and the worker wait for
-- the migrations before starting. A TimescaleDB background job (like the
-- compression policy) does it instead. It commits after each server, never
-- holds a lock while reading the history, and disables itself once done (a
-- running job cannot delete itself).
CREATE PROCEDURE backfill_player_peaks(job_id INTEGER, config JSONB)
LANGUAGE plpgsql AS $$
DECLARE
    current_server_id INTEGER;
    record_players INTEGER;
    record_date TIMESTAMPTZ;
BEGIN
    -- Leave the other CPU cores to the regular queries.
    PERFORM set_config('max_parallel_workers_per_gather', '0', false);

    FOR current_server_id IN SELECT id FROM servers ORDER BY id LOOP
        SELECT value, date INTO record_players, record_date
        FROM ping_records
        WHERE server_id = current_server_id
        ORDER BY value DESC, date ASC
        LIMIT 1;

        UPDATE servers
        SET peak_players = record_players, peak_date = record_date
        WHERE id = current_server_id
            AND record_players >= COALESCE(peak_players, 0);

        COMMIT;
    END LOOP;

    PERFORM alter_job(job_id, scheduled => false);
END
$$;

SELECT add_job('backfill_player_peaks', INTERVAL '1 day');
