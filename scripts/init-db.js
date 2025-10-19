import fs from 'fs'
import path from 'path'
import mysql from 'mysql2/promise'
import url from 'url'
import dotenv from 'dotenv'

const __dirname = path.dirname(url.fileURLToPath(import.meta.url))

async function main() {
  // Load env from .env.local first (if present), then .env
  dotenv.config({ path: path.join(__dirname, '..', '.env.local'), override: true })
  dotenv.config()
  const schemaPath = path.join(__dirname, '..', 'db', 'schema.sql')
  const sql = fs.readFileSync(schemaPath, 'utf-8')
  let connection
  if (process.env.DATABASE_URL) {
    const u = new URL(process.env.DATABASE_URL)
    if (!u.searchParams.has('multipleStatements')) {
      u.searchParams.set('multipleStatements', 'true')
    }
    connection = await mysql.createConnection(u.toString())
  } else {
    connection = await mysql.createConnection({
      host: process.env.MYSQL_HOST,
      user: process.env.MYSQL_USER,
      password: process.env.MYSQL_PASSWORD,
      database: process.env.MYSQL_DATABASE,
      multipleStatements: true,
    })
  }
  try {
    await connection.query(sql)
    console.log('Database initialized.')
    await ensureUserColumns(connection)
    await migrateCredits(connection)
  } finally {
    await connection.end()
  }
}

async function ensureUserColumns(connection) {
  const [columnRows] = await connection.query(`
    SELECT COLUMN_NAME
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'users'
      AND COLUMN_NAME = 'concurrency_enabled'
    LIMIT 1
  `)

  if (columnRows.length === 0) {
    await connection.query(`
      ALTER TABLE users
      ADD COLUMN concurrency_enabled TINYINT(1) NOT NULL DEFAULT 0
        AFTER image
    `)
    console.log('Added users.concurrency_enabled column.')
  }
}

async function migrateCredits(connection) {
  // Check if legacy users.credits column still exists
  const [columnRows] = await connection.query(`
    SELECT COLUMN_NAME
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'users'
      AND COLUMN_NAME = 'credits'
    LIMIT 1
  `)

  if (columnRows.length > 0) {
    // Ensure the credits table exists before migrating
    await connection.query(`
      CREATE TABLE IF NOT EXISTS credits (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id BIGINT UNSIGNED NOT NULL UNIQUE,
        balance INT NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT fk_credit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `)

    const [insertResult] = await connection.query(`
      INSERT INTO credits (user_id, balance)
      SELECT u.id, u.credits
      FROM users u
      LEFT JOIN credits c ON c.user_id = u.id
      WHERE c.user_id IS NULL
    `)

    if (insertResult.affectedRows > 0) {
      console.log(`Migrated credits for ${insertResult.affectedRows} user(s).`)
    }

    await connection.query('ALTER TABLE users DROP COLUMN credits')
    console.log('Dropped legacy users.credits column.')
    return
  }

  // Backfill any missing credit rows for users created before the credits table existed
  const [missingRows] = await connection.query(`
    SELECT COUNT(*) AS missing
    FROM users u
    LEFT JOIN credits c ON c.user_id = u.id
    WHERE c.user_id IS NULL
  `)

  const missing = missingRows?.[0]?.missing ?? 0
  if (missing > 0) {
    const [backfillResult] = await connection.query(`
      INSERT INTO credits (user_id, balance)
      SELECT u.id, 20
      FROM users u
      LEFT JOIN credits c ON c.user_id = u.id
      WHERE c.user_id IS NULL
    `)
    if (backfillResult.affectedRows > 0) {
      console.log(`Backfilled credits for ${backfillResult.affectedRows} user(s).`)
    }
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})


