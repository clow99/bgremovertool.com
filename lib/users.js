export async function ensureUserWithLock(conn, sessionUser) {
	const email = sessionUser.email
	const name = sessionUser.name || null

	const [rows] = await conn.query('SELECT id, name, concurrency_enabled FROM users WHERE email=? FOR UPDATE', [email])
	let user = rows[0]

	if (!user) {
		const [insertResult] = await conn.query('INSERT INTO users (email, name, concurrency_enabled) VALUES (?, ?, 0)', [email, name])
		const userId = insertResult.insertId
		const [createdRows] = await conn.query('SELECT id, name, concurrency_enabled FROM users WHERE id=? FOR UPDATE', [userId])
		user = createdRows[0]
	} else if (name && user.name !== name) {
		await conn.query('UPDATE users SET name=? WHERE id=?', [name, user.id])
		user.name = name
	}

	const [creditRows] = await conn.query('SELECT balance FROM credits WHERE user_id=? FOR UPDATE', [user.id])
	let balance = creditRows.length > 0 ? Number(creditRows[0].balance) : NaN
	if (!Number.isFinite(balance)) {
		balance = 20
		await conn.query('INSERT INTO credits (user_id, balance) VALUES (?, ?) ON DUPLICATE KEY UPDATE balance = VALUES(balance)', [user.id, balance])
	}

	return { ...user, credits: balance }
}
