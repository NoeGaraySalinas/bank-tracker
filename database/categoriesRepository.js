const connectDatabase = require("./connection")
const db = connectDatabase()

function getCategories(accountId) {
  return db.prepare(`
    SELECT *
    FROM categories
    WHERE account_id IS NULL OR account_id = ?
    ORDER BY name
  `).all(accountId)
}

function createCategory(name, type, color, accountId) {
  return db.prepare(`
    INSERT INTO categories (name, type, color, account_id)
    VALUES (?, ?, ?, ?)
  `).run(name, type, color, accountId)
}

function deleteCategory(id) {
  return db.prepare(`
    DELETE FROM categories
    WHERE id = ?
  `).run(id)
}

module.exports = {
  getCategories,
  createCategory,
  deleteCategory
}