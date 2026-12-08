let sb
let employees = []
let editingId = null
let page = 1
let limit = 10
let total = 0
const $ = (id) => document.getElementById(id)
const fields = ['name', 'email', 'phone', 'department', 'position', 'salary', 'joining_date']

// Call the Express API with the logged-in user's token
async function api(url, options = {}) {
  const { data: { session } } = await sb.auth.getSession()
  if (!session) {
    toast('warning', 'Your session expired. Please log in again.')
    setTimeout(() => (location.href = '/login.html'), 1200)
    throw new Error('Not logged in')
  }
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.error || 'Request failed')
  return body
}

async function load() {
  $('tbody').innerHTML =
    '<tr><td colspan="6" class="px-4 py-10 text-center text-emerald-500">Loading...</td></tr>'
  try {
    const params = new URLSearchParams({ q: $('search').value, page, limit })
    const res = await api(`/api/employees?${params}`)
    employees = res.data
    total = res.total
    render()
  } catch (err) {
    // Page number beyond the last page (e.g. after deletes): go back to page 1
    if (/range/i.test(err.message) && page > 1) { page = 1; return load() }
    $('tbody').innerHTML = ''
    $('pagination').innerHTML = ''
    toast('error', friendlyError(err))
  }
}

function fmtDate(d) {
  if (!d) return '<span class="text-gray-300">—</span>'
  const dt = new Date(d + 'T00:00:00')
  return escapeHtml(dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }))
}
const dash = (v) => (v ? escapeHtml(v) : '<span class="text-gray-300">—</span>')

