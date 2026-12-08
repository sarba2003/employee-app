require('dotenv').config()
const express = require('express')
const path = require('path')
const { createClient } = require('@supabase/supabase-js')

const { SUPABASE_URL, SUPABASE_ANON_KEY, PORT = 3000 } = process.env
const app = express()
app.use(express.json())
app.use(express.static(path.join(__dirname, 'public')))

// The anon key is public by design; the frontend needs it for login
app.get('/api/config', (req, res) => {
  res.json({ supabaseUrl: SUPABASE_URL, supabaseAnonKey: SUPABASE_ANON_KEY })
})

// Verify the user's token, then make a Supabase client that acts as that user
async function requireAuth(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '')
  if (!token) return res.status(401).json({ error: 'Unauthorized' })

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await supabase.auth.getUser(token)
  if (error || !data.user) return res.status(401).json({ error: 'Invalid session' })

  req.supabase = supabase
  next()
}

// Only allow known columns
function pick(body) {
  const { name, email, phone, department, position, salary, joining_date } = body
  return {
    name, email,
    phone: phone || null,
    department: department || null,
    position: position || null,
    salary: salary === '' || salary == null ? null : Number(salary),
    joining_date: joining_date || null,
  }
}

// List + search
// List + search + pagination
app.get('/api/employees', requireAuth, async (req, res) => {
  const q = String(req.query.q || '').replace(/[,%()]/g, '')
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100)
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1)
  const from = (page - 1) * limit
  const to = from + limit - 1

  let query = req.supabase
    .from('employees')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .order('id', { ascending: true }) // tie-breaker so pages never overlap
    .range(from, to)

  if (q) {
    query = query.or(
      `name.ilike.%${q}%,email.ilike.%${q}%,department.ilike.%${q}%,position.ilike.%${q}%`
    )
  }

  const { data, error, count } = await query
  if (error) return res.status(400).json({ error: error.message })
  res.json({ data, total: count ?? 0, page, limit })
})

// Add
app.post('/api/employees', requireAuth, async (req, res) => {
  const { data, error } = await req.supabase
    .from('employees').insert(pick(req.body)).select().single()
  if (error) return res.status(400).json({ error: error.message })
  res.status(201).json(data)
})

// Edit
app.put('/api/employees/:id', requireAuth, async (req, res) => {
  const { data, error } = await req.supabase
    .from('employees').update(pick(req.body)).eq('id', req.params.id).select().single()
  if (error) return res.status(400).json({ error: error.message })
  res.json(data)
})

// Delete
app.delete('/api/employees/:id', requireAuth, async (req, res) => {
  const { error } = await req.supabase.from('employees').delete().eq('id', req.params.id)
  if (error) return res.status(400).json({ error: error.message })
  res.json({ success: true })
})

app.listen(PORT, () => console.log(`Running at http://localhost:${PORT}`))