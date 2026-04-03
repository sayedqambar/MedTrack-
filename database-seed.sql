-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
-- MedTrack â€” Demo Seed Data
-- Run this AFTER the app has started at least once (so Hibernate
-- creates all tables via ddl-auto=update).
--
-- Passwords (BCrypt, cost 10):
--   demo / demo123
--   admin / password123
--
-- Usage:
--   mysql -u root -p MedicineFactroy < database-seed.sql
-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

USE MedicineFactroy;

-- â”€â”€ 0. ENSURE new columns exist with defaults (safe to re-run) â”€â”€
ALTER TABLE users
  MODIFY COLUMN notif_email_enabled TINYINT(1) NOT NULL DEFAULT 1,
  MODIFY COLUMN notif_sms_enabled   TINYINT(1) NOT NULL DEFAULT 0;

-- â”€â”€ 1. USERS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- demo patient (password: demo123)
INSERT INTO users (username, email, password, age, role, email_verified,
                   notif_email_enabled, notif_sms_enabled,
                   quiet_hours_start, quiet_hours_end, created_at)
VALUES (
  'demo',
  'demo@medtrack.local',
  '$2a$10$N.zmdr9k7uOCQb376NoUnuTJ8iAt6Z5EHsM8lE9lBOsl7iwK8pJ3m', -- password123
  52,
  'PATIENT',
  TRUE,
  TRUE,
  FALSE,
  '22:00',
  '07:00',
  NOW() - INTERVAL 90 DAY
)
ON DUPLICATE KEY UPDATE username = username;

-- admin (password: password123) â€” already in database-init.sql but safe to re-run
INSERT INTO users (username, email, password, age, role, email_verified, created_at)
VALUES (
  'admin',
  'admin@medtrack.local',
  '$2a$10$N.zmdr9k7uOCQb376NoUnuTJ8iAt6Z5EHsM8lE9lBOsl7iwK8pJ3m', -- password123
  NULL,
  'ADMIN',
  TRUE,
  NOW() - INTERVAL 120 DAY
)
ON DUPLICATE KEY UPDATE username = username;

-- caregiver account (password: demo123)
INSERT INTO users (username, email, password, age, role, email_verified, created_at)
VALUES (
  'caregiver1',
  'caregiver@medtrack.local',
  '$2a$10$N.zmdr9k7uOCQb376NoUnuTJ8iAt6Z5EHsM8lE9lBOsl7iwK8pJ3m',
  38,
  'CAREGIVER',
  TRUE,
  NOW() - INTERVAL 60 DAY
)
ON DUPLICATE KEY UPDATE username = username;

-- â”€â”€ 2. MEDICINES for demo user â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- We use a variable to get the demo user's ID cleanly
SET @demo_id = (SELECT user_id FROM users WHERE username = 'demo' LIMIT 1);

-- Medicine 1: Metformin â€” SAFE, twice daily, long-running
INSERT INTO medicines (user_id, name, dosage, dosage_unit, frequency,
                       start_date, end_date,
                       safe_dosage_min, safe_dosage_max,
                       side_effects, is_high_risk, requires_confirmation,
                       created_at, updated_at)
VALUES (
  @demo_id, 'Metformin', 500, 'mg', 'Twice daily',
  CURDATE() - INTERVAL 60 DAY, CURDATE() + INTERVAL 120 DAY,
  250, 1000,
  'May cause nausea or stomach upset. Take with food.',
  FALSE, FALSE,
  NOW() - INTERVAL 60 DAY, NOW() - INTERVAL 60 DAY
);
SET @med1_id = LAST_INSERT_ID();

-- Medicine 2: Lisinopril â€” SAFE, once daily
INSERT INTO medicines (user_id, name, dosage, dosage_unit, frequency,
                       start_date, end_date,
                       safe_dosage_min, safe_dosage_max,
                       side_effects, is_high_risk, requires_confirmation,
                       created_at, updated_at)
VALUES (
  @demo_id, 'Lisinopril', 10, 'mg', 'Once daily',
  CURDATE() - INTERVAL 45 DAY, NULL,
  5, 40,
  'May cause dry cough. Monitor blood pressure regularly.',
  FALSE, FALSE,
  NOW() - INTERVAL 45 DAY, NOW() - INTERVAL 45 DAY
);
SET @med2_id = LAST_INSERT_ID();

