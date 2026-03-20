const fs = require("fs")
const fileParser = require("./fileParser")
const accountsRepo = require("../database/accountsRepository")
const transactionsRepo = require("../database/transactionsRepository")
const crypto = require("crypto")



function generateHash(accountId, date, description, amount) {

  const data =
    String(accountId).trim() +
    "|" +
    String(date).trim() +
    "|" +
    String(description).trim().toLowerCase() +
    "|" +
    String(amount).trim()

  return crypto.createHash("md5").update(data).digest("hex")

}

async function importFile(accountId, filePath) {

  console.log("Importando archivo:", filePath)

  const account = accountsRepo.getAccountById(accountId)

  console.log("Buscando cuenta:", accountId)
  console.log("Cuenta encontrada:", account)

  if (!account) {
    console.log("Cuenta no encontrada")
    return
  }

  const rows = fileParser.parseFile(filePath)

  console.log("Filas detectadas:", rows.length)

  switch (account.import_type) {

    case "single_amount":
      return importSingleAmount(rows, accountId)

    case "macro_cc":
      return importMacroCC(rows, accountId)

    case "debit_credit":
      return importDebitCredit(rows, accountId)

    case "amount_balance":
      return importAmountBalance(rows, accountId)

    default:
      console.log("Importador no soportado")

  }

}

function normalizeDate(value) {

  if (!value) return null

  // Date object de Excel
  if (value instanceof Date) {

    const y = value.getFullYear()
    const m = String(value.getMonth() + 1).padStart(2, "0")
    const d = String(value.getDate()).padStart(2, "0")

    return `${y}-${m}-${d}`
  }

  // Excel serial
  if (typeof value === "number") {

    const excelEpoch = new Date(1899, 11, 30)
    const jsDate = new Date(excelEpoch.getTime() + value * 86400000)

    const y = jsDate.getFullYear()
    const m = String(jsDate.getMonth() + 1).padStart(2, "0")
    const d = String(jsDate.getDate()).padStart(2, "0")

    return `${y}-${m}-${d}`
  }

  let str = String(value).trim()

  if (!str) return null

  str = str.split(" ")[0]

  if (str.includes("/")) {

    const parts = str.split("/")

    const day = parts[0].padStart(2, "0")
    const month = parts[1].padStart(2, "0")
    const year = parts[2]

    return `${year}-${month}-${day}`
  }

  return str
}

/* ==============================
   IMPORTADORES
============================== */

function importSingleAmount(rows, accountId) {

  console.log("Importador: monto único")

  let startIndex = -1

  // buscar la fila donde empieza la tabla
  for (let i = 0; i < rows.length; i++) {

    if (rows[i] && rows[i][0] === "Fecha") {
      startIndex = i + 1
      break
    }

  }

  if (startIndex === -1) {
    console.log("No se encontró encabezado de movimientos")
    return
  }

  for (let i = startIndex; i < rows.length; i++) {

    const row = rows[i]

    if (!row || row.length < 4) continue

    const date = row[0]

    const concept = row[1] || ""
    const detail = row[2] || ""

    const description = (concept + " " + detail).trim()

    const amountRaw = row[3]

    if (!date || amountRaw === undefined || amountRaw === null) continue

    // convertir a numero
    let amount = parseFloat(
      String(amountRaw)
        .replace(/\$/g, "")
        .replace(/\s/g, "")
        .replace(/\./g, "")
        .replace(",", ".")
    )

    if (isNaN(amount)) continue

    let debit = 0
    let credit = 0

    if (amount < 0) {
      debit = Math.abs(amount)
    } else {
      credit = amount
    }

    const reference = row[4] || null

    const hash = generateHash(accountId, date, description, amount)

    if (transactionsRepo.transactionExists(hash)) {

      console.log("Movimiento duplicado omitido:", description)

      continue

    }

    transactionsRepo.createTransaction(
      accountId,
      date,
      description,
      debit,
      credit,
      null,
      reference,
      hash
    )

    console.log("Movimiento importado:", description, amount)

  }

}

function parseAmount(value) {

  if (value === null || value === undefined) return 0

  // convertir siempre a string
  let str = String(value).trim()

  if (!str) return 0

  // eliminar moneda y espacios
  str = str.replace(/\$/g, "").replace(/\s/g, "")

  // caso formato argentino: 64.997,52
  if (str.includes(".") && str.includes(",")) {
    str = str.replace(/\./g, "")
    str = str.replace(",", ".")
  }

  // caso decimal con coma
  else if (str.includes(",")) {
    str = str.replace(",", ".")
  }

  const num = parseFloat(str)

  return isNaN(num) ? 0 : num
}

