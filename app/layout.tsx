import type { Metadata } from "next"
import "./globals.css"
export const metadata: Metadata = {
  title: "Açaí da Hokage • Delivery",
  description: "Prévia privada de pedidos e gestão de delivery.",
  robots: { index:false, follow:false },
  icons:{icon:"/favicon-hokage.png"}
}
export default function Layout({ children }:{ children:React.ReactNode }){
  return <html lang="pt-BR"><body>{children}</body></html>
}
