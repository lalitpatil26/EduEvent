import 'dotenv/config'
import { supabaseAdmin } from './src/lib/supabase.js'
import { query } from './src/lib/db.js'

async function benchmark() {
  console.log('--- Signing in as organizer (Shivani) ---')
  // We can sign in or get a token from supabase
  const { data, error } = await supabaseAdmin.auth.signInWithPassword({
    email: 'saransh2624@gmail.com',
    password: 'password123' // let's check or generate session
  })

  let token = data?.session?.access_token

  if (!token) {
    console.log('Sign in failed, generating link or session for organizer:')
    const linkRes = await supabaseAdmin.auth.admin.generateLink({
      type: 'magiclink',
      email: 'saransh2624@gmail.com'
    })
    console.log('Link data:', linkRes.data?.user?.id)
    // Supabase admin can create a custom session or token, or let's inspect auth.users
    const authUsers = await query("SELECT id, email FROM auth.users WHERE email = 'saransh2624@gmail.com'")
    console.log('Auth user in DB:', authUsers.rows)
  }
}
benchmark().catch(console.error)
