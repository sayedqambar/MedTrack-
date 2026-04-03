-- Medicine Reminder Application Database Initialization Script
-- This script is optional as Hibernate will create tables automatically
-- Use this if you want to manually set up the database

CREATE DATABASE IF NOT EXISTS MedicineFactroy;
USE MedicineFactroy;

-- Users Table
CREATE TABLE IF NOT EXISTS users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    age INT,
    role VARCHAR(20) NOT NULL DEFAULT 'PATIENT',
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    otp_token_hash VARCHAR(64),
    otp_token_expiry DATETIME,
    reset_token VARCHAR(64),
    reset_token_expiry DATETIME,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_username (username),
    INDEX idx_email (email)
);

-- Medicines Table
CREATE TABLE IF NOT EXISTS medicines (
    medicine_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    dosage DOUBLE NOT NULL,
    dosage_unit VARCHAR(20) NOT NULL,
    frequency VARCHAR(50) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE,
    safe_dosage_min DOUBLE,
    safe_dosage_max DOUBLE,
    side_effects TEXT,
    is_high_risk BOOLEAN DEFAULT FALSE,
    requires_confirmation BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_start_date (start_date),
    INDEX idx_end_date (end_date)
);

-- Medicine Reminder Times Table (Collection Table)
CREATE TABLE IF NOT EXISTS medicine_times (
    medicine_id INT NOT NULL,
    reminder_time TIME NOT NULL,
    PRIMARY KEY (medicine_id, reminder_time),
    FOREIGN KEY (medicine_id) REFERENCES medicines(medicine_id) ON DELETE CASCADE,
    INDEX idx_reminder_time (reminder_time)
);

-- Sample Data (Optional - for testing)
-- Password for test user: password123 (BCrypt encoded)
INSERT INTO users (username, email, password, age, role) VALUES
('testuser', 'test@example.com', '$2a$10$N.zmdr9k7uOCQb376NoUnuTJ8iAt6Z5EHsM8lE9lBOsl7iwK8pJ3m', 65, 'PATIENT')
ON DUPLICATE KEY UPDATE username=username;

-- Admin account (same password as sample test user: password123). Create via DB or promote a user with role ADMIN in production.
INSERT INTO users (username, email, password, age, role, email_verified) VALUES
('admin', 'admin@medtrack.local', '$2a$10$N.zmdr9k7uOCQb376NoUnuTJ8iAt6Z5EHsM8lE9lBOsl7iwK8pJ3m', NULL, 'ADMIN', TRUE)
ON DUPLICATE KEY UPDATE username=username;
