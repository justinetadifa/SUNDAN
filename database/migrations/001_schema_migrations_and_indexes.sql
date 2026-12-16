-- Migration 001: Migration tracking table and query performance indexes.
-- Compatible with MySQL 8.0+ and MariaDB 10.4+ (XAMPP).
-- Safe for existing installations; preserves all existing tables and rows.

CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(64) PRIMARY KEY,
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

ALTER TABLE places
    ADD INDEX idx_places_category_name (category, name);

ALTER TABLE trips
    ADD INDEX idx_trips_feed (is_demo, id),
    ADD INDEX idx_trips_created (created_at);

ALTER TABLE stops
    ADD INDEX idx_stops_status (price_status);

ALTER TABLE plans
    ADD INDEX idx_plans_user_updated (user_id, updated_at);

ALTER TABLE reviews
    ADD INDEX idx_reviews_stop_time (stop_id, reviewed_at);

INSERT IGNORE INTO schema_migrations (version) VALUES ('001_schema_migrations_and_indexes');
