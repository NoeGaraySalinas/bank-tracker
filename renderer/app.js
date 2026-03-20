let selectedAccount = null
let accountsCache = []
let editingAccountId = null

async function loadAccounts() {

  const accounts = await window.api.getAccounts()

  accountsCache = accounts

  const list = document.getElementById("accountsList")
  list.innerHTML = ""

  accounts.forEach(acc => {

    const div = document.createElement("div")
    div.className = "account"

    if (selectedAccount && selectedAccount.id === acc.id) {
      div.classList.add("active")
    }

    if (!acc.active) {
      div.style.opacity = "0.5"
    }

    const name = document.createElement("div")
    name.className = "account-name"
    name.innerText = `${acc.name} - ${acc.bank}`

    name.onclick = () => selectAccount(acc)

    const menuBtn = document.createElement("div")
    menuBtn.className = "account-menu"
    menuBtn.innerText = "⋮"

    menuBtn.onclick = (e) => {
      e.stopPropagation()
      openMenu(e, acc)
    }

    div.appendChild(name)
    div.appendChild(menuBtn)

    list.appendChild(div)

  })

}

async function selectAccount(account) {

  selectedAccount = account

  document.getElementById("accountTitle").innerText =
    account.name + " (" + account.bank + ")"

  loadTransactions()
  loadAccounts()

}

async function loadTransactions() {

  const container = document.getElementById("transactions")

  if (!selectedAccount) {
    container.innerHTML = "<p>No hay cuenta seleccionada</p>"
    return
  }

  const transactions =
    await window.api.getTransactions(selectedAccount.id)

  let html = `
  <h2>Movimientos</h2>

  <button onclick="importFile()">Importar CSV / Excel</button>
  <button onclick="showTransactionForm()">Agregar movimiento</button>

  <table border="1" width="100%">
  <tr>
  <th>Fecha</th>
  <th>Descripción</th>
  <th>Monto</th>
  <th>Acciones</th>
  </tr>
  `

  transactions.forEach(t => {

    const amount =
      t.debit > 0 ? "-" + t.debit :
        t.credit > 0 ? "+" + t.credit :
          ""

    const encoded = encodeURIComponent(JSON.stringify(t))

    html += `
  <tr>
    <td>${t.date}</td>
    <td>${t.description}</td>
    <td>${amount}</td>
    <td>
      <button onclick="openPanel('${encoded}')">Editar</button>
      <button onclick="deleteTransaction(${t.id})">Eliminar</button>
    </td>
  </tr>
  `

  })

  html += "</table>"

  container.innerHTML = html

}

async function deleteTransaction(id) {

  if (!confirm("Eliminar movimiento?")) return

  await window.api.deleteTransaction(id)

  loadTransactions()

}

function getTransactionsByAccount(accountId) {

  return db.prepare(`
    SELECT 
      t.*,
      c.name as category_name,
      c.color as category_color
    FROM transactions t
    LEFT JOIN categories c
      ON t.category_id = c.id
    WHERE t.account_id = ?
    ORDER BY t.date DESC
  `).all(accountId)

}

