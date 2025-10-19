import './globals.css'
import Providers from '@/components/Providers'
import { Inter } from 'next/font/google'

const inter = Inter({ subsets: ['latin'] })

export const metadata = {
	title: 'BGRemover — Remove backgrounds from images instantly',
	description: 'Upload any product or portrait photo and get a studio-ready transparent background in seconds with our AI-powered remover.',
	keywords: ['background removal', 'image editing', 'AI', 'BGRemover', 'transparent background'],
	authors: [{ name: 'BGRemover' }]
}

export default function RootLayout({ children }) {
	return (
		<html lang="en" suppressHydrationWarning>
			<body className={inter.className}>
				<Providers>{children}</Providers>
			</body>
		</html>
	)
}
