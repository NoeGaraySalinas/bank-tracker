function initDatabase(db) {

  console.log("Inicializando base de datos...")

  db.exec(`

  CREATE TABLE IF NOT EXISTS accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    bank TEXT,
    currency TEXT,
    import_type TEXT,
    active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );


  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id INTEGER,
    date TEXT,
    description TEXT,
    debit REAL,
    credit REAL,
    balance REAL,
    reference TEXT,
    hash TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (account_id) REFERENCES accounts(id)
  );


  CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_hash
  ON transactions(account_id, hash);

  `)

  // Migración para bases antiguas
  try {
    db.exec(`ALTER TABLE accounts ADD COLUMN import_type TEXT`)
  } catch (e) { }

}

module.exports = initDatabase