function showTransactionForm() {

  document.getElementById("sidePanel").classList.add("open")

  document.getElementById("editId").value = ""
  document.getElementById("editDescription").value = ""
  document.getElementById("editAmount").value = ""
  document.getElementById("editCategory").value = ""
  document.getElementById("editClient").value = ""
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

async function openPanel(encoded) {

  const transaction = JSON.parse(decodeURIComponent(encoded))

  // 🔥 cargar categorías antes de setear valores
  await loadCategories()

  document.getElementById("sidePanel").classList.add("open")

  document.getElementById("editId").value = transaction.id

  document.getElementById("editDescription").value =
    transaction.description || ""

  const amount =
    transaction.debit > 0 ? -transaction.debit :
      transaction.credit > 0 ? transaction.credit :
        0

  document.getElementById("editAmount").value = amount

  // ✅ usar ID real
  document.getElementById("editCategory").value =
    transaction.category_id || ""

  document.getElementById("editClient").value =
    transaction.client || ""

  document.getElementById("editDate").value =
    transaction.date

}

function closePanel() {
  document.getElementById("sidePanel").classList.remove("open");
}

async function loadCategories() {

  const select = document.getElementById("editCategory")

  if (!select) return

  const categories =
    await window.api.getCategories(selectedAccount?.id || null)

  console.log("Categorías cargadas:", categories) // 👈 DEBUG

  select.innerHTML = `<option value="">Sin categoría</option>`

  categories.forEach(c => {
    select.innerHTML += `
      <option value="${c.id}">${c.name}</option>
    `
  })

}

async function saveEdit() {

  const id = document.getElementById("editId").value
  const description = document.getElementById("editDescription").value.trim()
  const amount = parseFloat(document.getElementById("editAmount").value)
  const date = document.getElementById("editDate").value
  const categoryId = document.getElementById("editCategory").value || null


  if (!description || isNaN(amount)) {
    alert("Datos inválidos")
    return
  }

  const debit = amount < 0 ? Math.abs(amount) : 0
  const credit = amount > 0 ? amount : 0

  if (id) {

    // ✏️ EDITAR
    await window.api.updateTransaction(
      id,
      date,
      description,
      debit,
      credit,
      categoryId
    )

  } else {

    // ➕ CREAR
    await window.api.createTransaction(
      selectedAccount.id,
      date,
      description,
      debit,
      credit,
      categoryId,
      null,
      null,
      null,
      categoryId
    )

  }

  closePanel()
  loadTransactions()
}

function showNewAccountForm() {

  loadCategories()

  editingAccountId = null

  document.getElementById("accountForm").style.display = "block"

}

async function saveAccount() {

  const id = document.getElementById("accountId").value
  const name = document.getElementById("name").value
  const bank = document.getElementById("bank").value
  const currency = document.getElementById("currency").value
  const importType = document.getElementById("importType").value

  if (!name) {
    alert("La cuenta necesita nombre")
    return
  }

  if (!importType) {
    alert("Seleccioná un tipo de importador")
    return
  }

  if (id) {

    await window.api.updateAccount(
      id,
      name,
      bank,
      currency,
      importType
    )

  } else {

    await window.api.createAccount(
      name,
      bank,
      currency,
      importType
    )

  }

  document.getElementById("accountId").value = ""
  document.getElementById("name").value = ""
  document.getElementById("bank").value = ""
  document.getElementById("currency").value = ""
  document.getElementById("importType").value = "single_amount"

  document.getElementById("accountForm").style.display = "none"

  loadAccounts()

}

function openMenu(event, account) {

  const menu = document.getElementById("accountMenu")

  menu.style.left = event.pageX + "px"
  menu.style.top = event.pageY + "px"

  menu.innerHTML = `
    <div onclick="editAccount(${account.id})">Editar</div>
    <div onclick="toggleAccount(${account.id}, ${account.active})">
      ${account.active ? "Dar baja" : "Dar alta"}
    </div>
    <div onclick="removeAccount(${account.id})">Eliminar</div>
  `

  menu.style.display = "block"

}

window.onclick = () => {

  const menu = document.getElementById("accountMenu")

  if (menu) menu.style.display = "none"

}

async function toggleAccount(id, active) {

  if (active) {
    await window.api.deactivateAccount(id)
  } else {
    await window.api.activateAccount(id)
  }

  loadAccounts()

}

async function removeAccount(id) {

  if (!confirm("¿Eliminar esta cuenta?")) return

  await window.api.deleteAccount(id)

  loadAccounts()

}

function editAccount(id) {

  const acc = accountsCache.find(a => a.id === id)

  document.getElementById("accountId").value = id
  document.getElementById("name").value = acc.name
  document.getElementById("bank").value = acc.bank
  document.getElementById("currency").value = acc.currency
  document.getElementById("importType").value = acc.import_type || "single_amount"

  showNewAccountForm()

}

async function importFile() {

  if (!selectedAccount) {
    alert("Seleccioná una cuenta primero")
    return
  }

  const filePath = await window.api.openFileDialog()

  if (!filePath) {
    return
  }

  try {

    await window.api.importTransactions(selectedAccount.id, filePath)

    loadTransactions()

  } catch (err) {

    alert("Error al importar archivo:\n" + err.message)

  }

}

/* ============================= */
/* IMPORTER HINTS */
/* ============================= */

const importHints = {

  single_amount:
    "Formato esperado: Fecha | Concepto | Descripción | Monto",

  debit_credit:
    "Formato esperado: Fecha | Débito | Crédito | Saldo",

  amount_balance:
    "Formato esperado: Fecha | Concepto | Importe | Saldo",

  macro_cc:
    "Formato Macro: Fecha | Referencia | Causal | Concepto | Importe | Saldo"

}

function navigate(view) {

  document.querySelectorAll(".view").forEach(v => {
    v.classList.remove("active")
  })

  document.getElementById("view-" + view).classList.add("active")

  document.querySelectorAll(".nav-item").forEach(n => {
    n.classList.remove("active")
  })

  event.target.classList.add("active")

}

document.addEventListener("DOMContentLoaded", () => {

  const importSelect = document.getElementById("importType")
  const hint = document.getElementById("importHint")

  if (!importSelect || !hint) return

  importSelect.addEventListener("change", (e) => {

    const type = e.target.value

    hint.innerText = importHints[type] || ""

  })

})

loadAccounts()
