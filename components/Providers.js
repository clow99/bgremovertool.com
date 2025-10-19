'use client'
import { SessionProvider } from 'next-auth/react'
import { UploadProvider } from './UploadContext'

export default function Providers({ children }) {
  return (
    <SessionProvider>
      <UploadProvider>{children}</UploadProvider>
    </SessionProvider>
  )
}




