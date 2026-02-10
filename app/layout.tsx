import React from "react"
import type { Metadata } from 'next'
import { Public_Sans } from 'next/font/google'

import './globals.css'

const publicSans = Public_Sans({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Biometric Voting System',
  description: 'Secure biometric voting with face recognition and fingerprint scanning',
  generator: 'v0.app',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className={`${publicSans.className} antialiased bg-background-light dark:bg-background-dark text-gray-700 dark:text-gray-200`}>
        {children}
      </body>
    </html>
  )
}
