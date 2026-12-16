-- Migration 002: Expense validation constraints, review feedback snapshots,
-- evidence submission metadata, and traveler stop revision history.
-- Compatible with MySQL 8.0+ and MariaDB 10.4+ (XAMPP).
-- Preserves all existing trips, stops, plans, bookmarks, and reviews.

ALTER TABLE trips
    ADD CONSTRAINT chk_trips_travelers CHECK (travelers BETWEEN 1 AND 20);

ALTER TABLE stops
    ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER price_status,
    ADD CONSTRAINT chk_stops_day CHECK (day_no BETWEEN 1 AND 14),
    ADD CONSTRAINT chk_stops_amount CHECK (amount_php >= 0),
    ADD CONSTRAINT chk_stops_capacity CHECK (capacity BETWEEN 1 AND 20 AND (basis <> 'each' OR capacity = 1));

ALTER TABLE plans
    ADD CONSTRAINT chk_plans_travelers CHECK (travelers BETWEEN 1 AND 20),
    ADD CONSTRAINT chk_plans_budget CHECK (budget_php >= 0);

ALTER TABLE evidence
    ADD COLUMN submitter_note VARCHAR(280) NOT NULL DEFAULT '' AFTER previous_status,
    ADD COLUMN byte_size INT UNSIGNED NOT NULL DEFAULT 0 AFTER mime,
    ADD COLUMN sha256 CHAR(64) NULL AFTER byte_size,
    ADD COLUMN submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP AFTER content;

ALTER TABLE reviews
    ADD COLUMN note VARCHAR(280) NOT NULL DEFAULT '' AFTER outcome,
    ADD COLUMN reviewed_amount_php DECIMAL(10,2) NULL AFTER note,
    ADD COLUMN reviewed_basis ENUM('each','shared') NULL AFTER reviewed_amount_php,
    ADD COLUMN reviewed_capacity TINYINT UNSIGNED NULL AFTER reviewed_basis;

CREATE TABLE IF NOT EXISTS stop_revisions (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    stop_id INT UNSIGNED NOT NULL,
    editor_id INT UNSIGNED NOT NULL,
    previous_amount_php DECIMAL(10,2) NOT NULL,
    new_amount_php DECIMAL(10,2) NOT NULL,
    previous_basis ENUM('each','shared') NOT NULL,
    new_basis ENUM('each','shared') NOT NULL,
    previous_capacity TINYINT UNSIGNED NOT NULL,
    new_capacity TINYINT UNSIGNED NOT NULL,
    previous_status ENUM('sample','reported','pending','reviewed','flagged') NOT NULL,
    reason VARCHAR(280) NOT NULL DEFAULT '',
    revised_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_stop_revisions_stop_time (stop_id, revised_at),
    FOREIGN KEY (stop_id) REFERENCES stops(id) ON DELETE CASCADE,
    FOREIGN KEY (editor_id) REFERENCES users(id)
) ENGINE=InnoDB;

INSERT IGNORE INTO schema_migrations (version) VALUES ('002_expense_validation_and_audit_trail');