-- Medicine 3: Warfarin â€” HIGH RISK (dosage above safe max)
INSERT INTO medicines (user_id, name, dosage, dosage_unit, frequency,
                       start_date, end_date,
                       safe_dosage_min, safe_dosage_max,
                       side_effects, is_high_risk, requires_confirmation,
                       created_at, updated_at)
VALUES (
  @demo_id, 'Warfarin', 7.5, 'mg', 'Once daily',
  CURDATE() - INTERVAL 30 DAY, NULL,
  1, 5,
  'Blood thinner â€” risk of bleeding. Avoid NSAIDs. Regular INR monitoring required.',
  TRUE, TRUE,
  NOW() - INTERVAL 30 DAY, NOW() - INTERVAL 30 DAY
);
SET @med3_id = LAST_INSERT_ID();

-- Medicine 4: Vitamin D3 â€” SAFE, once daily, no safe range set
INSERT INTO medicines (user_id, name, dosage, dosage_unit, frequency,
                       start_date, end_date,
                       safe_dosage_min, safe_dosage_max,
                       side_effects, is_high_risk, requires_confirmation,
                       created_at, updated_at)
VALUES (
  @demo_id, 'Vitamin D3', 1000, 'IU', 'Once daily',
  CURDATE() - INTERVAL 90 DAY, NULL,
  NULL, NULL,
  'Fat-soluble vitamin. Take with a meal containing fat.',
  FALSE, FALSE,
  NOW() - INTERVAL 90 DAY, NOW() - INTERVAL 90 DAY
);
SET @med4_id = LAST_INSERT_ID();

-- Medicine 5: Amoxicillin â€” short course, 3x daily
INSERT INTO medicines (user_id, name, dosage, dosage_unit, frequency,
                       start_date, end_date,
                       safe_dosage_min, safe_dosage_max,
                       side_effects, is_high_risk, requires_confirmation,
                       created_at, updated_at)
VALUES (
  @demo_id, 'Amoxicillin', 500, 'mg', 'Three times daily',
  CURDATE() - INTERVAL 3 DAY, CURDATE() + INTERVAL 4 DAY,
  250, 500,
  'Antibiotic. Complete the full course. May cause diarrhea.',
  FALSE, FALSE,
  NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 3 DAY
);
SET @med5_id = LAST_INSERT_ID();

-- â”€â”€ 3. REMINDER TIMES â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- Metformin: 08:00 and 20:00
INSERT IGNORE INTO medicine_times (medicine_id, reminder_time) VALUES
  (@med1_id, '08:00:00'),
  (@med1_id, '20:00:00');

-- Lisinopril: 09:00
INSERT IGNORE INTO medicine_times (medicine_id, reminder_time) VALUES
  (@med2_id, '09:00:00');

-- Warfarin: 18:00
INSERT IGNORE INTO medicine_times (medicine_id, reminder_time) VALUES
  (@med3_id, '18:00:00');

-- Vitamin D3: 08:00 (with breakfast)
INSERT IGNORE INTO medicine_times (medicine_id, reminder_time) VALUES
  (@med4_id, '08:00:00');

-- Amoxicillin: 08:00, 14:00, 20:00
INSERT IGNORE INTO medicine_times (medicine_id, reminder_time) VALUES
  (@med5_id, '08:00:00'),
  (@med5_id, '14:00:00'),
  (@med5_id, '20:00:00');

-- â”€â”€ 4. MEDICINE TAKEN LOG (for streak & history) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 30 days of consistent morning doses (Metformin 08:00) â†’ 30-day streak
-- Plus some afternoon/evening doses for variety

-- Helper: insert taken logs for the past 30 days
-- Metformin morning (08:00) â€” every day for 30 days
INSERT IGNORE INTO medicine_taken_log (user_id, medicine_id, slot_key, taken_at, created_at)
SELECT
  @demo_id,
  @med1_id,
  CONCAT(DATE_FORMAT(CURDATE() - INTERVAL seq DAY, '%Y-%m-%d'), 'T08:00'),
  (CURDATE() - INTERVAL seq DAY) + INTERVAL '08:15:00' HOUR_SECOND,
  (CURDATE() - INTERVAL seq DAY) + INTERVAL '08:15:00' HOUR_SECOND
