-- ============================================================================
-- Campus Matrix Database Schema (Cleaned for Railway MySQL)
-- ============================================================================

-- PROJECTS TABLE
CREATE TABLE IF NOT EXISTS projects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  owner_id INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  canvas_width INT,
  canvas_height INT,
  top_left_lat DECIMAL(10, 8),
  top_left_lng DECIMAL(11, 8),
  bottom_right_lat DECIMAL(10, 8),
  bottom_right_lng DECIMAL(11, 8),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_owner_id (owner_id),
  INDEX idx_title (title),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- PROJECT_LINKS TABLE
CREATE TABLE IF NOT EXISTS project_links (
  id INT AUTO_INCREMENT PRIMARY KEY,
  project_id INT NOT NULL,
  token VARCHAR(255) NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_token (token),
  INDEX idx_project_id (project_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- BLOCKS TABLE
CREATE TABLE IF NOT EXISTS blocks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  project_id INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  type VARCHAR(50),
  shape VARCHAR(30) DEFAULT 'rectangle',
  x INT,
  y INT,
  width INT,
  height INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_project_id (project_id),
  INDEX idx_name (name),
  INDEX idx_type (type),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- FLOORS TABLE
CREATE TABLE IF NOT EXISTS floors (
  id INT AUTO_INCREMENT PRIMARY KEY,
  block_id INT NOT NULL,
  floor_number INT NOT NULL,
  
  FOREIGN KEY (block_id) REFERENCES blocks(id) ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_block_id (block_id),
  UNIQUE KEY uk_block_floor (block_id, floor_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ROOMS TABLE
CREATE TABLE IF NOT EXISTS rooms (
  id INT AUTO_INCREMENT PRIMARY KEY,
  floor_id INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  room_type VARCHAR(50),
  branch VARCHAR(100),
  time_table TEXT,
  x INT,
  y INT,
  width INT,
  height INT,
  capacity INT,
  latitude DECIMAL(10, 8),
  longitude DECIMAL(11, 8),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (floor_id) REFERENCES floors(id) ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_floor_id (floor_id),
  INDEX idx_name (name),
  INDEX idx_room_type (room_type),
  INDEX idx_branch (branch),
  INDEX idx_location (latitude, longitude),
  UNIQUE KEY uk_floor_name (floor_id, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- TIMETABLES TABLE
CREATE TABLE IF NOT EXISTS timetables (
  id INT AUTO_INCREMENT PRIMARY KEY,
  room_id INT NOT NULL,
  day VARCHAR(20) NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  subject VARCHAR(255),
  lecturer VARCHAR(255),
  batch VARCHAR(100),
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_room_id (room_id),
  INDEX idx_day (day),
  INDEX idx_time_range (start_time, end_time),
  INDEX idx_subject (subject),
  INDEX idx_room_day_time (room_id, day, start_time, end_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
