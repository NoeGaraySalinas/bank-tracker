const { contextBridge, ipcRenderer } = require("electron")

const accountsRepo = require("../database/accountsRepository")
const transactionsRepo = require("../database/transactionsRepository")
const importer = require("../services/excelImporter")
const categoriesRepo = require("../database/categoriesRepository")



contextBridge.exposeInMainWorld("api", {

  /* =========================
     CUENTAS
  ========================= */

  getAccounts: () => {
    return accountsRepo.getAllAccounts()
  },

  createAccount: (name, bank, currency, importType) => {
    return accountsRepo.createAccount(name, bank, currency, importType)
  },

  updateAccount: (id, name, bank, currency, importType) => {
    return accountsRepo.updateAccount(id, name, bank, currency, importType)
  },

  deactivateAccount: (id) => {
    return accountsRepo.deactivateAccount(id)
  },

  activateAccount: (id) => {
    return accountsRepo.activateAccount(id)
  },

  deleteAccount: (id) => {
    return accountsRepo.deleteAccount(id)
  },


  /* =========================
     TRANSACCIONES
  ========================= */

  getTransactions: (accountId) => {
    return transactionsRepo.getTransactionsByAccount(accountId)
  },

  createTransaction: (accountId, date, description, debit, credit, balance, reference, hash, categoryId) => {
    return transactionsRepo.createTransaction(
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
  },

  updateTransaction: (id, date, description, debit, credit, categoryId) => {
    return transactionsRepo.updateTransaction(
      id,
      date,
      description,
      debit,
      credit,
      categoryId
    )
  },

  deleteTransaction: (id) => {
    return transactionsRepo.deleteTransaction(id)
  },

  getCategories: (accountId) => categoriesRepo.getCategories(accountId),
  createCategory: (name, type, color, accountId) =>
    categoriesRepo.createCategory(name, type, color, accountId),

  getCategories: (accountId) =>
    categoriesRepo.getCategories(accountId),

  createCategory: (name, type, color, accountId) =>
    categoriesRepo.createCategory(name, type, color, accountId),

  deleteCategory: (id) =>
    categoriesRepo.deleteCategory(id),


  /* =========================
     IMPORTADOR
  ========================= */

  importTransactions: (accountId) => {
    return importer.importFile(accountId)
  },

  openFileDialog: () => ipcRenderer.invoke("open-file-dialog"),

  importTransactions: (accountId, filePath) =>
    importer.importFile(accountId, filePath),

})