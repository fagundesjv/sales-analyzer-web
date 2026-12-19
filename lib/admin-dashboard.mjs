import {dayShort, monthShort} from "./users-rules.mjs";

export const dailyChartData = (daily, bucket) => daily.map(row => ({label:bucket === "month" ? monthShort(row.day) : dayShort(row.day), title:row.day,
  values:{messages:row.messages, conversations:row.conversations, runs:row.completedRuns}}));

export const connectionSlices = overview => [
  {key:"connected",label:"Com WhatsApp conectado",value:overview.connectedCompanies,color:"green"},
  {key:"offline",label:"Sem WhatsApp conectado",value:Math.max(0, overview.totalCompanies - overview.connectedCompanies),color:"gray"},
];

const situations = [
  ["invoiced", "Faturados", "green"], ["trial", "Em teste", "blue"], ["exempt", "Isentos", "teal"],
  ["expired", "Vencidos", "red"], ["paused", "Pausados", "amber"], ["suspended", "Suspensos", "orange"], ["setup", "Em configuração", "gray"],
];
export const portfolioChartData = companies => situations.map(([key, label, color]) => ({label, color, values:{companies:companies.filter(company => company.situation === key).length}}));
