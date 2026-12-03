// PRJ-2026-108 — confere os KPIs com os dados reais do Supabase usando as MESMAS
// funções do painel (lib/satisfaction.ts). Só leitura. Chave service_role vem do
// ambiente (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY), nunca impressa.
// Uso: npx tsx scripts/prj108/conferir_kpis.ts 2026-12-01 2026-12-31
import { createClient } from "@supabase/supabase-js";
import { clampToCutoff, surveyStats, technicianSatisfaction, whatsappShare } from "../../lib/satisfaction";

const [start = "2026-12-01", end = "2026-12-31"] = process.argv.slice(2);
const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY");
const sb = createClient(url, key, { auth: { persistSession: false } });
const bounds = { startIso: new Date(`${start}T00:00:00-03:00`).toISOString(), endIso: new Date(`${end}T23:59:59.999-03:00`).toISOString() };

(async () => {
  const c = clampToCutoff(bounds);
  if (!c) return console.log({ periodo: [start, end], resultado: "Sem dados no período" });
  const surveys = await sb.from("dashboard_tickets").select("id,name,sat_score,sat_date_begin,sat_date_answered")
    .gte("sat_date_begin", c.startIso).lte("sat_date_begin", c.endIso);
  const tickets = await sb.from("dashboard_tickets").select("id,request_type_id,date_creation")
    .gte("date_creation", bounds.startIso).lte("date_creation", bounds.endIso).limit(1000);
  if (surveys.error || tickets.error) throw surveys.error || tickets.error;
  const ids = surveys.data!.filter((s) => s.sat_score !== null).map((s) => s.id);
  const links = ids.length ? (await sb.from("sync_ticket_technicians").select("ticket_id,technician_id").in("ticket_id", ids)).data ?? [] : [];
  const tids = [...new Set(links.map((l) => l.technician_id))];
  const users = tids.length ? (await sb.from("sync_glpi_users").select("id,name,firstname,realname").in("id", tids)).data ?? [] : [];
  const st = surveyStats(surveys.data!);
  console.log(JSON.stringify({
    periodo: [start, end],
    pesquisa: { enviadas: st.sent, respondidas: st.answered, indice_pct: st.responseRate, media: st.avg, distribuicao_1a5: st.distribution, baixas: st.low.map((l) => l.id) },
    whatsapp: whatsappShare(tickets.data!),
    por_tecnico: technicianSatisfaction(surveys.data!, links, users).map((t) => ({ tecnico: `#${t.id}`, media: t.avg, respostas: t.answered })),
  }, null, 1));
})().catch((e) => { console.error("ERRO", e.message); process.exitCode = 1; });
