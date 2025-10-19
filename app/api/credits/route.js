import pool from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { ensureUserWithLock } from '@/lib/users'

export async function GET() {
	const session = await getServerSession(authOptions)
	if (!session?.user?.email) {
		return Response.json({ credits: 0, authenticated: false, lastRemovalAt: null, concurrencyEnabled: false })
	}

	const conn = await pool.getConnection()
	try {
		await conn.beginTransaction()
		const user = await ensureUserWithLock(conn, session.user)
		let lastRemovalAt = null
		if (user?.id) {
			const [removalRows] = await conn.query('SELECT created_at FROM removals WHERE user_id=? ORDER BY created_at DESC LIMIT 1', [user.id])
			lastRemovalAt = removalRows?.[0]?.created_at || null
		}
		await conn.commit()
		return Response.json({
			authenticated: true,
			credits: Number(user?.credits ?? 0),
			lastRemovalAt: lastRemovalAt ? new Date(lastRemovalAt).toISOString() : null,
			concurrencyEnabled: Boolean(user?.concurrency_enabled)
		})
	} catch (error) {
		try {
			await conn.rollback()
		} catch (rollbackError) {
			console.error('Failed to rollback credits transaction', rollbackError)
		}
		console.error('Failed to load credits', error)
		return new Response(JSON.stringify({ error: 'Unable to load credits' }), { status: 500 })
	} finally {
		conn.release()
	}
}
