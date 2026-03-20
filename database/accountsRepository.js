const connectDatabase = require("./connection")
const db = connectDatabase()

function getAllAccounts() {
  return db.prepare("SELECT * FROM accounts").all()
}

function getActiveAccounts() {
  return db.prepare("SELECT * FROM accounts WHERE active = 1").all()
}

function createAccount(name, bank, currency, importType) {

  const stmt = db.prepare(`
    INSERT INTO accounts (name, bank, currency, import_type, active)
    VALUES (?, ?, ?, ?, 1)
  `)

  return stmt.run(name, bank, currency, importType)
}

function updateAccount(id, name, bank, currency, importType) {

  const stmt = db.prepare(`
    UPDATE accounts
    SET name = ?, bank = ?, currency = ?, import_type = ?
    WHERE id = ?
  `)

  return stmt.run(name, bank, currency, importType, id)
}


function deactivateAccount(id) {

  const stmt = db.prepare(`
    UPDATE accounts
    SET active = 0
    WHERE id = ?
  `)

  return stmt.run(id)
}

function activateAccount(id) {

  const stmt = db.prepare(`
    UPDATE accounts
    SET active = 1
    WHERE id = ?
  `)

  return stmt.run(id)
}

function deleteAccount(id) {

  const stmt = db.prepare(`
    DELETE FROM accounts
    WHERE id = ?
  `)

  return stmt.run(id)
}

function getAccountById(id) {

  return db.prepare(`
    SELECT *
    FROM accounts
    WHERE id = ?
  `).get(id)

}

module.exports = {
  getAllAccounts,
  getActiveAccounts,
  getAccountById,
  createAccount,
  updateAccount,
  deactivateAccount,
  activateAccount,
  deleteAccount
}