const connectDatabase = require("./connection")
const db = connectDatabase()

function getTransactionsByAccount(accountId) {

  return db.prepare(`
    SELECT *
    FROM transactions
    WHERE account_id = ?
    ORDER BY date DESC
  `).all(accountId)

}


function createTransaction(accountId, date, description, debit, credit, balance, reference, hash, categoryId) {

  return db.prepare(`
    INSERT INTO transactions
    (account_id, date, description, debit, credit, balance, reference, hash, category_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    accountId,
    date,
    description,
    debit,
    credit,
    balance,
    reference,
    hash,
    categoryId
  )

}

function updateTransaction(id, date, description, debit, credit, categoryId) {

  return db.prepare(`
    UPDATE transactions
    SET
      date = ?,
      description = ?,
      debit = ?,
      credit = ?,
      category_id = ?
    WHERE id = ?
  `).run(
    date,
    description,
    debit,
    credit,
    categoryId,
    id
  )

}


function deleteTransaction(id) {

  return db.prepare(`
    DELETE FROM transactions
    WHERE id = ?
  `).run(id)

}

function transactionExists(hash) {

  const row = db.prepare(`
    SELECT id FROM transactions WHERE hash = ?
  `).get(hash)

  return !!row

}


module.exports = {
  getTransactionsByAccount,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  transactionExists
}