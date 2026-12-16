-- SUNDAN | Local development schema for MySQL 8. Compatible syntax for XAMPP.
-- Import into a fresh instance or database named sundan. Never drops a table.
-- Re-running on an existing install stops at CREATE TABLE to protect its contents.
-- Synthetic itineraries and expenses. Places adapted from OSM, under ODbL 1.0.
CREATE DATABASE IF NOT EXISTS sundan CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE sundan;
SET NAMES utf8mb4;

CREATE TABLE users (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    handle VARCHAR(24) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NULL,
    role ENUM('traveler','reviewer','sample') NOT NULL DEFAULT 'traveler',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE places (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    category ENUM('stay','food','surf','ride','beach') NOT NULL,
    longitude DECIMAL(10,7) NOT NULL,
    latitude DECIMAL(10,7) NOT NULL,
    osm_ref VARCHAR(32) NULL,
    INDEX idx_places_category_name (category, name)
) ENGINE=InnoDB;

CREATE TABLE trips (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    author_id INT UNSIGNED NOT NULL,
    title VARCHAR(72) NOT NULL,
    story VARCHAR(700) NOT NULL,
    cover ENUM('sky','surf','amber','dusk','tide') NOT NULL,
    started_on DATE NOT NULL,
    travelers TINYINT UNSIGNED NOT NULL,
    is_demo TINYINT(1) NOT NULL DEFAULT 0,
    declared_at DATETIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_trips_travelers CHECK (travelers BETWEEN 1 AND 20),
    INDEX idx_trips_feed (is_demo, id),
    INDEX idx_trips_created (created_at),
    FOREIGN KEY (author_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE stops (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    trip_id INT UNSIGNED NOT NULL,
    place_id INT UNSIGNED NOT NULL,
    position TINYINT UNSIGNED NOT NULL,
    day_no TINYINT UNSIGNED NOT NULL,
    title VARCHAR(72) NOT NULL,
    note VARCHAR(280) NOT NULL DEFAULT '',
    amount_php DECIMAL(10,2) NOT NULL,
    -- each = one person's price. shared = full price of one unit for the stay/ride.
    basis ENUM('each','shared') NOT NULL,
    capacity TINYINT UNSIGNED NOT NULL DEFAULT 1,
    price_status ENUM('sample','reported','pending','reviewed','flagged') NOT NULL DEFAULT 'reported',
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_stops_day CHECK (day_no BETWEEN 1 AND 14),
    CONSTRAINT chk_stops_amount CHECK (amount_php >= 0),
    CONSTRAINT chk_stops_capacity CHECK (capacity BETWEEN 1 AND 20 AND (basis <> 'each' OR capacity = 1)),
    UNIQUE KEY stop_order (trip_id,position),
    INDEX idx_stops_status (price_status),
    FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE,
    FOREIGN KEY (place_id) REFERENCES places(id)
) ENGINE=InnoDB;

CREATE TABLE bookmarks (
    user_id INT UNSIGNED NOT NULL,
    trip_id INT UNSIGNED NOT NULL,
    PRIMARY KEY (user_id,trip_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE plans (
    user_id INT UNSIGNED NOT NULL,
    trip_id INT UNSIGNED NOT NULL,
    starts_on DATE NULL,
    travelers TINYINT UNSIGNED NOT NULL,
    budget_php DECIMAL(10,2) NOT NULL,
    excluded_ids TEXT NOT NULL,
    -- JSON object keyed by stop ID. Values are private group totals in PHP.
    group_quotes TEXT NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_plans_travelers CHECK (travelers BETWEEN 1 AND 20),
    CONSTRAINT chk_plans_budget CHECK (budget_php >= 0),
    PRIMARY KEY (user_id,trip_id),
    INDEX idx_plans_user_updated (user_id, updated_at),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Private, expiring demo proof. Only accept redacted test images in the pilot.
CREATE TABLE evidence (
    stop_id INT UNSIGNED PRIMARY KEY,
    previous_status ENUM('reported','flagged') NOT NULL,
    submitter_note VARCHAR(280) NOT NULL DEFAULT '',
    mime VARCHAR(20) NOT NULL,
    byte_size INT UNSIGNED NOT NULL DEFAULT 0,
    sha256 CHAR(64) NULL,
    content MEDIUMBLOB NOT NULL,
    submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME NOT NULL,
    INDEX (expires_at),
    FOREIGN KEY (stop_id) REFERENCES stops(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE reviews (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    stop_id INT UNSIGNED NOT NULL,
    reviewer_id INT UNSIGNED NOT NULL,
    outcome ENUM('reviewed','flagged') NOT NULL,
    note VARCHAR(280) NOT NULL DEFAULT '',
    reviewed_amount_php DECIMAL(10,2) NULL,
    reviewed_basis ENUM('each','shared') NULL,
    reviewed_capacity TINYINT UNSIGNED NULL,
    reviewed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_reviews_stop_time (stop_id, reviewed_at),
    FOREIGN KEY (stop_id) REFERENCES stops(id) ON DELETE CASCADE,
    FOREIGN KEY (reviewer_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE stop_revisions (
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

CREATE TABLE schema_migrations (
    version VARCHAR(64) PRIMARY KEY,
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

START TRANSACTION;
INSERT INTO users (id,handle,role) VALUES (1,'Maya','sample'),(2,'Tino','sample');
INSERT INTO places (id,name,category,longitude,latitude,osm_ref) VALUES
(1,'Urbiztondo drop-off area','ride',120.3212994,16.6566420,NULL),
(2,'San Juan Surf Resort','stay',120.320233,16.657014,'node/921100433'),
(3,'El Union Coffee','food',120.322399,16.659647,'node/3947057457'),
(4,'Urbiztondo Beach','beach',120.321445,16.659010,'relation/21102192'),
(5,'Beach Bum Food Park','food',120.322182,16.659040,'way/638084567'),
(6,'Vessel Hostel','stay',120.321613,16.656572,'node/6021130616'),
(7,'Urbiztondo surf area','surf',120.320307,16.657514,NULL),
(8,'Urbiz Garden','stay',120.323613,16.661841,'way/405450186'),
(9,'Clean Beach Coffee','food',120.323797,16.662071,'way/760111365'),
(10,'Olas Banditos','food',120.321519,16.656959,'node/4691930791'),
(11,'Makai Bowls','food',120.321961,16.659585,'node/6017226353'),
(12,'MacArthur Highway pickup area','ride',120.3226275,16.6595326,NULL),
(13,'Surf Shack La Union','food',120.320715,16.656141,'node/6021130606'),
(14,'Flotsam and Jetsam Hostel','stay',120.324555,16.661986,'way/966231711'),
(15,'Kahuna Beach Resort & Spa','stay',120.321544,16.657902,'way/189167925');

INSERT INTO trips (id,author_id,title,story,cover,started_on,travelers,is_demo) VALUES
(1,1,'A weekend in Elyu','Bus from Manila, an unhurried coffee break, and a walk down to the water for golden hour. The next morning is for surfing. This example includes round-trip transport and a shared room.','sky','2026-02-14',2,1),
(2,2,'First wave, first light','A short morning around the surf break. Start at the beach, meet an instructor, and grab a late breakfast. Start and finish in Urbiztondo. Transport to La Union is extra.','surf','2026-03-08',1,1),
(3,1,'Chasing the last light','Start with a cold drink, watch the sky change color and head back for tacos after dark. A local afternoon with no lodging or out-of-town transport included.','dusk','2026-04-11',2,1),
(4,2,'Slow cafés by the sea','Three easy stops for a quiet day in San Juan. Bring your own bottle and leave time for the view. The food budget is per person.','tide','2026-04-20',1,1),
(5,1,'A barkada beach escape','Split a room, share a ride and head to the beach before sunset. This sample shows why two friends pay a different amount than four.','amber','2026-05-02',4,1);

INSERT INTO stops (trip_id,place_id,position,day_no,title,note,amount_php,basis,capacity,price_status) VALUES
(1,1,1,1,'Manila to San Juan','Illustrative one-way fare. Confirm the drop-off with your operator.',700,'each',1,'sample'),
(1,2,2,1,'Check in and unpack','One room for two people for the full stay. Meals are separate.',1600,'shared',2,'sample'),
(1,3,3,1,'Iced coffee and a snack','Make time for the afternoon queue.',250,'each',1,'sample'),
(1,4,4,1,'Catch the sunset','Walk down to the water before golden hour.',0,'each',1,'sample'),
(1,5,5,1,'Dinner at the food park','Choose a stall and meet back at a table.',300,'each',1,'sample'),
(1,7,6,2,'A morning surf lesson','Sample allowance for a lesson and board rental.',600,'each',1,'sample'),
(1,10,7,2,'Brunch before the bus','Leave time to go back for your bags.',250,'each',1,'sample'),
(1,1,8,2,'Return to Manila','Check the pickup point with the bus company.',700,'each',1,'sample'),
(2,7,1,1,'Meet the instructor','Confirm inclusions and ocean conditions in person.',650,'each',1,'sample'),
(2,4,2,1,'Beach walk','A slow walk after the lesson.',0,'each',1,'sample'),
(2,11,3,1,'Breakfast bowl','A fruit bowl after surfing.',280,'each',1,'sample'),
(3,3,1,1,'Iced coffee','Start at the café and walk toward the beach.',210,'each',1,'sample'),
(3,4,2,1,'Golden hour','Leave time to find a spot by the water.',0,'each',1,'sample'),
(3,10,3,1,'Taco night','Dinner after sunset.',360,'each',1,'sample'),
(4,9,1,1,'Morning coffee','A quiet start by the water.',220,'each',1,'sample'),
(4,3,2,1,'Second cup','A midmorning break.',200,'each',1,'sample'),
(4,5,3,1,'Lunch with friends','Meet at the food park.',300,'each',1,'sample'),
(5,12,1,1,'Shared transfer','Full vehicle allowance for a group of four.',2200,'shared',4,'sample'),
(5,8,2,1,'One shared room','The full room charge for the entire stay. No discount applied.',5000,'shared',4,'sample'),
(5,9,3,1,'Coffee stop','Coffee and a quick bite.',300,'each',1,'sample'),
(5,4,4,1,'Group photos','Sunset by the shore.',0,'each',1,'sample'),
(5,5,5,1,'Group dinner','Budget for one meal each.',350,'each',1,'sample'),
(5,3,6,2,'Morning drinks','One drink per traveler.',200,'each',1,'sample'),
(5,12,7,2,'Return transfer','One vehicle for the return leg.',2200,'shared',4,'sample');
INSERT INTO schema_migrations (version) VALUES
('001_schema_migrations_and_indexes'),
('002_expense_validation_and_audit_trail');
COMMIT;