function parseSantanderAmount(value) {
  if (value === null || value === undefined) return 0

  // Si es número
  if (typeof value === 'number') {
    // Guardamos el signo
    const sign = value < 0 ? -1 : 1
    const absValue = Math.abs(value)

    // Convertimos a string para analizar
    const numStr = absValue.toString()

    // CASO 1: Número sin punto decimal (entero)
    if (!numStr.includes('.')) {
      // Si es un entero como 5000, significa $5.000,00
      // En formato Santander, los enteros también podrían necesitar ajuste
      // Por ejemplo: 5000 debería ser 5000.00 (ya está bien)
      return value
    }

    // CASO 2: Tiene punto decimal
    if (numStr.includes('.')) {
      const parts = numStr.split('.')
      const wholePart = parts[0] // Parte entera
      const decimalPart = parts[1] // Parte decimal

      // Si la parte decimal tiene 2 o menos dígitos, ya está en formato correcto
      // Ejemplo: 1500.5 (1 decimal) o 1500.50 (2 decimales)
      if (decimalPart.length <= 2) {
        return value
      }

      // Si la parte decimal tiene MÁS de 2 dígitos, es formato Santander
      // Ejemplo: 64.99752 (5 decimales) o 6.82597 (5 decimales)
      if (decimalPart.length > 2) {
        // Construimos el número correcto
        const combined = wholePart + decimalPart // Ej: "64" + "99752" = "6499752"

        // Tomamos los últimos 2 dígitos como centavos
        const cents = combined.slice(-2) // "52"
        const pesos = combined.slice(0, -2) // "64997"

        // Si no hay parte de pesos (caso raro pero posible)
        if (pesos === '') {
          return sign * parseFloat('0.' + cents)
        }

        // Reconstruimos el número
        const correctAmount = parseFloat(pesos + '.' + cents)
        return sign * correctAmount
      }
    }

    return value
  }

  // Si es string, procesamos el formato argentino normal
  let str = String(value).trim()
  if (!str) return 0

  // Eliminar símbolos de moneda y espacios
  str = str.replace(/[$]/g, "").replace(/\s/g, "")

  // Detectar si es negativo (entre paréntesis o con signo -)
  const isNegative = str.startsWith('-') || (str.startsWith('(') && str.endsWith(')'))

  // Limpiar paréntesis para números negativos
  str = str.replace(/[()]/g, '')

  // Manejar formato argentino: 1.234,56
  if (str.includes('.') && str.includes(',')) {
    // Tiene puntos y coma: eliminar puntos (separador de miles) y cambiar coma por punto
    str = str.replace(/\./g, '')
    str = str.replace(',', '.')
  } else if (str.includes(',')) {
    // Solo tiene coma: cambiar coma por punto (separador decimal)
    str = str.replace(',', '.')
  }

  let num = parseFloat(str)

  if (isNaN(num)) return 0

  // Aplicar signo negativo si corresponde
  return isNegative ? -num : num
}


function importMacroCC(rows, accountId) {

  console.log("Importador: Macro cuenta corriente")

  let headerIndex = -1
  let columns = {}

  // buscar encabezado
  for (let i = 0; i < rows.length; i++) {

    const row = rows[i]
    if (!row) continue

    for (let j = 0; j < row.length; j++) {

      const cell = String(row[j] || "").trim()

      if (cell === "Fecha") {

        headerIndex = i

        columns.date = j
        columns.reference = row.indexOf("Nro. de Referencia")
        columns.concept = row.indexOf("Concepto")
        columns.amount = row.indexOf("Importe")

        break

      }

    }

    if (headerIndex !== -1) break

  }

  if (headerIndex === -1) {

    console.log("No se encontró encabezado")
    return

  }

  console.log("Encabezado en fila:", headerIndex)
  console.log("Columnas detectadas:", columns)

  for (let i = headerIndex + 1; i < rows.length; i++) {

    const row = rows[i]
    if (!row) continue

    let date = normalizeDate(row[columns.date])
    if (!date) continue

    // convertir fecha excel
    if (typeof date === "number") {

      const excelEpoch = new Date(1899, 11, 30)
      const jsDate = new Date(excelEpoch.getTime() + date * 86400000)

      date = jsDate.toISOString().slice(0, 10)

    }

    const reference = row[columns.reference] || null
    const description = row[columns.concept] || ""

    const amountRaw = row[columns.amount]
    if (!amountRaw) continue

    let amountStr = String(amountRaw)
      .replace(/\$/g, "")
      .replace(/\s/g, "")

    // manejar formatos posibles
    if (amountStr.includes(",") && amountStr.includes(".")) {

      // formato argentino 1.234,56
      amountStr = amountStr.replace(/\./g, "").replace(",", ".")

    } else if (amountStr.includes(",")) {

      // formato 1,47
      amountStr = amountStr.replace(",", ".")

    }

    const amount = parseFloat(amountStr)

    if (isNaN(amount)) continue

    let debit = 0
    let credit = 0

    if (amount < 0) {
      debit = Math.abs(amount)
    } else {
      credit = amount
    }

    const hash = generateHash(accountId, date, description, amount)

    if (transactionsRepo.transactionExists(hash)) {

      console.log("Movimiento duplicado omitido:", description)
      continue

    }

    transactionsRepo.createTransaction(
      accountId,
      date,
      description,
      debit,
      credit,
      null,
      reference,
      hash
    )

    console.log("Movimiento importado:", date, description, amount)

  }

}


