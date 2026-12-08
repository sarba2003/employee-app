async function getSupabase() {
  const cfg = await (await fetch('/api/config')).json()
  return window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey)
}

function escapeHtml(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ))
}

// ---------- Toast ----------
function toast(type, message, duration = 3500) {
  let box = document.getElementById('toasts')
  if (!box) {
    box = document.createElement('div')
    box.id = 'toasts'
    box.className = 'toast-container'
    document.body.appendChild(box)
  }
  const icons = { success: '✓', error: '✕', info: 'i', warning: '!' }
  const el = document.createElement('div')
  el.className = `toast toast-${type}`
  el.style.setProperty('--d', duration + 'ms')
  el.innerHTML = `
    <span class="toast-icon">${icons[type] || 'i'}</span>
    <span class="toast-msg">${escapeHtml(message)}</span>
    <div class="toast-bar"></div>`
  box.appendChild(el)

  const close = () => {
    if (el.classList.contains('hide')) return
    el.classList.add('hide')
    setTimeout(() => el.remove(), 300)
  }
  el.onclick = close
  setTimeout(close, duration)
}

// ---------- Friendly error messages ----------
function friendlyError(err) {
  const m = String((err && err.message) || err || '').toLowerCase()
  if (m.includes('invalid login credentials')) return 'Incorrect email or password.'
  if (m.includes('email not confirmed')) return 'Please confirm your email first. Check your inbox.'
  if (m.includes('already registered') || m.includes('already been registered'))
    return 'This email is already registered. Try logging in.'
  if (m.includes('at least 6 characters')) return 'Password must be at least 6 characters.'
  if (m.includes('valid email') || m.includes('invalid email')) return 'Please enter a valid email address.'
  if (m.includes('rate limit') || m.includes('too many'))
    return 'Too many attempts. Please wait a bit and try again.'
  if (m.includes('failed to fetch') || m.includes('networkerror'))
    return 'Network problem. Check your connection and try again.'
  if (m.includes('duplicate key') || m.includes('employees_email_key'))
    return 'An employee with this email already exists.'
  if (m.includes('permission denied')) return 'You do not have permission to do that.'
  if (m.includes('jwt') || m.includes('invalid session')) return 'Your session expired. Please log in again.'
  return (err && err.message) || 'Something went wrong. Please try again.'
}

// ---------- Button loading state ----------
function setLoading(btn, loading, text) {
  if (loading) {
    btn.dataset.label = btn.textContent
    btn.disabled = true
    btn.innerHTML = `<span class="spinner"></span><span>${escapeHtml(text || 'Please wait...')}</span>`
  } else {
    btn.disabled = false
    btn.textContent = btn.dataset.label || btn.textContent
  }
}

// ---------- Confirm dialog (returns a Promise<boolean>) ----------
function confirmDialog(title, message, okText = 'Confirm', type = 'danger') {
  const cfg = type === 'danger'
    ? { icon: '🗑️', ring: 'bg-red-50 text-red-500', btn: 'btn-danger' }
    : { icon: '👋', ring: 'bg-emerald-50 text-emerald-600', btn: 'btn-primary' }

  return new Promise((resolve) => {
    const overlay = document.createElement('div')
    overlay.className = 'overlay'
    overlay.innerHTML = `
      <div class="card pop-in p-6 w-full max-w-sm text-center">
        <div class="mx-auto mb-3 w-12 h-12 rounded-full ${cfg.ring} grid place-items-center text-xl">${cfg.icon}</div>
        <h3 class="text-lg font-semibold mb-1">${escapeHtml(title)}</h3>
        <p class="text-sm text-gray-500 mb-5">${escapeHtml(message)}</p>
        <div class="flex gap-3 justify-center">
          <button class="btn btn-soft" data-no>Cancel</button>
          <button class="btn ${cfg.btn}" data-yes>${escapeHtml(okText)}</button>
        </div>
      </div>`

    const onKey = (e) => { if (e.key === 'Escape') done(false) }
    const done = (val) => {
      document.removeEventListener('keydown', onKey)
      overlay.remove()
      resolve(val)
    }
    overlay.querySelector('[data-no]').onclick = () => done(false)
    overlay.querySelector('[data-yes]').onclick = () => done(true)
    overlay.onclick = (e) => { if (e.target === overlay) done(false) }
    document.addEventListener('keydown', onKey)
    document.body.appendChild(overlay)
    overlay.querySelector('[data-yes]').focus()
  })
}