FROM (
  SELECT 0 AS seq UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4
  UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8 UNION SELECT 9
  UNION SELECT 10 UNION SELECT 11 UNION SELECT 12 UNION SELECT 13 UNION SELECT 14
  UNION SELECT 15 UNION SELECT 16 UNION SELECT 17 UNION SELECT 18 UNION SELECT 19
  UNION SELECT 20 UNION SELECT 21 UNION SELECT 22 UNION SELECT 23 UNION SELECT 24
  UNION SELECT 25 UNION SELECT 26 UNION SELECT 27 UNION SELECT 28 UNION SELECT 29
) AS days;

-- Metformin evening (20:00) â€” every day for 30 days
INSERT IGNORE INTO medicine_taken_log (user_id, medicine_id, slot_key, taken_at, created_at)
SELECT
  @demo_id,
  @med1_id,
  CONCAT(DATE_FORMAT(CURDATE() - INTERVAL seq DAY, '%Y-%m-%d'), 'T20:00'),
  (CURDATE() - INTERVAL seq DAY) + INTERVAL '20:05:00' HOUR_SECOND,
  (CURDATE() - INTERVAL seq DAY) + INTERVAL '20:05:00' HOUR_SECOND
FROM (
  SELECT 0 AS seq UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4
  UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8 UNION SELECT 9
  UNION SELECT 10 UNION SELECT 11 UNION SELECT 12 UNION SELECT 13 UNION SELECT 14
  UNION SELECT 15 UNION SELECT 16 UNION SELECT 17 UNION SELECT 18 UNION SELECT 19
  UNION SELECT 20 UNION SELECT 21 UNION SELECT 22 UNION SELECT 23 UNION SELECT 24
  UNION SELECT 25 UNION SELECT 26 UNION SELECT 27 UNION SELECT 28 UNION SELECT 29
) AS days;

-- Lisinopril (09:00) â€” every day for 30 days
INSERT IGNORE INTO medicine_taken_log (user_id, medicine_id, slot_key, taken_at, created_at)
SELECT
  @demo_id,
  @med2_id,
  CONCAT(DATE_FORMAT(CURDATE() - INTERVAL seq DAY, '%Y-%m-%d'), 'T09:00'),
  (CURDATE() - INTERVAL seq DAY) + INTERVAL '09:10:00' HOUR_SECOND,
  (CURDATE() - INTERVAL seq DAY) + INTERVAL '09:10:00' HOUR_SECOND
FROM (
  SELECT 0 AS seq UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4
  UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8 UNION SELECT 9
  UNION SELECT 10 UNION SELECT 11 UNION SELECT 12 UNION SELECT 13 UNION SELECT 14
  UNION SELECT 15 UNION SELECT 16 UNION SELECT 17 UNION SELECT 18 UNION SELECT 19
  UNION SELECT 20 UNION SELECT 21 UNION SELECT 22 UNION SELECT 23 UNION SELECT 24
  UNION SELECT 25 UNION SELECT 26 UNION SELECT 27 UNION SELECT 28 UNION SELECT 29
) AS days;

-- Warfarin (18:00) â€” last 30 days (HIGH RISK medicine in history)
INSERT IGNORE INTO medicine_taken_log (user_id, medicine_id, slot_key, taken_at, created_at)
SELECT
  @demo_id,
  @med3_id,
  CONCAT(DATE_FORMAT(CURDATE() - INTERVAL seq DAY, '%Y-%m-%d'), 'T18:00'),
  (CURDATE() - INTERVAL seq DAY) + INTERVAL '18:02:00' HOUR_SECOND,
  (CURDATE() - INTERVAL seq DAY) + INTERVAL '18:02:00' HOUR_SECOND
FROM (
  SELECT 0 AS seq UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4
  UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8 UNION SELECT 9
  UNION SELECT 10 UNION SELECT 11 UNION SELECT 12 UNION SELECT 13 UNION SELECT 14
  UNION SELECT 15 UNION SELECT 16 UNION SELECT 17 UNION SELECT 18 UNION SELECT 19
  UNION SELECT 20 UNION SELECT 21 UNION SELECT 22 UNION SELECT 23 UNION SELECT 24
  UNION SELECT 25 UNION SELECT 26 UNION SELECT 27 UNION SELECT 28 UNION SELECT 29
) AS days;

