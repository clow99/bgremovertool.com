import pool from "./db";

export async function getUserById(userId) {
  const conn = await pool.getConnection();
  try {
    const [userRows] = await conn.query(
      "SELECT id, email, name, created_at, concurrency_enabled FROM users WHERE id = ?",
      [userId]
    );

    if (userRows.length === 0) {
      return null;
    }

    const user = userRows[0];

    const [creditRows] = await conn.query(
      "SELECT balance FROM credits WHERE user_id = ?",
      [userId]
    );

    const credits = creditRows.length > 0 ? Number(creditRows[0].balance) : 0;

    // Get the last removal timestamp
    const [removalRows] = await conn.query(
      "SELECT created_at FROM removals WHERE user_id = ? ORDER BY created_at DESC LIMIT 1",
      [userId]
    );

    const lastRemovalAt =
      removalRows.length > 0 ? removalRows[0].created_at : null;

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      createdAt: user.created_at,
      lastRemovalAt,
      concurrencyEnabled: Boolean(user.concurrency_enabled),
      credits,
    };
  } finally {
    conn.release();
  }
}

export async function ensureUserWithLock(conn, sessionUser) {
  const email = sessionUser.email;
  const name = sessionUser.name || null;

  const [rows] = await conn.query(
    "SELECT id, name, concurrency_enabled FROM users WHERE email=? FOR UPDATE",
    [email]
  );
  let user = rows[0];

  if (!user) {
    const [insertResult] = await conn.query(
      "INSERT INTO users (email, name, concurrency_enabled) VALUES (?, ?, 0)",
      [email, name]
    );
    const userId = insertResult.insertId;
    const [createdRows] = await conn.query(
      "SELECT id, name, concurrency_enabled FROM users WHERE id=? FOR UPDATE",
      [userId]
    );
    user = createdRows[0];
  } else if (name && user.name !== name) {
    await conn.query("UPDATE users SET name=? WHERE id=?", [name, user.id]);
    user.name = name;
  }

  const [creditRows] = await conn.query(
    "SELECT balance FROM credits WHERE user_id=? FOR UPDATE",
    [user.id]
  );
  let balance = creditRows.length > 0 ? Number(creditRows[0].balance) : NaN;
  if (!Number.isFinite(balance)) {
    balance = 20;
    await conn.query(
      "INSERT INTO credits (user_id, balance) VALUES (?, ?) ON DUPLICATE KEY UPDATE balance = VALUES(balance)",
      [user.id, balance]
    );
  }

  return { ...user, credits: balance };
}
