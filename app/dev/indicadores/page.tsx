import dynamic from "next/dynamic"
import { notFound } from "next/navigation"

// Igual a /dev/quadro: no build de produção o import() some e nada disto entra no bundle.
const IndicadoresDevClient =
    process.env.NODE_ENV === "production"
        ? null
        : dynamic(() => import("./IndicadoresDevClient").then((m) => m.IndicadoresDevClient))

/** Prévia dos KPIs de satisfação e WhatsApp com dados fixos — só em desenvolvimento, sem Supabase. */
export default function IndicadoresDevPage() {
    if (!IndicadoresDevClient) notFound()
    return <IndicadoresDevClient />
}
