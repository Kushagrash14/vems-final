import { useCallback, useEffect, useState } from "react";
import { Spin, Select, message, Dropdown, Avatar, Typography } from "antd";
import { UserOutlined, LogoutOutlined, DownOutlined } from "@ant-design/icons";
import api from "../../../../../services/API/Api/api";
import { useDashboard } from "../../../../Global/Dashboard-Context/DashboardProvider";

const { Text } = Typography;
const REFRESH_MS = 30_000;

const headingStyle = { fontSize: 15, fontWeight: 700, color: "#0f172a", letterSpacing: "-0.02em", lineHeight: 1.15 };

function formatClock(ms) {
  const totalMin = Math.max(0, Math.floor(Math.abs(ms || 0) / 60000));
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  const clock = `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
  return days > 0 ? `${days}d ${clock}` : clock;
}

const LOCATION_OPTIONS = [
  { value: "SUPA", label: "Supa" },
  { value: "BHIWADI", label: "Bhiwadi" },
  { value: "KAROLI", label: "Karoli" },
];

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const d = now.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const t = now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
  return `${d}  |  ${t}`;
}

function Icon({ d, color = "#2563eb", size = 18 }) {
  const paths = Array.isArray(d) ? d : [d];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {paths.map((p) => <path key={p} d={p} />)}
    </svg>
  );
}

const ICONS = {
  truck: "M3 7h11v8H3zM14 10h4l3 3v2h-7zM7 18a2 2 0 1 0 0.01 0M18 18a2 2 0 1 0 0.01 0",
  plant: "M4 20V10l6-4 6 4v10M9 20v-5h4v5",
  wait: "M12 8v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18",
  alert: "M12 9v4M12 17h.01M10.3 4.3 2.8 18a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0z",
  people: "M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  gps: ["M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z", "M12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z"],
};

function Card({ children, style, accent }) {
  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid #e6ebf2",
        borderRadius: 10,
        boxShadow: "0 1px 2px rgba(15,23,42,.05)",
        overflow: "hidden",
        minHeight: 0,
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        borderTop: accent ? `3px solid ${accent}` : undefined,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function Kpi({ title, value, sub, icon, color, bg }) {
  return (
    <Card style={{ display: "grid", gridTemplateRows: "20px 40px 28px", alignItems: "center", justifyItems: "center", gap: 4, padding: "10px 12px", minWidth: 0, textAlign: "center" }}>
      <div style={{ fontSize: 15, color: "#334155", fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1.15 }}>{title}</div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, minWidth: 0 }}>
        <div style={{ width: 38, height: 38, borderRadius: 12, background: bg, display: "grid", placeItems: "center", flexShrink: 0 }}>
          <Icon d={icon} color={color} size={20} />
        </div>
        <div style={{ fontSize: 32, fontWeight: 800, color: "#0f172a", lineHeight: 1, letterSpacing: "-0.03em" }}>{value ?? 0}</div>
      </div>
      <div style={{ fontSize: 12, color: "#64748b", fontWeight: 600, lineHeight: 1.15 }}>{sub || "\u00a0"}</div>
    </Card>
  );
}

function Metric({ title, hint, data, accent }) {
  const toMin = (ms) => Math.floor((ms || 0) / 60000);
  const diffMin = toMin(data?.actualAvgMs) - toMin(data?.standardWaitMs);
  const over = diffMin > 0;
  const gap = formatClock(Math.abs(diffMin) * 60000);
  const standard = data?.standardWaitMs != null ? formatClock(data.standardWaitMs) : "—";
  const cells = [
    ["Standard Time", standard, "#1d4ed8", "#eff6ff"],
    ["Actual Avg", data?.actualAvgLabel || "00:00", over ? "#c2410c" : "#0f172a", over ? "#fff7ed" : "#f8fafc"],
    [over ? "Over" : "Under", gap, over ? "#b91c1c" : "#15803d", over ? "#fef2f2" : "#f0fdf4"],
  ];
  return (
    <Card accent={accent} style={{ padding: "8px 10px 10px" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 8 }}>
        <div style={headingStyle}>{title}</div>
        {hint ? <div style={{ fontSize: 11, color: "#64748b", fontWeight: 600 }}>{hint}</div> : null}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1.15fr 1fr 1fr", gap: 6 }}>
        {cells.map(([label, val, color, bg]) => (
          <div key={label} style={{ background: bg, borderRadius: 8, padding: "6px 8px" }}>
            <div style={{ fontSize: 10, color: "#64748b", fontWeight: 700 }}>{label}</div>
            <div style={{ fontSize: 16, fontWeight: 800, color, fontVariantNumeric: "tabular-nums" }}>{val}</div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Bars({ title, rows, tint }) {
  const list = rows || [];
  const max = Math.max(...list.map((r) => r.avgMs || 0), 1);
  return (
    <Card style={{ padding: "8px 10px", height: "100%" }}>
      <div style={{ ...headingStyle, marginBottom: 2 }}>{title}</div>
      <div style={{ flex: 1, minHeight: 0, display: "flex", gap: 4, paddingTop: 6 }}>
        {list.map((r) => {
          const share = Math.max(4, Math.round(((r.avgMs || 0) / max) * 100));
          const over = r.overStandard;
          return (
            <div key={r.day} style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
              <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", alignItems: "center" }}>
                <div style={{ flex: Math.max(100 - share, 0) }} />
                <div style={{ fontSize: 10, fontWeight: 700, lineHeight: 1, marginBottom: 3, color: over ? "#b91c1c" : "#334155" }}>{r.avgLabel || "00:00"}</div>
                <div style={{ flex: share, width: "58%", minHeight: 4, borderRadius: "4px 4px 0 0", background: over ? "#ef4444" : tint }} />
              </div>
              <div style={{ fontSize: 10, color: "#64748b", marginTop: 3, fontWeight: 700, textAlign: "center" }}>{r.label}</div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function fmtAxis(ms) {
  const totalMin = Math.round((ms || 0) / 60000);
  if (totalMin <= 0) return "0";
  if (totalMin < 60) return `${totalMin}m`;
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return mins ? `${hours}h ${mins}m` : `${hours}h`;
}

function niceCeilMs(ms) {
  const minutes = Math.max(10, (ms || 0) / 60000);
  const steps = [10, 15, 20, 30, 45, 60, 90, 120, 180, 240, 360, 480, 720, 1440, 2880];
  const step = steps.find((s) => s >= minutes) || Math.ceil(minutes / 60) * 60;
  return step * 60000;
}

function smoothPath(pts) {
  if (!pts.length) return "";
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const c1x = p1.x + (p2.x - p0.x) / 8;
    const c1y = p1.y + (p2.y - p0.y) / 8;
    const c2x = p2.x - (p3.x - p1.x) / 8;
    const c2y = p2.y - (p3.y - p1.y) / 8;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

function Trend({ title, points, color }) {
  const list = points || [];
  const gid = `fill-${title.replace(/[^a-z0-9]/gi, "")}`;
  const yMax = niceCeilMs(Math.max(...list.map((p) => p.avgMs || 0), 1));
  const span = Math.max(list.length - 1, 1);
  const pts = list.map((p, i) => ({
    ...p,
    x: 8 + (i / span) * 84,
    y: 8 + (100 - ((p.avgMs || 0) / yMax) * 100) * 0.84,
  }));
  const plotBottom = 92;
  const line = smoothPath(pts);
  const area = pts.length ? `${line} L ${pts[pts.length - 1].x} ${plotBottom} L ${pts[0].x} ${plotBottom} Z` : "";
  const ticks = [yMax, yMax / 2, 0];

  return (
    <Card style={{ padding: "10px 12px 8px", height: "100%" }}>
      <div style={{ ...headingStyle, marginBottom: 2 }}>{title}</div>
      <div style={{ flex: 1, minHeight: 0, marginTop: 8, display: "grid", gridTemplateColumns: "36px minmax(0,1fr)", gridTemplateRows: "minmax(0,1fr) 16px", minWidth: 0 }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "6px 0 2px", color: "#94a3b8", fontSize: 10, fontWeight: 600, lineHeight: 1 }}>
          {ticks.map((tick, i) => <span key={`${tick}-${i}`}>{fmtAxis(tick)}</span>)}
        </div>
        <div style={{ position: "relative", minWidth: 0, minHeight: 0 }}>
          <div style={{ position: "absolute", left: 0, right: 0, top: 4, bottom: 0 }}>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%" style={{ display: "block" }}>
              <defs>
                <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity="0.2" />
                  <stop offset="100%" stopColor={color} stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[8, 50, 92].map((y) => (
                <line key={y} x1="0" y1={y} x2="100" y2={y} stroke="#e8eef5" strokeWidth="1" vectorEffect="non-scaling-stroke" />
              ))}
              {area ? <path d={area} fill={`url(#${gid})`} /> : null}
              {line ? <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" /> : null}
            </svg>
            {pts.map((p) => (
              <div key={p.key || p.label} style={{ position: "absolute", left: `${p.x}%`, top: `${p.y}%`, transform: "translate(-50%, -50%)" }}>
                <div style={{ position: "absolute", left: "50%", bottom: 12, transform: "translateX(-50%)", color, fontSize: 10, fontWeight: 700, lineHeight: 1, whiteSpace: "nowrap", background: "#fff", padding: "0 2px" }}>{p.avgLabel || "00:00"}</div>
                <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#fff", border: `2px solid ${color}`, boxSizing: "border-box" }} />
              </div>
            ))}
          </div>
        </div>
        <div />
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${Math.max(list.length, 1)}, 1fr)`, color: "#64748b", fontSize: 10, fontWeight: 600, paddingRight: 4 }}>
          {list.map((p) => (
            <span key={p.key || p.label} style={{ textAlign: "center" }}>{p.label}</span>
          ))}
        </div>
      </div>
    </Card>
  );
}

function Pill({ children, hot }) {
  return (
    <span
      style={{
        display: "inline-block",
        minWidth: 54,
        textAlign: "center",
        padding: "1px 6px",
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 800,
        fontVariantNumeric: "tabular-nums",
        background: hot ? "#fee2e2" : "#e0f2fe",
        color: hot ? "#b91c1c" : "#0369a1",
      }}
    >
      {children}
    </span>
  );
}

function RankList({ title, hint, rows, nameKey, valueKey, accent, limit = 8, emptyText = "No vehicles over 4 hours", valueWidth = 72 }) {
  return (
    <Card accent={accent} style={{ height: "100%" }}>
      <div style={{ padding: "8px 12px", borderBottom: "1px solid #eef2f6", background: "#fafbfc" }}>
        <div style={headingStyle}>{title}</div>
        {hint ? <div style={{ fontSize: 10, color: "#64748b", fontWeight: 600, marginTop: 1 }}>{hint}</div> : null}
      </div>
      <div style={{ flex: 1, minHeight: 0, overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
          <tbody>
            {(rows || []).slice(0, limit).map((r, i) => (
              <tr key={`${r[nameKey]}-${i}`} style={{ height: 22 }}>
                <td style={{ width: 22, padding: "0 4px 0 8px", color: "#94a3b8", fontSize: 11, fontWeight: 700 }}>{i + 1}</td>
                <td style={{ fontSize: 11, fontWeight: 700, color: "#0f172a", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={r[nameKey]}>
                  {r[nameKey] || "—"}
                </td>
                <td style={{ width: valueWidth, textAlign: "right", paddingRight: 8 }}>
                  <Pill hot={r.overStandard || valueKey === "overTimeCount"}>{r[valueKey] ?? "—"}</Pill>
                </td>
              </tr>
            ))}
            {!rows?.length ? (
              <tr>
                <td colSpan={3} style={{ padding: 12, textAlign: "center", color: "#94a3b8", fontSize: 12 }}>{emptyText}</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export default function MeetingMode() {
  const clock = useClock();
  const { location, setLocation, setDateRange, setFactory } = useDashboard();
  const user = JSON.parse(localStorage.getItem("user") || "null");
  const signOut = async () => {
    try {
      await api.post("/auth/logout");
      window.location.href = "/login";
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [plantId, setPlantId] = useState("all");
  const [plantOptions, setPlantOptions] = useState([]);

  useEffect(() => {
    setDateRange?.(null);
    setFactory?.(null);
  }, [setDateRange, setFactory]);

  const load = useCallback(async () => {
    try {
      const params = plantId && plantId !== "all" ? `?factoryId=${plantId}` : "";
      const res = await api.get(`/analytics/meeting-mode/${location || "all"}${params}`);
      setData(res.data);
      if (!params) {
        setPlantOptions((res.data?.factoryStatus || []).map((f) => ({ value: f.factoryId, label: f.factoryName })));
      }
    } catch (err) {
      console.error(err);
      message.error("Meeting Mode sync failed");
    } finally {
      setLoading(false);
    }
  }, [location, plantId]);

  useEffect(() => {
    setLoading(true);
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => clearInterval(id);
  }, [load]);

  const k = data?.kpis || {};
  const liveParts = [
    ["Inside", k.insideNow, "#0f172a", "#f8fafc"],
    ["At Gate", k.outsideWaiting, "#b45309", "#fffbeb"],
    ["Enroute", k.enroute, "#0369a1", "#f0f9ff"],
  ];
  const liveTotal = liveParts.reduce((sum, [, value]) => sum + (Number(value) || 0), 0);
  const movedParts = [
    ["Begin", data?.today?.begins, "#15803d", "#f0fdf4"],
    ["Check In", data?.today?.checkins, "#1d4ed8", "#eff6ff"],
    ["Check Out", data?.today?.checkouts, "#c2410c", "#fff7ed"],
    ["Arrived", data?.today?.arrived, "#7c3aed", "#f5f3ff"],
  ];
  const movedTotal = movedParts.reduce((sum, [, value]) => sum + (Number(value) || 0), 0);
  const factories = data?.factoryStatus || [];
  const overPlants = factories.filter((f) => f.overTimeCount > 0).slice(0, 4);
  const worst = [...factories].sort((a, b) => (b.worstWaitMs || 0) - (a.worstWaitMs || 0)).slice(0, 3);
  const overTrucks = (data?.overFourHourVehicles || []).slice(0, 10);

  return (
    <div
      style={{
        height: "100vh",
        width: "100%",
        minWidth: 0,
        boxSizing: "border-box",
        background: "#eef2f6",
        display: "grid",
        gridTemplateRows: "64px minmax(0,1fr)",
        overflow: "hidden",
        fontFamily: "Segoe UI, sans-serif",
        color: "#0f172a",
      }}
    >
      <div
        style={{
          background: "linear-gradient(90deg, #f7fbfe 0%, #eef5fb 28%, #e4eff8 64%, #dceaf6 100%)",
          borderBottom: "1px solid #d5dee8",
          padding: "0 16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          minWidth: 0,
          overflow: "hidden",
          color: "#0f172a",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <img
            src="https://cms-complaint-avidence.s3.eu-north-1.amazonaws.com/pg-logo-Photoroom.png"
            alt="PG"
            style={{ height: 36, width: "auto", objectFit: "contain", display: "block" }}
          />
          <div style={{ width: 2, height: 28, background: "#ef4444", borderRadius: 2 }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.15, letterSpacing: "0.01em", color: "#0f172a", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              <span style={{ fontWeight: 700, letterSpacing: "0.12em" }}>V.E.M.S</span>
              <span style={{ fontWeight: 500, color: "#64748b" }}> — </span>
              <span style={{ fontWeight: 500 }}>Vehicle Entry Management System</span>
            </div>
            <div style={{ fontSize: 10, color: "#64748b", fontWeight: 500, marginTop: 3 }}>Meeting Mode · Gate 10 min · Inside 4 hr</div>
          </div>
        </div>
        <div style={{ fontSize: 13, fontWeight: 700, fontVariantNumeric: "tabular-nums", color: "#334155" }}>{clock}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 10, fontWeight: 800, color: "#15803d", background: "#dcfce7", borderRadius: 999, padding: "3px 8px" }}>LIVE</span>
          {[{ value: "", label: "All" }, ...LOCATION_OPTIONS].map((opt) => {
            const active = (location || "") === opt.value;
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => { setLocation?.(opt.value || null); setPlantId("all"); }}
                style={{
                  border: 0,
                  cursor: "pointer",
                  borderRadius: 999,
                  padding: "4px 10px",
                  fontSize: 12,
                  fontWeight: 700,
                  background: active ? "#0f172a" : "#fff",
                  color: active ? "#fff" : "#334155",
                  boxShadow: "0 1px 2px rgba(15,23,42,.05)",
                }}
              >
                {opt.label}
              </button>
            );
          })}
          <Select
            size="small"
            style={{ width: 150 }}
            value={plantId}
            options={[{ value: "all", label: "All plants" }, ...plantOptions]}
            onChange={(v) => setPlantId(v)}
            getPopupContainer={() => document.body}
          />
          <div style={{ width: 1, height: 18, background: "#d5dee8" }} />
          <Dropdown
            menu={{
              items: [
                {
                  key: "info",
                  disabled: true,
                  label: (
                    <div style={{ padding: "4px 0" }}>
                      <Text strong style={{ display: "block" }}>{user?.name}</Text>
                      <Text type="secondary" style={{ fontSize: 12 }}>{user?.email}</Text>
                    </div>
                  ),
                },
                { type: "divider" },
                { key: "signout", label: "Sign Out", icon: <LogoutOutlined />, danger: true, onClick: signOut },
              ],
            }}
            trigger={["click"]}
            placement="bottomRight"
          >
            <div style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
              <Avatar size={24} icon={<UserOutlined style={{ fontSize: 12 }} />} style={{ backgroundColor: "#077A7D" }} />
              <div style={{ lineHeight: 1.1 }}>
                <Text strong style={{ fontSize: 12, display: "block", color: "#0f172a" }}>{user?.name || "System Admin"}</Text>
                <Text style={{ fontSize: 10, color: "#64748b" }}>Administrator</Text>
              </div>
              <DownOutlined style={{ fontSize: 10, color: "#64748b" }} />
            </div>
          </Dropdown>
        </div>
      </div>

      <div
        style={{
          minHeight: 0,
          minWidth: 0,
          width: "100%",
          padding: 8,
          display: "grid",
          gridTemplateRows: "minmax(0,1fr) auto",
          gap: 8,
        }}
      >
      {loading && !data ? (
        <div style={{ gridRow: "1 / span 2", display: "grid", placeItems: "center" }}>
          <Spin size="large" />
        </div>
      ) : (
        <>
          <div
            style={{
              minHeight: 0,
              minWidth: 0,
              height: "100%",
              display: "grid",
              gridTemplateColumns: "minmax(0,1.35fr) minmax(280px,0.9fr)",
              gap: 8,
            }}
          >
            <div style={{ minWidth: 0, minHeight: 0, display: "grid", gridTemplateRows: "124px auto minmax(0,1fr) minmax(0,1.15fr)", gap: 8 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(6, minmax(0,1fr))", gap: 8, minWidth: 0 }}>
                <Kpi title="Active Trips" value={k.activeVehicles} icon={ICONS.truck} color="#2563eb" bg="#dbeafe" />
                <Kpi title="Inside Now" value={k.insideNow} sub={k.activeVehicles ? `${((k.insideNow / k.activeVehicles) * 100).toFixed(0)}% of active` : ""} icon={ICONS.plant} color="#15803d" bg="#dcfce7" />
                <Kpi title="At Gate" value={k.outsideWaiting} icon={ICONS.wait} color="#b45309" bg="#fef3c7" />
                <Kpi title="Over 4 Hours" value={k.overTimeTotal} sub={`${k.waitingTotal || 0} waiting`} icon={ICONS.alert} color="#b91c1c" bg="#fee2e2" />
                <Kpi title="Suppliers" value={k.suppliers} icon={ICONS.people} color="#6d28d9" bg="#ede9fe" />
                <Card style={{ display: "grid", gridTemplateRows: "20px 40px 28px", alignItems: "center", justifyItems: "center", gap: 4, padding: "10px 12px", minWidth: 0, textAlign: "center", background: "linear-gradient(180deg,#f0f9ff 0%,#ffffff 70%)", borderColor: "#bae6fd" }}>
                  <div style={{ fontSize: 15, color: "#334155", fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1.15 }}>GPS</div>
                  <div style={{ width: 38, height: 38, borderRadius: 12, background: "#e0f2fe", display: "grid", placeItems: "center" }}>
                    <Icon d={ICONS.gps} color="#0284c7" size={20} />
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 800, color: "#0369a1", lineHeight: 1.15 }}>Under development</div>
                </Card>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, minWidth: 0 }}>
                <Metric title="Gate Wait" hint="Arrived to check-in" data={data?.gateWait} accent="#2563eb" />
                <Metric title="Inside Plant Wait" hint="Check-in to load" data={data?.plantWait} accent="#0f766e" />
              </div>
              <div style={{ minHeight: 0, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <Bars title="Gate Wait · Last 7 Days" rows={data?.dailyGateWait} tint="#3b82f6" />
                <Bars title="Inside Plant Wait · Last 7 Days" rows={data?.dailyPlantWait} tint="#14b8a6" />
              </div>
              <div style={{ minHeight: 0, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <Trend title="Gate Wait · 6 Months" points={data?.monthlyGateWait} color="#2563eb" />
                <Trend title="Inside Plant Wait · 6 Months" points={data?.monthlyPlantWait} color="#0f766e" />
              </div>
            </div>
            <div style={{ minWidth: 0, minHeight: 0, display: "grid", gridTemplateColumns: "1fr 1fr", gridTemplateRows: "1fr 1fr", gap: 8 }}>
              <RankList title={`Top Customers${data?.topCustomers?.[0]?.month ? ` · ${data.topCustomers[0].month}` : ""}`} rows={data?.topCustomers} nameKey="customer" valueKey="vehicleCount" accent="#7c3aed" limit={10} />
              <RankList title="Vehicles Over 4 Hours · Last 7 Days" rows={overTrucks} nameKey="vehicleNumber" valueKey="waitLabel" accent="#b91c1c" limit={10} />
              <RankList title="Longest Supplier Wait" rows={data?.topWaitSuppliers} nameKey="supplier" valueKey="avgWaitLabel" accent="#0369a1" limit={10} />
              <RankList title="Top 5 Vehicles With GPS Not Installed" rows={data?.gpsNotInstalled} nameKey="vehicleNumber" valueKey="tripLabel" accent="#0284c7" limit={5} emptyText="Every vehicle has GPS installed" valueWidth={78} />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1.35fr) minmax(0,1.25fr) minmax(0,1fr) minmax(0,1fr) minmax(0,1fr)", gap: 8, minHeight: 0, minWidth: 0 }}>
            <Card style={{ padding: "8px 10px", background: "linear-gradient(180deg,#f8fffb 0%,#fff 55%)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <div style={{ width: 28, height: 28, borderRadius: 8, background: "#15803d", display: "grid", placeItems: "center" }}><Icon d={ICONS.truck} color="#fff" /></div>
                <div style={{ fontSize: 13, fontWeight: 800, color: "#0f172a", letterSpacing: "-0.02em" }}>Today</div>
              </div>
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 4 }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#64748b" }}>On Site Now</div>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#94a3b8" }}>Inside + Gate + Enroute</div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 6 }}>
                {liveParts.map(([label, value, color, bg]) => (
                  <div key={label} style={{ background: bg, borderRadius: 8, padding: "5px 8px", minWidth: 0 }}>
                    <div style={{ fontSize: 10, fontWeight: 700, color }}>{label}</div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: "#0f172a", lineHeight: 1.05 }}>{value ?? 0}</div>
                  </div>
                ))}
                <div style={{ background: "#0f172a", borderRadius: 8, padding: "5px 8px", minWidth: 0 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: "#cbd5e1" }}>Total</div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: "#fff", lineHeight: 1.05 }}>{liveTotal}</div>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", margin: "8px 0 4px" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#64748b" }}>Moved Today</div>
                <div style={{ fontSize: 10, fontWeight: 800, color: "#0f172a" }}>{movedTotal} total</div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 6 }}>
                {movedParts.map(([label, value, color, bg]) => (
                  <div key={label} style={{ background: bg, borderRadius: 8, padding: "5px 8px", minWidth: 0 }}>
                    <div style={{ fontSize: 10, fontWeight: 700, color }}>{label}</div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: "#0f172a", lineHeight: 1.05 }}>{value ?? 0}</div>
                  </div>
                ))}
              </div>
            </Card>
            <Card style={{ padding: "8px 10px", background: "linear-gradient(180deg,#fff8f8 0%,#fff 55%)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <div style={{ width: 28, height: 28, borderRadius: 8, background: "#b91c1c", display: "grid", placeItems: "center" }}><Icon d={ICONS.alert} color="#fff" /></div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: "#0f172a", letterSpacing: "-0.02em" }}>Plants Over 4 Hours</div>
                  <div style={{ fontSize: 10, color: "#64748b", fontWeight: 600 }}>{k.overTimeTotal || 0} vehicles over standard</div>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                {overPlants.length ? overPlants.map((f) => (
                  <div key={f.factoryId} style={{ background: "#fff", border: "1px solid #fecaca", borderRadius: 8, padding: "6px 8px", minWidth: 0, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 800, color: "#0f172a", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.factoryName}</div>
                      <div style={{ fontSize: 10, color: "#94a3b8", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.location || "Plant"} · waiting {f.waitingCount}</div>
                    </div>
                    <div style={{ textAlign: "right", flexShrink: 0 }}>
                      <div style={{ fontSize: 18, fontWeight: 800, color: "#b91c1c", lineHeight: 1 }}>{f.overTimeCount}</div>
                      <div style={{ fontSize: 9, fontWeight: 700, color: "#b91c1c" }}>OVER</div>
                    </div>
                  </div>
                )) : <div style={{ fontSize: 12, color: "#15803d", fontWeight: 700 }}>All plants inside standard</div>}
              </div>
            </Card>
            {worst.map((f) => {
              const late = f.overTimeCount > 0;
              return (
              <Card key={f.factoryId} style={{ padding: "8px 10px", background: late ? "linear-gradient(180deg,#fff 0%,#fff7f7 100%)" : "linear-gradient(180deg,#f0fdf4 0%,#fff 70%)", borderColor: late ? "#fecaca" : "#bbf7d0" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                    <div style={{ width: 26, height: 26, borderRadius: 8, background: late ? "#b91c1c" : "#15803d", display: "grid", placeItems: "center", flexShrink: 0 }}>
                      <Icon d={ICONS.truck} color="#fff" />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 800, color: "#0f172a", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.factoryName}</div>
                      <div style={{ fontSize: 10, color: "#94a3b8", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.location || "Plant"}</div>
                    </div>
                  </div>
                  <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.04em", color: late ? "#b91c1c" : "#15803d", background: late ? "#fee2e2" : "#dcfce7", borderRadius: 999, padding: "2px 7px", flexShrink: 0 }}>
                    {late ? "WORST" : "ON TIME"}
                  </div>
                </div>
                <div style={{ marginTop: 8 }}>
                  {f.worstVehicle ? (
                    <>
                      <div style={{ fontSize: 16, fontWeight: 800, color: "#0f172a", letterSpacing: "-0.02em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.worstVehicle}</div>
                      <div style={{ fontSize: 11, color: "#64748b", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.worstSupplier || "—"}</div>
                      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 8, marginTop: 8 }}>
                        <div style={{ fontSize: 10, color: "#94a3b8", fontWeight: 700 }}>{f.waitingCount} waiting · {f.overTimeCount} over</div>
                        <div style={{ fontSize: 22, fontWeight: 800, color: late ? "#b91c1c" : "#15803d", lineHeight: 1, flexShrink: 0 }}>{f.worstWaitLabel}</div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div style={{ fontSize: 16, fontWeight: 800, color: "#15803d" }}>No one waiting</div>
                      <div style={{ fontSize: 11, color: "#64748b", fontWeight: 600, marginTop: 2 }}>Nothing over 4 hours</div>
                    </>
                  )}
                </div>
              </Card>
              );
            })}
          </div>
        </>
      )}
      </div>
    </div>
  );
}
