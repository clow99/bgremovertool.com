import Google from 'next-auth/providers/google'
import pool from '@/lib/db'

export const authOptions = {
  providers: [
    (Google.default ?? Google)({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    })
  ],
  session: { strategy: 'jwt' },
  callbacks: {
    async jwt({ token, account, profile }) {
      if (account && profile) {
        const email = profile.email
        // Ensure user exists and upsert
        await pool.query(
          'INSERT INTO users (email, name, concurrency_enabled) VALUES (?, ?, 0) ON DUPLICATE KEY UPDATE name=VALUES(name);',
          [email, profile.name || null]
        )
        const [userRows] = await pool.query('SELECT id FROM users WHERE email=? LIMIT 1;', [email])
        const user = userRows[0]
        if (user) {
          const [creditRows] = await pool.query('SELECT balance FROM credits WHERE user_id=? LIMIT 1;', [user.id])
          let balance = creditRows?.[0]?.balance
          if (!Number.isFinite(Number(balance))) {
            balance = 20
            await pool.query(
              'INSERT INTO credits (user_id, balance) VALUES (?, ?) ON DUPLICATE KEY UPDATE balance = VALUES(balance);',
              [user.id, balance]
            )
          } else {
            balance = Number(balance)
          }
          token.userId = user.id
          token.credits = balance
        }
      }
      return token
    },
    async session({ session, token }) {
      if (session?.user) {
        session.user.id = token.userId
        session.user.credits = token.credits
      }
      return session
    }
  },
  pages: {},
  secret: process.env.NEXTAUTH_SECRET,
}


