-- SiPresensi Banten — Relational Schema (SQLite-compatible DDL)

CREATE TABLE institution_settings (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  parent_agency TEXT NOT NULL DEFAULT 'PEMERINTAH PROVINSI BANTEN',
  department_name TEXT NOT NULL DEFAULT 'DINAS PENDIDIKAN DAN KEBUDAYAAN',
  npsn_or_code TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  logo_url TEXT,
  head_name TEXT NOT NULL DEFAULT '',
  head_nip TEXT NOT NULL DEFAULT '',
  manager_name TEXT NOT NULL DEFAULT '',
  manager_nip TEXT NOT NULL DEFAULT '',
  signature_city TEXT NOT NULL DEFAULT 'Tangerang',
  center_lat REAL NOT NULL,
  center_lng REAL NOT NULL,
  radius_meters INTEGER NOT NULL DEFAULT 50,
  late_tolerance_minutes INTEGER NOT NULL DEFAULT 15,
  require_selfie INTEGER NOT NULL DEFAULT 1,
  require_gps INTEGER NOT NULL DEFAULT 1,
  block_mock_gps INTEGER NOT NULL DEFAULT 1,
  work_mode TEXT NOT NULL DEFAULT 'hybrid' CHECK (work_mode IN ('shift_3', 'regular_asn', 'hybrid')),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE location_posts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  radius_meters INTEGER NOT NULL DEFAULT 50,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'pegawai' CHECK (role IN ('pegawai', 'pengelola')),
  position_title TEXT NOT NULL DEFAULT 'Petugas / Pegawai',
  unit_or_regu TEXT NOT NULL DEFAULT 'Regu A',
  post_id TEXT REFERENCES location_posts(id) ON DELETE SET NULL,
  phone TEXT NOT NULL DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1,
  must_change_password INTEGER NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_users_role_active ON users(role, is_active);
CREATE INDEX idx_users_post ON users(post_id);

CREATE TABLE schedules (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL, -- YYYY-MM-DD WIB
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  shift_code TEXT NOT NULL CHECK (shift_code IN ('1', '2', '3', 'R', 'L')),
  post_id TEXT REFERENCES location_posts(id) ON DELETE SET NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, date)
);
CREATE INDEX idx_schedules_date ON schedules(date);

CREATE TABLE attendances (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL, -- YYYY-MM-DD WIB
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  shift_code TEXT NOT NULL CHECK (shift_code IN ('1', '2', '3', 'R')),
  attendance_type TEXT NOT NULL DEFAULT 'harian' CHECK (attendance_type IN ('harian', 'apel')),
  check_in_at DATETIME,
  check_out_at DATETIME,
  status TEXT NOT NULL CHECK (status IN ('H', 'T', 'PC', 'T+PC', 'I', 'S', 'C', 'DL', 'A')),
  check_in_photo TEXT,
  check_out_photo TEXT,
  check_in_lat REAL,
  check_in_lng REAL,
  check_in_accuracy_m REAL,
  check_in_distance_m REAL,
  check_out_lat REAL,
  check_out_lng REAL,
  check_out_accuracy_m REAL,
  check_out_distance_m REAL,
  late_minutes INTEGER NOT NULL DEFAULT 0,
  readiness_status TEXT NOT NULL DEFAULT 'siap',
  note TEXT NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, date, shift_code, attendance_type)
);
CREATE INDEX idx_attendances_date_type ON attendances(date, attendance_type);
CREATE INDEX idx_attendances_user_date ON attendances(user_id, date);

CREATE TABLE leave_requests (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  end_date TEXT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  shift_code TEXT NOT NULL CHECK (shift_code IN ('1', '2', '3', 'R')),
  type TEXT NOT NULL CHECK (type IN ('I', 'S', 'C', 'DL')),
  reason TEXT NOT NULL,
  attachment_url TEXT,
  replacement_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  admin_note TEXT NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at DATETIME,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_leave_requests_status_date ON leave_requests(status, date);
CREATE INDEX idx_leave_requests_user ON leave_requests(user_id, date);

CREATE TABLE task_reports (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  shift_code TEXT NOT NULL CHECK (shift_code IN ('1', '2', '3', 'R')),
  level TEXT NOT NULL DEFAULT 'biasa' CHECK (level IN ('biasa', 'penting')),
  category TEXT NOT NULL,
  location_name TEXT NOT NULL,
  description TEXT NOT NULL,
  photos_json TEXT NOT NULL DEFAULT '[]',
  lat REAL,
  lng REAL,
  admin_note TEXT NOT NULL DEFAULT '',
  reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at DATETIME,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_task_reports_date_level ON task_reports(date, level);
CREATE INDEX idx_task_reports_user_date ON task_reports(user_id, date);
