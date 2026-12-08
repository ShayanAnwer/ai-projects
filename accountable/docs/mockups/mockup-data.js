// Shared sample data and helpers for the three mockups.
// "Today" is Mon 7 Dec 2026. Figures add up, so every mockup shows the same book of business.

const MOCK = {
  today: "Monday 7 December",
  months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  revenueByMonth: [18400, 22000, 15500, 31200, 27800, 36000, 29500, 41200, 38600, 44900, 38000, 48500],
  wonByMonth: [1, 2, 1, 2, 1, 2, 2, 3, 2, 3, 2, 2],
  lostByMonth: [1, 0, 1, 1, 2, 0, 1, 1, 2, 2, 2, 0],

  kpis: [
    { label: "Revenue won this month", value: 48500, money: true, delta: "+28% on November", up: true },
    { label: "Open pipeline", value: 351000, money: true, delta: "15 open deals", up: null },
    { label: "Expected revenue", value: 139700, money: true, delta: "+9% on November", up: true },
    { label: "Deals won this month", value: 2, money: false, delta: "Same as November", up: null },
  ],

  stages: [
    { key: "new", name: "New", color: "#CDD8DB", text: "#073B4C", prob: 10 },
    { key: "qualified", name: "Qualified", color: "#118AB2", text: "#0B6A8A", prob: 25 },
    { key: "proposal", name: "Proposal", color: "#FFC145", text: "#8A5A00", prob: 50 },
    { key: "negotiation", name: "Negotiation", color: "#F78C6B", text: "#073B4C", prob: 75 },
    { key: "won", name: "Won", color: "#06D6A0", text: "#04785A", prob: 100 },
    { key: "lost", name: "Lost", color: "#7D9AA4", text: "#073B4C", prob: 0 },
  ],

  // Value that reached each stage (spec concern 5).
  funnel: [
    { stage: "new", value: 412000 },
    { stage: "qualified", value: 318000 },
    { stage: "proposal", value: 226500 },
    { stage: "negotiation", value: 151000 },
    { stage: "won", value: 86500 },
  ],

  deals: {
    new: [
      { name: "Fleet tracking rollout", org: "Harbor Logistics", value: 24000, close: "28 Feb 2027", who: "JM" },
      { name: "Patient intake portal", org: "Brightside Clinics", value: 18500, close: "15 Jan 2027", who: "PK" },
      { name: "Booking sync", org: "Copperleaf Hotels", value: 12000, close: "3 Mar 2027", who: "AL" },
      { name: "Site reports app", org: "Granite Build", value: 7500, close: "20 Feb 2027", who: "" },
    ],
    qualified: [
      { name: "Annual renewal", org: "Northwind Traders", value: 42000, close: "30 Jan 2027", who: "SR" },
      { name: "Branch analytics", org: "Meridian Bank", value: 36000, close: "12 Feb 2027", who: "DO" },
      { name: "Learning platform", org: "Lakeview Academy", value: 28500, close: "2 Dec 2026", who: "TN", late: true },
      { name: "Point of sale upgrade", org: "Pinecrest Retail", value: 12000, close: "18 Jan 2027", who: "MB" },
    ],
    proposal: [
      { name: "ERP pilot", org: "Acme Manufacturing", value: 54000, close: "20 Dec 2026", who: "RC" },
      { name: "Staff scheduling", org: "Bluewater Health", value: 22000, close: "28 Nov 2026", who: "EV", late: true },
      { name: "Route planning", org: "Summit Freight", value: 14000, close: "22 Jan 2027", who: "KH" },
      { name: "Guest app", org: "Copperleaf Hotels", value: 6000, close: "10 Feb 2027", who: "AL" },
    ],
    negotiation: [
      { name: "Data migration", org: "Northwind Traders", value: 38000, close: "15 Dec 2026", who: "SR" },
      { name: "Compliance reporting", org: "Meridian Bank", value: 27500, close: "1 Dec 2026", who: "DO", late: true },
      { name: "Loyalty programme", org: "Pinecrest Retail", value: 9000, close: "31 Dec 2026", who: "MB" },
    ],
    won: [
      { name: "Support plan", org: "Acme Manufacturing", value: 18000, close: "3 Dec 2026", who: "RC" },
      { name: "Warehouse scanning", org: "Harbor Logistics", value: 30500, close: "1 Dec 2026", who: "JM" },
      { name: "Estimating tool", org: "Granite Build", value: 12000, close: "24 Nov 2026", who: "GW" },
      { name: "Telehealth add-on", org: "Bluewater Health", value: 26000, close: "14 Nov 2026", who: "EV" },
      { name: "Account onboarding", org: "Meridian Bank", value: 9500, close: "21 Oct 2026", who: "DO" },
      { name: "Gift cards", org: "Pinecrest Retail", value: 4000, close: "9 Oct 2026", who: "MB" },
    ],
    lost: [
      { name: "Fuel cards", org: "Summit Freight", value: 8000, close: "19 Nov 2026", who: "KH" },
      { name: "Classroom tablets", org: "Lakeview Academy", value: 15000, close: "4 Nov 2026", who: "TN" },
      { name: "Billing service", org: "Brightside Clinics", value: 11000, close: "22 Oct 2026", who: "PK" },
      { name: "Lobby kiosks", org: "Copperleaf Hotels", value: 5500, close: "8 Oct 2026", who: "AL" },
    ],
  },

  followUps: [
    { group: "Overdue", type: "phone", text: "Call Rachel Chen about pilot scope", for: "ERP pilot", date: "2 Dec" },
    { group: "Overdue", type: "mail", text: "Send revised quote", for: "Staff scheduling", date: "4 Dec" },
    { group: "Overdue", type: "mail", text: "Ask about start date for the platform", for: "Tom Nguyen", date: "5 Dec" },
    { group: "Today", type: "phone", text: "Confirm contract terms", for: "Compliance reporting", date: "7 Dec" },
    { group: "Next 7 days", type: "sticky-note", text: "Prepare demo for the operations team", for: "Fleet tracking rollout", date: "10 Dec" },
    { group: "Next 7 days", type: "mail", text: "Send case study", for: "Priya Kapoor", date: "11 Dec" },
    { group: "Later", type: "phone", text: "Check in after the holidays", for: "Sofia Ruiz", date: "6 Jan" },
    { group: "Later", type: "mail", text: "Renewal reminder", for: "Annual renewal", date: "15 Jan" },
  ],

  recent: [
    { type: "arrow-right-left", text: "Moved from Negotiation to Won", for: "Support plan", when: "2 hours ago" },
    { type: "phone", text: "Call with Daniel Okafor about contract terms", for: "Compliance reporting", when: "3 hours ago" },
    { type: "mail", text: "Sent proposal and pricing", for: "ERP pilot", when: "Yesterday, 16:10" },
    { type: "arrow-right-left", text: "Moved from Qualified to Proposal", for: "Route planning", when: "Yesterday, 11:45" },
    { type: "sticky-note", text: "Wants a phased rollout, two depots first", for: "Jamal Moore", when: "Fri, 15:20" },
    { type: "arrow-right-left", text: "Moved from Negotiation to Won", for: "Warehouse scanning", when: "Tue 1 Dec" },
    { type: "phone", text: "Intro call, interested in analytics", for: "Branch analytics", when: "Mon 30 Nov" },
  ],
};