function importDebitCredit(rows, accountId) {

  console.log("Importador: débito / crédito")

  let headerIndex = -1
  let columns = {}

  for (let i = 0; i < rows.length; i++) {

    const row = rows[i]
    if (!row) continue

    const normalized = row.map(c =>
      String(c || "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
    )

    const dateIndex = normalized.findIndex(c => c.includes("fecha"))

    let conceptIndex = normalized.findIndex(c => c.includes("descripcion"))

    if (conceptIndex === -1) {
      conceptIndex = normalized.findIndex(c =>
        c.includes("concepto") ||
        c.includes("detalle") ||
        c.includes("movimiento")
      )
    }

    const creditIndex = normalized.findIndex(c =>
      c.includes("credito") ||
      c.includes("creditos")
    )

    const debitIndex = normalized.findIndex(c =>
      c.includes("debito") ||
      c.includes("debitos")
    )

    if (dateIndex !== -1 && conceptIndex !== -1 && (creditIndex !== -1 || debitIndex !== -1)) {

      headerIndex = i

      columns.date = dateIndex
      columns.concept = conceptIndex
      columns.credit = creditIndex
      columns.debit = debitIndex

      break

    }

  }

  if (headerIndex === -1) {
    console.log("No se encontró encabezado")
    return
  }

  console.log("Encabezado en fila:", headerIndex)
  console.log("Columnas:", columns)

  for (let i = headerIndex + 1; i < rows.length; i++) {

    const row = rows[i]
    if (!row) continue

    let date = normalizeDate(row[columns.date])
    if (!date) continue

    // Excel serial date
    if (typeof date === "number") {

      const excelEpoch = new Date(1899, 11, 30)
      const jsDate = new Date(excelEpoch.getTime() + date * 86400000)

      date =
        jsDate.getFullYear() + "-" +
        String(jsDate.getMonth() + 1).padStart(2, "0") + "-" +
        String(jsDate.getDate()).padStart(2, "0")

    }

    // Fecha como string (ej: 2026/03/11 21:16)
    if (typeof date === "string") {
      date = date.split(" ")[0]
      date = date.replace(/\//g, "-")
    }

    const description = String(row[columns.concept] || "")
      .replace(/\n/g, " ")
      .replace(/\s+/g, " ")
      .trim()

    const creditRaw = row[columns.credit]
    const debitRaw = row[columns.debit]

    let credit = parseAmount(creditRaw)
    let debit = parseAmount(debitRaw)

    if (credit < 0) credit = Math.abs(credit)
    if (debit < 0) debit = Math.abs(debit)

    if (!credit && !debit) continue

    const amount = credit ? credit : -debit

    const hash = generateHash(accountId, date, description, amount)

    if (transactionsRepo.transactionExists(hash)) {
      console.log("Movimiento duplicado omitido:", description)
      continue
    }

    transactionsRepo.createTransaction(
      accountId,
      date,
      description,
      debit,
      credit,
      null,
      null,
      hash
    )

    console.log("Movimiento importado:", date, description, amount)

  }

}


function importAmountBalance(rows, accountId) {

  console.log("Importador: importe + saldo")

  let headerIndex = -1
  let columns = {}

  // función segura para includes
  const safeIncludes = (value, text) => {
    return String(value ?? "").toLowerCase().includes(text)
  }

  // Detectar encabezado
  for (let i = 0; i < rows.length; i++) {

    const row = rows[i]

    if (!Array.isArray(row) || row.length < 2) continue

    const normalized = row.map(c => {
      return String(c ?? "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
    })

    const dateIndex = normalized.findIndex(c => safeIncludes(c, "fecha"))

    let conceptIndex = normalized.findIndex(c => safeIncludes(c, "descripcion"))

    if (conceptIndex === -1) {
      conceptIndex = normalized.findIndex(c =>
        safeIncludes(c, "concepto") ||
        safeIncludes(c, "detalle") ||
        safeIncludes(c, "movimiento")
      )
    }

    const amountIndex = normalized.findIndex(c =>
      safeIncludes(c, "importe") || safeIncludes(c, "monto")
    )

    const cajaIndex = normalized.findIndex(c => safeIncludes(c, "caja"))

    const cuentaIndex = normalized.findIndex(c => safeIncludes(c, "corriente"))

    const balanceIndex = normalized.findIndex(c => safeIncludes(c, "saldo"))

    if (
      dateIndex !== -1 &&
      conceptIndex !== -1 &&
      (amountIndex !== -1 || cajaIndex !== -1 || cuentaIndex !== -1)
    ) {

      headerIndex = i

      columns = {
        date: dateIndex,
        concept: conceptIndex,
        amount: amountIndex,
        caja: cajaIndex,
        cuenta: cuentaIndex,
        balance: balanceIndex
      }

      break
    }
  }

  if (headerIndex === -1) {
    console.log("No se encontró encabezado")
    return
  }

  console.log("Encabezado en fila:", headerIndex)
  console.log("Columnas:", columns)

  // Parser Santander
  const parseSantanderAmount = (value) => {

    if (value === null || value === undefined) return 0

    // caso número raro de Santander
    if (typeof value === "number") {

      const sign = value < 0 ? -1 : 1
      const absValue = Math.abs(value)
      const numStr = absValue.toString()

      if (!numStr.includes(".")) return value

      const parts = numStr.split(".")
      const decimalPart = parts[1]

      if (decimalPart.length <= 2) return value

      const combined = parts[0] + decimalPart

      const cents = combined.slice(-2)
      const pesos = combined.slice(0, -2) || "0"

      return sign * parseFloat(pesos + "." + cents)
    }

    let str = String(value).trim()

    if (!str) return 0

    str = str.replace(/[$]/g, "").replace(/\s/g, "")

    const isNegative =
      str.startsWith("-") ||
      (str.startsWith("(") && str.endsWith(")"))

    str = str.replace(/[()]/g, "")

    if (str.includes(".") && str.includes(",")) {
      str = str.replace(/\./g, "").replace(",", ".")
    } else if (str.includes(",")) {
      str = str.replace(",", ".")
    }

    const num = parseFloat(str)

    return isNaN(num) ? 0 : (isNegative ? -num : num)
  }

  // Procesar filas
  for (let i = headerIndex + 1; i < rows.length; i++) {

    const row = rows[i]

    if (!Array.isArray(row) || row.length < 2) continue

    const date = normalizeDate(row[columns.date])
    if (!date) continue

    const description = String(row[columns.concept] || "")
      .replace(/\n/g, " ")
      .replace(/\s+/g, " ")
      .trim()

    let amountRaw = null

    if (columns.amount !== -1) {
      amountRaw = row[columns.amount]
    } else {
      const caja = columns.caja !== -1 ? row[columns.caja] : null
      const cuenta = columns.cuenta !== -1 ? row[columns.cuenta] : null
      amountRaw = caja || cuenta
    }

    if (amountRaw === undefined || amountRaw === null || amountRaw === "") continue

    // protección total acá también
    if (safeIncludes(amountRaw, "importe")) continue

    const amount = parseSantanderAmount(amountRaw)
    if (!amount) continue

    const debit = amount < 0 ? Math.abs(amount) : null
    const credit = amount > 0 ? amount : null

    const hash = generateHash(accountId, date, description, amount)

    if (transactionsRepo.transactionExists(hash)) {
      console.log("Movimiento duplicado omitido:", description)
      continue
    }

    transactionsRepo.createTransaction(
      accountId,
      date,
      description,
      debit,
      credit,
      null,
      null,
      hash
    )

    console.log("Movimiento importado:", date, description, amount)
  }
}

module.exports = {
  importFile
}