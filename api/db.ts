import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.join(__dirname, '../hydrogel.db');
const db = new Database(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS environment_params (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ph REAL NOT NULL,
    ionic_strength REAL NOT NULL,
    temperature REAL DEFAULT 25,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS release_snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    params_id INTEGER,
    swelling_ratio REAL NOT NULL,
    drug_concentration REAL NOT NULL,
    time_point REAL NOT NULL,
    gel_size REAL NOT NULL,
    ionization_degree REAL DEFAULT 0,
    donnan_equilibrium REAL DEFAULT 0,
    release_fraction REAL DEFAULT 0,
    diffusion_coefficient REAL DEFAULT 0,
    tortuosity REAL DEFAULT 0,
    mesh_size REAL DEFAULT 0,
    diffusion_rate REAL DEFAULT 0,
    osmotic_pressure REAL DEFAULT 0,
    network_strain REAL DEFAULT 0,
    mesh_deformation REAL DEFAULT 0,
    effective_diffusion REAL DEFAULT 0,
    is_coupled INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (params_id) REFERENCES environment_params(id)
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS simulation_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    params_id INTEGER,
    name TEXT,
    duration REAL NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (params_id) REFERENCES environment_params(id)
  )
`);

export default db;
