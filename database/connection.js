const Database = require("better-sqlite3")
const path = require("path")

function connectDatabase() {

  const dbPath = path.join(__dirname, "bank.db")

  const db = new Database(dbPath)

  console.log("Inicializando base de datos...")

  // 🧱 TABLA TRANSACTIONS
  db.prepare(`
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id INTEGER,
      date TEXT,
      description TEXT,
      debit REAL,
      credit REAL,
      balance REAL,
      reference TEXT,
      hash TEXT
    )
  `).run()

  // 🧱 TABLA CATEGORIES
  db.prepare(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT,
      color TEXT,
      account_id INTEGER
    )
  `).run()

  // ⚡ índice opcional
  db.prepare(`
    CREATE INDEX IF NOT EXISTS idx_categories_account
    ON categories(account_id)
  `).run()

  // 🔥 MIGRACIÓN: agregar category_id a transactions
  try {
    db.prepare(`
      ALTER TABLE transactions ADD COLUMN category_id INTEGER
    `).run()

    console.log("✔ Columna category_id agregada")

  } catch (err) {
    // ya existe → todo bien
  }

  return db
}

module.exports = connectDatabase