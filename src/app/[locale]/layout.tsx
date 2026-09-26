import type { Metadata, Viewport } from 'next'
import { Syne, DM_Sans, JetBrains_Mono } from 'next/font/google'
import { NextIntlClientProvider } from 'next-intl'
import { getMessages } from 'next-intl/server'
import { Toaster } from 'sonner'
import ErrorBoundary from '@/components/shared/ErrorBoundary'
import CookieConsentBannerClient from '@/components/shared/CookieConsentBannerClient'
import CursorGlow from '@/components/layout/CursorGlow'
import '../globals.css'

const syne = Syne({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
})

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'VEDA — Deviens fluide à l\'oral en 30 jours.',
  description: 'La première app qui grave les langues dans ton cerveau. Guidé par NAMA-Polyglotte : phonétique 3 couches neuro-adaptative, HoloTalk vocal, 50+ langues. Essai 14 jours offert.',
  metadataBase: new URL('https://vidalangue.purama.dev'),
  manifest: '/manifest.json',
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
    shortcut: '/favicon.svg',
  },
  openGraph: {
    title: 'VEDA — Parle une langue en 30 jours.',
    description: 'Phonétique VEDA neuro-adaptative + HoloTalk vocal + NeuroFlow. Essai 14 jours offert.',
    url: 'https://vidalangue.purama.dev',
    siteName: 'VEDA',
    locale: 'fr_FR',
    type: 'website',
    images: [
      {
        url: '/api/og',
        width: 1200,
        height: 630,
        alt: 'VEDA — Parle une langue en 30 jours',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'VEDA — Parle une langue en 30 jours.',
    description: 'Phonétique neuro-adaptée + conversations vocales + impact réel. Essai 14 jours.',
    images: ['/api/og'],
  },
  robots: { index: true, follow: true },
  alternates: {
    canonical: 'https://vidalangue.purama.dev',
  },
}

export const viewport: Viewport = {
  themeColor: '#10b981',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
}

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  const messages = await getMessages({ locale })

  return (
    <html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'} className={`${syne.variable} ${dmSans.variable} ${jetbrainsMono.variable}`}>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('vida-langue-theme');if(t==='light'||t==='dark'){document.documentElement.dataset.theme=t}else{document.documentElement.dataset.theme='dark'}}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-screen bg-[var(--bg-void)] font-[family-name:var(--font-body)] text-[var(--text-primary)] antialiased">
        {/* R6 a11y : lien d'évitement clavier — pattern identique à sthana/soma/nada/vastu/paka/punar
            (`#contenu-principal`, cible = le <main> du route-group actif). */}
        <a
          href="#contenu-principal"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-white focus:shadow-lg"
        >
          Aller au contenu principal
        </a>
        <div className="aurora" />
        <div className="grid-overlay" />
        <div className="noise-overlay" />
        <CursorGlow />
        <NextIntlClientProvider messages={messages} locale={locale}>
          <ErrorBoundary>
            {children}
          </ErrorBoundary>
          <CookieConsentBannerClient />
        </NextIntlClientProvider>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: 'rgba(16,185,129,0.08)',
              backdropFilter: 'blur(20px)',
              border: '1px solid rgba(167,243,208,0.15)',
              color: '#ecfdf5',
            },
          }}
        />
      </body>
    </html>
  )
}
