/**
 * @file db.js
 * PostgreSQL connection pool and query helpers using node-postgres.
 * Used by all server routes and middleware to query database tables.
 */

import pg from 'pg'

const { Pool } = pg

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: (process.env.DATABASE_URL?.includes('supabase.co') || process.env.NODE_ENV === 'production')
    ? { rejectUnauthorized: false }
    : false,
  max: 10,
  idleTimeoutMillis: 60000,
  connectionTimeoutMillis: 15000,
})

pool.on('error', (err) => {
  console.error('[DB] Unexpected pool error:', err.message)
})

/**
 * Executes a SQL query against the connection pool.
 * @param {string} text - SQL query string
 * @param {any[]} [params] - Parameterized values
 * @returns {Promise<import('pg').QueryResult>}
 */
export async function query(text, params) {
  const start = Date.now()
  try {
    const res = await pool.query(text, params)
    const duration = Date.now() - start
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[DB] ${duration}ms | ${text.slice(0, 60)}`)
    }
    return res
  } catch (err) {
    console.error('[DB] Query error:', err.message, '\nQuery:', text)
    throw err
  }
}

/**
 * Acquires a client connection from the pool for transactions.
 * @returns {Promise<import('pg').PoolClient>}
 */
export async function getClient() {
  return pool.connect()
}

export default pool