-- Amoxicillin â€” only last 3 days (short course)
INSERT IGNORE INTO medicine_taken_log (user_id, medicine_id, slot_key, taken_at, created_at)
VALUES
  (@demo_id, @med5_id, CONCAT(DATE_FORMAT(CURDATE() - INTERVAL 3 DAY, '%Y-%m-%d'), 'T08:00'),
   (CURDATE() - INTERVAL 3 DAY) + INTERVAL '08:05:00' HOUR_SECOND, NOW()),
  (@demo_id, @med5_id, CONCAT(DATE_FORMAT(CURDATE() - INTERVAL 3 DAY, '%Y-%m-%d'), 'T14:00'),
   (CURDATE() - INTERVAL 3 DAY) + INTERVAL '14:08:00' HOUR_SECOND, NOW()),
  (@demo_id, @med5_id, CONCAT(DATE_FORMAT(CURDATE() - INTERVAL 3 DAY, '%Y-%m-%d'), 'T20:00'),
   (CURDATE() - INTERVAL 3 DAY) + INTERVAL '20:03:00' HOUR_SECOND, NOW()),
  (@demo_id, @med5_id, CONCAT(DATE_FORMAT(CURDATE() - INTERVAL 2 DAY, '%Y-%m-%d'), 'T08:00'),
   (CURDATE() - INTERVAL 2 DAY) + INTERVAL '08:12:00' HOUR_SECOND, NOW()),
  (@demo_id, @med5_id, CONCAT(DATE_FORMAT(CURDATE() - INTERVAL 2 DAY, '%Y-%m-%d'), 'T14:00'),
   (CURDATE() - INTERVAL 2 DAY) + INTERVAL '14:01:00' HOUR_SECOND, NOW()),
  (@demo_id, @med5_id, CONCAT(DATE_FORMAT(CURDATE() - INTERVAL 2 DAY, '%Y-%m-%d'), 'T20:00'),
   (CURDATE() - INTERVAL 2 DAY) + INTERVAL '20:07:00' HOUR_SECOND, NOW()),
  (@demo_id, @med5_id, CONCAT(DATE_FORMAT(CURDATE() - INTERVAL 1 DAY, '%Y-%m-%d'), 'T08:00'),
   (CURDATE() - INTERVAL 1 DAY) + INTERVAL '08:09:00' HOUR_SECOND, NOW()),
  (@demo_id, @med5_id, CONCAT(DATE_FORMAT(CURDATE() - INTERVAL 1 DAY, '%Y-%m-%d'), 'T14:00'),
   (CURDATE() - INTERVAL 1 DAY) + INTERVAL '14:04:00' HOUR_SECOND, NOW());

-- â”€â”€ 5. REMINDER NOTIFICATION LOGS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- Simulate that the scheduler already sent notifications for past slots
INSERT IGNORE INTO reminder_notification_log (medicine_id, user_id, slot_key, created_at)
SELECT
  @med1_id,
  @demo_id,
  CONCAT(DATE_FORMAT(CURDATE() - INTERVAL seq DAY, '%Y-%m-%d'), 'T08:00'),
  (CURDATE() - INTERVAL seq DAY) + INTERVAL '08:00:00' HOUR_SECOND
FROM (
  SELECT 1 AS seq UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 UNION SELECT 5
  UNION SELECT 6 UNION SELECT 7 UNION SELECT 8 UNION SELECT 9 UNION SELECT 10
) AS days
ON DUPLICATE KEY UPDATE slot_key = slot_key;

-- â”€â”€ 6. VERIFY â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
SELECT '=== SEED COMPLETE ===' AS status;

SELECT u.username, u.email, u.role, u.email_verified,
       u.notif_email_enabled, u.quiet_hours_start, u.quiet_hours_end
FROM users u
WHERE u.username IN ('demo', 'admin', 'caregiver1');

SELECT m.name, m.dosage, m.dosage_unit, m.frequency,
       m.is_high_risk, m.start_date, m.end_date,
       COUNT(mt.reminder_time) AS reminder_count
FROM medicines m
LEFT JOIN medicine_times mt ON mt.medicine_id = m.medicine_id
WHERE m.user_id = @demo_id
GROUP BY m.medicine_id;

SELECT COUNT(*) AS taken_log_entries FROM medicine_taken_log WHERE user_id = @demo_id;

SELECT 'Login credentials:' AS info
UNION ALL SELECT '  demo / demo123  (PATIENT â€” full feature test)'
UNION ALL SELECT '  admin / password123  (ADMIN â€” admin panel)'
UNION ALL SELECT '  caregiver1 / demo123  (CAREGIVER)';
