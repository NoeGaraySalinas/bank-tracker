const fs = require("fs")
const path = require("path")
const XLSX = require("xlsx")

function parseFile(filePath){

  const ext = path.extname(filePath).toLowerCase()

  if(ext === ".csv"){
    return parseCSV(filePath)
  }

  if(ext === ".xlsx" || ext === ".xls"){
    return parseExcel(filePath)
  }

  throw new Error("Formato de archivo no soportado")
}


/* =========================
   PARSER CSV
========================= */

function parseCSV(filePath){

  const content = fs.readFileSync(filePath, "utf8")

  const rows = content
    .split(/\r?\n/)
    .filter(line => line.trim() !== "")
    .map(line => line.split(","))

  return rows

}


/* =========================
   PARSER EXCEL
========================= */

function parseExcel(filePath){

  const workbook = XLSX.readFile(filePath)

  const sheetName = workbook.SheetNames[0]

  const sheet = workbook.Sheets[sheetName]

  const rows = XLSX.utils.sheet_to_json(sheet,{
    header:1
  })

  return rows

}

module.exports = {
  parseFile
}