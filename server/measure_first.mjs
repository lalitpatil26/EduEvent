import 'dotenv/config'
import { query } from './src/lib/db.js'

async function inspect() {
  console.log('--- 1. DATABASE & SERVER LOCATION ---')
  console.log('DATABASE_URL host:', process.env.DATABASE_URL.split('@')[1].split('/')[0])
  console.log('SUPABASE_URL:', process.env.SUPABASE_URL)

  console.log('--- 2. INDEXES ---')
  const idx = await query(`
    SELECT tablename, indexname, indexdef 
    FROM pg_indexes 
    WHERE schemaname = 'public' 
      AND tablename IN ('events', 'notifications', 'registrations', 'users')
    ORDER BY tablename, indexname
  `)
  console.table(idx.rows.map(r => ({ table: r.tablename, index: r.indexname })))

  console.log('--- 3. RLS POLICIES ---')
  const rls = await query(`
    SELECT tablename, policyname, cmd, qual, with_check 
    FROM pg_policies 
    WHERE schemaname = 'public' 
      AND tablename IN ('events', 'notifications', 'registrations', 'users')
  `)
  console.table(rls.rows)

  console.log('--- 4. EXPLAIN ANALYZE INSERT ON EVENTS ---')
  // Run explain analyze in rollback transaction
  const client = await (await import('./src/lib/db.js')).getClient()
  try {
    await client.query('BEGIN')
    const explain = await client.query(`
      EXPLAIN (ANALYZE, BUFFERS)
      INSERT INTO public.events 
        (title, description, category, organizer_id, venue_name, start_time, end_time, capacity, status, price, is_free)
      VALUES 
        ('Timing Test Event', 'Test description', 'hackathon', '40951238-ad32-48dd-97df-b4cc22c73025', 'Campus Hall', NOW() + INTERVAL '1 day', NOW() + INTERVAL '2 days', 100, 'pending', 0, true)
      RETURNING id
    `)
    console.log('Insert Explain Analyze:')
    console.log(explain.rows.map(r => r['QUERY PLAN']).join('\n'))
    await client.query('ROLLBACK')
  } finally {
    client.release()
  }

  process.exit(0)
}

inspect()
