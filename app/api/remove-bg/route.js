import { removeBackground as processBackgroundRemoval } from '@/lib/backgroundRemoval'
import pool from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { ensureUserWithLock } from '@/lib/users'

export const runtime = 'nodejs'

export async function POST(request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.email) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const quality = searchParams.get('quality') === 'full' ? 'full' : 'preview'
  const backgroundChoice = searchParams.get('background') === 'white' ? 'white' : 'transparent'
  const formatChoice = searchParams.get('format') === 'jpg' ? 'jpg' : 'png'

  const formData = await request.formData()
  const file = formData.get('file')
  if (!(file instanceof Blob)) {
    return new Response(JSON.stringify({ error: 'No file uploaded' }), { status: 400 })
  }

  let userRow
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
  userRow = await ensureUserWithLock(conn, session.user)

    if (!userRow) {
      await conn.rollback()
      return new Response(JSON.stringify({ error: 'Unable to load user account' }), { status: 500 })
    }

    if (userRow.credits <= 0) {
      await conn.rollback()
      return new Response(JSON.stringify({ error: 'Out of credits' }), {
        status: 402,
        headers: { 'X-Credits-Remaining': '0' }
      })
    }

    await conn.commit()
  } catch (error) {
    try { await conn.rollback() } catch {}
    return new Response(JSON.stringify({ error: 'DB error: ' + error.message }), { status: 500 })
  } finally {
    conn.release()
  }

  const inputArrayBuffer = await file.arrayBuffer()
  const inputBuffer = Buffer.from(inputArrayBuffer)

  let finalBuffer
  let finalContentType
  try {
    const result = await processBackgroundRemoval(inputBuffer, {
      background: backgroundChoice,
      format: formatChoice,
      quality,
      model: quality === 'preview' ? 'small' : 'medium'
    })
    finalBuffer = result.buffer
    finalContentType = result.contentType
  } catch (error) {
    return new Response(JSON.stringify({ error: 'Processing error: ' + error.message }), { status: 500 })
  }

  const conn2 = await pool.getConnection()
  let remainingCredits = userRow.credits
  try {
    await conn2.beginTransaction()
    const [updateResult] = await conn2.query('UPDATE credits SET balance = balance - 1 WHERE user_id=? AND balance > 0', [userRow.id])
    if (updateResult.affectedRows === 0) {
      await conn2.rollback()
      return new Response(JSON.stringify({ error: 'Out of credits' }), {
        status: 402,
        headers: { 'X-Credits-Remaining': '0' }
      })
    }

  const [creditRows] = await conn2.query('SELECT balance FROM credits WHERE user_id=?', [userRow.id])
  remainingCredits = Number(creditRows?.[0]?.balance ?? 0)

    await conn2.query('INSERT INTO removals (user_id, input_size, output_size) VALUES (?, ?, ?)', [userRow.id, inputBuffer.length, finalBuffer.length])
    await conn2.commit()
  } catch (error) {
    try { await conn2.rollback() } catch {}
    return new Response(JSON.stringify({ error: 'DB error: ' + error.message }), { status: 500 })
  } finally {
    conn2.release()
  }

  const headers = {
    'Content-Type': finalContentType,
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'X-Credits-Remaining': String(Math.max(0, Number(remainingCredits ?? 0)))
  }

  if (quality === 'full') {
    const extension = formatChoice === 'jpg' ? 'jpg' : 'png'
    headers['Content-Disposition'] = `attachment; filename="bgremover-full.${extension}"`
  }

  return new Response(finalBuffer, {
    status: 200,
    headers
  })
}