const stageOf = (key) => MOCK.stages.find((s) => s.key === key);
const usd = (n) => "$" + n.toLocaleString("en-US");
const short = (n) => (n >= 1000 ? "$" + Math.round(n / 1000) + "k" : "$" + n);
const sum = (arr) => arr.reduce((a, d) => a + d.value, 0);
const expected = (key) => sum(MOCK.deals[key]) * stageOf(key).prob / 100;
const icon = (name, size = 16) => `<i data-lucide="${name}" style="width:${size}px;height:${size}px"></i>`;

// Smooth-ish line path through points.
function linePath(pts) {
  return pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
}

// Revenue line chart as an SVG string. o: {w, h, pad, grid, area, dots, labelLast, stroke}
function revenueSVG(o) {
  const { w, h } = o;
  const pad = o.pad || { l: 56, r: 16, t: 16, b: 28 };
  const max = 60000;
  const xs = (i) => pad.l + (i * (w - pad.l - pad.r)) / 11;
  const ys = (v) => pad.t + (1 - v / max) * (h - pad.t - pad.b);
  const pts = MOCK.revenueByMonth.map((v, i) => [xs(i), ys(v)]);
  const id = "g" + Math.random().toString(36).slice(2, 7);
  let s = `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Revenue won by month, last 12 months">`;
  s += `<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#06D6A0" stop-opacity=".32"/><stop offset="1" stop-color="#06D6A0" stop-opacity="0"/></linearGradient></defs>`;
  if (o.grid !== false) {
    [0, 20000, 40000, 60000].forEach((v) => {
      s += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${ys(v)}" y2="${ys(v)}" stroke="#E3EAEC" stroke-width="1"/>`;
      s += `<text x="${pad.l - 10}" y="${ys(v) + 4}" text-anchor="end" class="axis">${short(v)}</text>`;
    });
  }
  MOCK.months.forEach((m, i) => (s += `<text x="${xs(i)}" y="${h - 6}" text-anchor="middle" class="axis">${m}</text>`));
  if (o.area !== false) s += `<path d="${linePath(pts)} L${xs(11)} ${ys(0)} L${xs(0)} ${ys(0)} Z" fill="url(#${id})"/>`;
  s += `<path d="${linePath(pts)}" fill="none" stroke="${o.stroke || "#06D6A0"}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;
  if (o.dots) pts.forEach((p) => (s += `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="#fff" stroke="#04785A" stroke-width="2"/>`));
  const last = pts[11];
  s += `<circle cx="${last[0]}" cy="${last[1]}" r="6" fill="#06D6A0" stroke="#fff" stroke-width="3"/>`;
  if (o.labelLast) s += `<g transform="translate(${last[0] - 118},${last[1] - 44})"><rect width="112" height="30" rx="8" fill="#073B4C"/><text x="56" y="20" text-anchor="middle" class="tip">$48,500 USD</text></g>`;
  return s + "</svg>";
}

// Grouped won/lost bars as an SVG string. o: {w, h, months}
function wonLostSVG(o) {
  const { w, h } = o;
  const n = o.months || 12;
  const pad = { l: 28, r: 8, t: 12, b: 28 };
  const max = 4;
  const won = MOCK.wonByMonth.slice(-n), lost = MOCK.lostByMonth.slice(-n), months = MOCK.months.slice(-n);
  const slot = (w - pad.l - pad.r) / n;
  const bw = Math.min(14, slot * 0.32);
  const ys = (v) => pad.t + (1 - v / max) * (h - pad.t - pad.b);
  let s = `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Deals won and lost by month">`;
  [0, 2, 4].forEach((v) => {
    s += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${ys(v)}" y2="${ys(v)}" stroke="#E3EAEC"/>`;
    s += `<text x="${pad.l - 8}" y="${ys(v) + 4}" text-anchor="end" class="axis">${v}</text>`;
  });
  months.forEach((m, i) => {
    const cx = pad.l + slot * i + slot / 2;
    const bar = (v, x, c) => v ? `<rect x="${x}" y="${ys(v)}" width="${bw}" height="${ys(0) - ys(v)}" rx="3" fill="${c}"/>` : "";
    s += bar(won[i], cx - bw - 1.5, "#06D6A0") + bar(lost[i], cx + 1.5, "#7D9AA4");
    s += `<text x="${cx}" y="${h - 6}" text-anchor="middle" class="axis">${m}</text>`;
  });
  return s + "</svg>";
}
