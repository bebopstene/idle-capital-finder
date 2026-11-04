import type { Metadata } from "next"
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google"
import "./globals.css"

const sans = IBM_Plex_Sans({ variable: "--font-plex-sans", subsets: ["latin"], weight: ["400", "500", "600"] })
const mono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"] })

export const metadata: Metadata = {
  title: "Idle Capital Finder",
  description: "Incolla fino a 5 indirizzi EVM: vedi tutto il capitale, quanto ne sta fermo e dove potrebbe rendere, con il rischio spiegato.",
}

// Dark di default; la scelta dell'utente viene applicata prima del primo paint.
const themeScript = `try{var t=localStorage.getItem("icf:theme");document.documentElement.classList.toggle("dark",t!=="light")}catch(e){}`

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="it" className={`dark ${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen">{children}</body>
    </html>
  )
}
