-- Smart Parking: MySQL schema
-- Vehicle size: MOTORCYCLE < CAR < BUS (motorcycle any spot, car CAR/BUS, bus BUS only)

CREATE TABLE IF NOT EXISTS parking_lot (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
);

CREATE TABLE IF NOT EXISTS floor (
  id INT AUTO_INCREMENT PRIMARY KEY,
  lot_id INT NOT NULL,
  level INT NOT NULL,
  UNIQUE KEY uk_floor_lot_level (lot_id, level),
  FOREIGN KEY (lot_id) REFERENCES parking_lot(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS parking_spot (
  id INT AUTO_INCREMENT PRIMARY KEY,
  floor_id INT NOT NULL,
  spot_number VARCHAR(50) NOT NULL,
  size ENUM('MOTORCYCLE', 'CAR', 'BUS') NOT NULL,
  status ENUM('AVAILABLE', 'OCCUPIED') NOT NULL DEFAULT 'AVAILABLE',
  UNIQUE KEY uk_spot_floor_number (floor_id, spot_number),
  KEY idx_spot_status_size (status, size),
  KEY idx_spot_floor (floor_id),
  FOREIGN KEY (floor_id) REFERENCES floor(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS vehicle (
  id INT AUTO_INCREMENT PRIMARY KEY,
  license_plate VARCHAR(50) NOT NULL,
  vehicle_type ENUM('MOTORCYCLE', 'CAR', 'BUS') NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  UNIQUE KEY uk_vehicle_plate (license_plate)
);

CREATE TABLE IF NOT EXISTS parking_transaction (
  id INT AUTO_INCREMENT PRIMARY KEY,
  vehicle_id INT NOT NULL,
  spot_id INT NOT NULL,
  entry_time DATETIME(6) NOT NULL,
  exit_time DATETIME(6) NULL,
  fee_paid DECIMAL(10, 2) NULL,
  status ENUM('ACTIVE', 'COMPLETED') NOT NULL DEFAULT 'ACTIVE',
  KEY idx_txn_vehicle_active (vehicle_id, status),
  KEY idx_txn_spot (spot_id),
  FOREIGN KEY (vehicle_id) REFERENCES vehicle(id),
  FOREIGN KEY (spot_id) REFERENCES parking_spot(id)
);
