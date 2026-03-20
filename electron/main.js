const { app, BrowserWindow, ipcMain, dialog } = require("electron")
const path = require("path")

const connectDatabase = require("../database/connection")
const initDatabase = require("../database/initDatabase")

let db

function createWindow() {

  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      sandbox: false
    }
  })

  win.loadFile("renderer/index.html")

}

ipcMain.handle("open-file-dialog", async () => {

  const result = await dialog.showOpenDialog({
    properties: ["openFile"],
    filters: [
      { name: "Archivos bancarios", extensions: ["csv", "xls", "xlsx"] },
      { name: "Todos los archivos", extensions: ["*"] }
    ]
  })

  if (result.canceled) {
    return null
  }

  return result.filePaths[0]

})

app.whenReady().then(() => {

  db = connectDatabase()

  initDatabase(db)

  createWindow()

})

ipcMain.handle("getAccounts", () => {

  return db.prepare(`
    SELECT * FROM accounts
    ORDER BY id DESC
  `).all()

})