function render() {
  $('count').textContent = `${total} employee${total === 1 ? '' : 's'}`
  const tbody = $('tbody')
  if (employees.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="px-4 py-12 text-center text-gray-400">
      <div class="text-4xl mb-2">📭</div>No employees found</td></tr>`
    renderPagination()
    return
  }
  tbody.innerHTML = employees.map((e, i) => `
    <tr class="table-row row-in border-t border-emerald-50" style="animation-delay:${Math.min(i, 15) * 40}ms">
      <td class="px-4 py-3">
        <div class="flex items-center gap-3">
          <div class="avatar">${escapeHtml((e.name || '?').trim().charAt(0).toUpperCase())}</div>
          <div>
            <div class="font-medium">${escapeHtml(e.name)}</div>
            <div class="text-xs text-gray-500">${escapeHtml(e.email)}</div>
          </div>
        </div>
      </td>
      <td class="px-4 py-3 whitespace-nowrap">${dash(e.phone)}</td>
      <td class="px-4 py-3">
        <div>${dash(e.department)}</div>
        <div class="text-xs text-gray-500">${e.position ? escapeHtml(e.position) : ''}</div>
      </td>
      <td class="px-4 py-3 whitespace-nowrap">${e.salary != null ? '₹' + Number(e.salary).toLocaleString('en-IN') : '<span class="text-gray-300">—</span>'}</td>
      <td class="px-4 py-3 whitespace-nowrap">${fmtDate(e.joining_date)}</td>
      <td class="px-4 py-3 space-x-3 whitespace-nowrap">
        <button data-edit="${escapeHtml(e.id)}" class="text-emerald-600 font-medium hover:underline">Edit</button>
        <button data-del="${escapeHtml(e.id)}" class="text-rose-500 font-medium hover:underline">Delete</button>
      </td>
    </tr>`).join('')
  renderPagination()
}

// ---------- Pagination ----------
function pageList(current, totalPages) {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1)
  const pages = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(totalPages - 1, current + 1)
  if (start > 2) pages.push('...')
  for (let i = start; i <= end; i++) pages.push(i)
  if (end < totalPages - 1) pages.push('...')
  pages.push(totalPages)
  return pages
}

function renderPagination() {
  const box = $('pagination')
  if (total === 0) { box.innerHTML = ''; return }

  const totalPages = Math.max(1, Math.ceil(total / limit))
  const from = (page - 1) * limit + 1
  const to = Math.min(page * limit, total)

  const numbers = pageList(page, totalPages).map((p) =>
    p === '...'
      ? '<span class="page-dots">…</span>'
      : `<button class="page-btn ${p === page ? 'active' : ''}" data-page="${p}">${p}</button>`
  ).join('')

  box.innerHTML = `
    <div class="flex items-center gap-3 text-sm text-gray-500">
      <span>Showing <b class="text-gray-700">${from}–${to}</b> of <b class="text-gray-700">${total}</b></span>
      <label class="flex items-center gap-2">Rows
        <select id="pageSize" class="page-size">
          ${[5, 10, 20, 50].map((n) => `<option value="${n}" ${n === limit ? 'selected' : ''}>${n}</option>`).join('')}
        </select>
      </label>
    </div>
    <div class="flex items-center gap-1.5 flex-wrap">
      <button class="page-btn" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>← Prev</button>
      ${numbers}
      <button class="page-btn" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''}>Next →</button>
    </div>`
}

$('pagination').onclick = (e) => {
  const btn = e.target.closest('[data-page]')
  if (!btn || btn.disabled) return
  const p = Number(btn.dataset.page)
  if (p === page) return
  page = p
  load()
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

$('pagination').onchange = (e) => {
  if (e.target.id === 'pageSize') {
    limit = Number(e.target.value)
    page = 1
    load()
  }
}

// ---------- Add / Edit modal ----------
function openForm(emp) {
  editingId = emp ? emp.id : null
  fields.forEach((f) => ($(f).value = emp?.[f] ?? ''))
  $('formTitle').textContent = emp ? 'Edit Employee' : 'Add Employee'
  $('saveBtn').textContent = emp ? 'Update' : 'Save'
  $('formModal').classList.remove('hidden')
  setTimeout(() => $('name').focus(), 50)
}

function closeForm() {
  editingId = null
  $('empForm').reset()
  $('formModal').classList.add('hidden')
}

$('addBtn').onclick = () => openForm(null)
$('cancelBtn').onclick = closeForm
$('formModal').onclick = (e) => { if (e.target === $('formModal')) closeForm() }
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('formModal').classList.contains('hidden')) closeForm()
})

$('empForm').onsubmit = async (e) => {
  e.preventDefault()
  const payload = {}
  fields.forEach((f) => (payload[f] = $(f).value.trim()))

  if (!payload.name) return toast('warning', 'Please enter the employee name.')
  if (!payload.email) return toast('warning', 'Please enter the employee email.')
  if (!/^\S+@\S+\.\S+$/.test(payload.email)) return toast('warning', 'Please enter a valid email address.')

  const wasEditing = !!editingId
  const btn = $('saveBtn')
  setLoading(btn, true, wasEditing ? 'Updating...' : 'Saving...')
  try {
    await api(wasEditing ? `/api/employees/${editingId}` : '/api/employees', {
      method: wasEditing ? 'PUT' : 'POST',
      body: JSON.stringify(payload),
    })
    setLoading(btn, false)
    closeForm()
    if (!wasEditing) page = 1 // newest employees are listed first
    toast('success', wasEditing ? 'Employee updated successfully ✨' : 'Employee added successfully 🎉')
    load()
  } catch (err) {
    setLoading(btn, false)
    toast('error', friendlyError(err))
  }
}

// ---------- Edit / Delete buttons ----------
$('tbody').onclick = async (e) => {
  const editId = e.target.dataset.edit
  const delId = e.target.dataset.del
  if (editId) openForm(employees.find((x) => x.id === editId))
  if (delId) {
    const emp = employees.find((x) => x.id === delId)
    const ok = await confirmDialog(
      'Delete employee?',
      `${emp?.name || 'This employee'} will be removed permanently. This cannot be undone.`,
      'Delete',
      'danger'
    )
    if (!ok) return
    try {
      await api(`/api/employees/${delId}`, { method: 'DELETE' })
      toast('success', 'Employee deleted.')
      // Deleted the only row on this page? Step back one page.
      if (employees.length === 1 && page > 1) page--
      load()
    } catch (err) {
      toast('error', friendlyError(err))
    }
  }
}

// ---------- Search (resets to page 1) ----------
let timer
$('search').oninput = () => {
  clearTimeout(timer)
  timer = setTimeout(() => { page = 1; load() }, 300)
}

// ---------- Logout with confirmation ----------
$('logoutBtn').onclick = async () => {
  const ok = await confirmDialog('Log out?', 'You will need to sign in again to access the employee data.', 'Logout', 'info')
  if (!ok) return
  await sb.auth.signOut()
  toast('info', 'Logged out successfully. See you soon! 👋', 1500)
  setTimeout(() => (location.href = '/login.html'), 1200)
}

;(async () => {
  try {
    sb = await getSupabase()
    const { data: { session } } = await sb.auth.getSession()
    if (!session) return (location.href = '/login.html')
    $('userEmail').textContent = `Signed in as ${session.user.email}`
    toast('success', 'Welcome back! 👋', 2500)
    load()
  } catch (err) {
    toast('error', friendlyError(err))
  }
})()