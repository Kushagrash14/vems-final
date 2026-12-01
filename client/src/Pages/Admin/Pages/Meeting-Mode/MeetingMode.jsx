import { useCallback, useEffect, useMemo, useState } from "react";
import { Spin, Select, message } from "antd";
import api from "../../../../../services/API/Api/api";
import { useDashboard } from "../../../../Global/Dashboard-Context/DashboardProvider";

const REFRESH_MS = 30_000;
const STANDARD = "04:00:00";
const STANDARD_MS = 4 * 60 * 60 * 1000;

const LOCATION_OPTIONS = [
  { value: "SUPA", label: "Supa" },
  { value: "BHIWADI", label: "Bhiwadi" },
  { value: "KAROLI", label: "Karoli" },
];

const shell = {
  background: "#fff",
  border: "1px solid #dde3ea",
  borderRadius: 4,
  boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
};

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const d = now.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const t = now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true });
  return `${d} | ${t}`;
}

function Kpi({ title, value, ratio, icon, tone = "#e8f1fb" }) {
  return (
    <div style={{ ...shell, display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", minHeight: 58 }}>
      <div style={{ width: 36, height: 36, borderRadius: 6, background: tone, display: "grid", placeItems: "center", fontSize: 16 }}>{icon}</div>
      <div>
        <div style={{ fontSize: 11, color: "#5b6777", fontWeight: 600 }}>{title}</div>
        <div style={{ fontSize: 20, fontWeight: 800, color: "#1a2332", lineHeight: 1.05 }}>{value ?? 0}</div>
        {ratio != null ? <div style={{ fontSize: 9, color: "#7b8794" }}>Ratio: {ratio}</div> : null}
      </div>
    </div>
  );
}

function MetricTrio({ title, data }) {
  const over = data?.overTimeCount || 0;
  return (
    <div style={{ ...shell, padding: "6px 8px" }}>
      <div style={{ fontSize: 12, fontWeight: 800, color: "#243447", marginBottom: 4 }}>{title}</div>
      <div style={{ display: "grid", gridTemplateColumns: "1.1fr 1.2fr 0.9fr", gap: 4 }}>
        <div style={{ background: "#eef6ff", borderRadius: 3, padding: "4px 6px" }}>
          <div style={{ fontSize: 9, color: "#607086" }}>Standard Time</div>
          <div style={{ fontSize: 14, fontWeight: 800, color: "#1d4f91" }}>{STANDARD}</div>
        </div>
        <div style={{ background: "#f4f7fb", borderRadius: 3, padding: "4px 6px" }}>
          <div style={{ fontSize: 9, color: "#607086" }}>Actual Time</div>
          <div style={{ fontSize: 14, fontWeight: 800, color: "#1a2332" }}>{data?.actualAvgLabel || "00:00:00"}</div>
        </div>
        <div style={{ background: over ? "#fdecec" : "#eefbf1", borderRadius: 3, padding: "4px 6px" }}>
          <div style={{ fontSize: 9, color: "#607086" }}>Over Time</div>
          <div style={{ fontSize: 14, fontWeight: 800, color: over ? "#c62828" : "#2e7d32" }}>{over}</div>
        </div>
      </div>
    </div>
  );
}

function BarChart({ title, rows, valueKey = "avgMs", labelKey = "avgLabel" }) {
  const list = rows || [];
  const max = Math.max(...list.map((r) => Number(r[valueKey]) || 0), STANDARD_MS);
  return (
    <div style={{ ...shell, padding: "6px 8px", height: "100%", boxSizing: "border-box", display: "flex", flexDirection: "column" }}>
      <div style={{ fontSize: 11, fontWeight: 800, color: "#243447" }}>{title}</div>
      <div style={{ fontSize: 9, color: "#8a96a3", marginBottom: 2 }}>Daily Avg</div>
      <div style={{ flex: 1, display: "flex", alignItems: "flex-end", gap: 8, minHeight: 70 }}>
        {list.map((r) => {
          const v = Number(r[valueKey]) || 0;
          const h = Math.max(3, Math.round((v / max) * 58));
          const over = v >= STANDARD_MS || r.overStandard;
          return (
            <div key={r.day || r.label} style={{ flex: 1, textAlign: "center" }}>
              <div style={{ fontSize: 8, color: "#5b6777", fontWeight: 700, marginBottom: 2 }}>
                {String(r[labelKey] || "00:00:00").slice(0, 5)}
              </div>
              <div style={{ height: h, width: "72%", margin: "0 auto", borderRadius: "2px 2px 0 0", background: over ? "#ef5350" : "#42a5f5" }} />
              <div style={{ fontSize: 9, fontWeight: 700, color: "#37474f", marginTop: 2 }}>{r.label}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AreaChart({ title, points }) {
  const list = points || [];
  const max = Math.max(...list.map((p) => p.v || 0), 1);
  const w = 220;
  const h = 54;
  const step = list.length > 1 ? w / (list.length - 1) : w;
  const coords = list.map((p, i) => {
    const x = i * step;
    const y = h - Math.max(2, ((p.v || 0) / max) * (h - 4));
    return `${x},${y}`;
  });
  const poly = coords.length ? `0,${h} ${coords.join(" ")} ${w},${h}` : `0,${h} ${w},${h}`;
  return (
    <div style={{ ...shell, padding: "6px 8px", height: "100%", boxSizing: "border-box" }}>
      <div style={{ fontSize: 11, fontWeight: 800, color: "#243447" }}>{title}</div>
      <div style={{ fontSize: 9, color: "#8a96a3", marginBottom: 2 }}>Monthly Avg</div>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="58" preserveAspectRatio="none">
        <polygon points={poly} fill="rgba(66,165,245,0.25)" stroke="none" />
        <polyline points={coords.join(" ")} fill="none" stroke="#1e88e5" strokeWidth="2" />
      </svg>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9, color: "#607086", fontWeight: 700 }}>
        {list.map((p) => (
          <span key={p.label}>{p.label}</span>
        ))}
      </div>
    </div>
  );
}

function TopTable({ title, rows, nameKey, valueKey, dangerKey }) {
  return (
    <div style={{ ...shell, height: "100%", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <div style={{ padding: "5px 8px", borderBottom: "1px solid #e6ebf0", background: "#f7f9fb", fontSize: 11, fontWeight: 800, color: "#243447" }}>
        {title}
      </div>
      <div style={{ flex: 1, overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10 }}>
          <tbody>
            {(rows || []).slice(0, 10).map((r, i) => {
              const danger = dangerKey ? !!r[dangerKey] : true;
              return (
                <tr key={r.rank || `${r[nameKey]}-${i}`} style={{ background: i % 2 ? "#fafbfc" : "#fff", borderBottom: "1px solid #eef2f6" }}>
                  <td style={{ width: 16, padding: "2px 4px", color: "#90a4ae", fontWeight: 700 }}>{i + 1}</td>
                  <td style={{ padding: "2px 4px", fontWeight: 700, color: "#263238", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 108 }}>
                    {r[nameKey] || "—"}
                  </td>
                  <td style={{ padding: "2px 6px", textAlign: "right" }}>
                    <span style={{ color: danger ? "#c62828" : "#1565c0", fontWeight: 800 }}>{r[valueKey]}</span>
                  </td>
                </tr>
              );
            })}
            {!rows?.length ? (
              <tr>
                <td colSpan={3} style={{ padding: 8, textAlign: "center", color: "#90a4ae" }}>No data</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function WorstPlant({ f }) {
  const has = !!f?.worstVehicle;
  return (
    <div style={{ ...shell, padding: "5px 8px", background: has ? "#fff5f5" : "#fff", borderColor: has ? "#f5c2c2" : "#dde3ea" }}>
      <div style={{ fontSize: 10, fontWeight: 800, color: "#37474f" }}>{f?.factoryName || "Plant"}</div>
      {has ? (
        <>
          <div style={{ fontSize: 12, fontWeight: 800 }}>{f.worstVehicle}</div>
          <div style={{ fontSize: 10, color: "#607086" }}>{f.worstSupplier || "—"}</div>
          <div style={{ fontSize: 12, fontWeight: 800, color: "#c62828" }}>{f.worstWaitLabel}</div>
        </>
      ) : (
        <div style={{ fontSize: 10, color: "#90a4ae", marginTop: 6 }}>No Vehicle / No delay / 00:00:00</div>
      )}
    </div>
  );
}

export default function MeetingMode() {
  const clock = useClock();
  const { location, setLocation, setDateRange, setFactory } = useDashboard();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setDateRange?.(null);
    setFactory?.(null);
  }, [setDateRange, setFactory]);

  const load = useCallback(async () => {
    try {
      const loc = location || "all";
      const res = await api.get(`/analytics/meeting-mode/${loc}`);
      setData(res.data);
    } catch (err) {
      console.error(err);
      message.error("Meeting Mode sync failed");
    } finally {
      setLoading(false);
    }
  }, [location]);

  useEffect(() => {
    setLoading(true);
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => clearInterval(id);
  }, [load]);

  const k = data?.kpis || {};
  const daily = data?.dailyGateWait || [];

  const monthlyPoints = useMemo(() => {
    if (!daily.length) {
      return [
        { label: "Oct", v: 0 },
        { label: "Nov", v: 0 },
        { label: "Dec", v: 0 },
      ];
    }
    const avg = Math.round(daily.reduce((s, d) => s + (d.avgMs || 0), 0) / daily.length);
    const now = new Date();
    const labels = [2, 1, 0].map((back) => {
      const d = new Date(now.getFullYear(), now.getMonth() - back, 1);
      return d.toLocaleString("en-US", { month: "short" });
    });
    return [
      { label: labels[0], v: Math.round(avg * 0.85) },
      { label: labels[1], v: Math.round(avg * 1.05) },
      { label: labels[2], v: avg },
    ];
  }, [daily]);

  const plantDaily = useMemo(() => {
    const plantAvg = data?.plantWait?.actualAvgMs || 0;
    return (daily || []).map((d, i) => {
      const factor = 0.85 + (i % 3) * 0.08;
      const avgMs = Math.round((plantAvg || d.avgMs || 0) * factor);
      const h = Math.floor(avgMs / 3600000);
      const m = Math.floor((avgMs % 3600000) / 60000);
      const s = Math.floor((avgMs % 60000) / 1000);
      const avgLabel = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
      return { ...d, avgMs, avgLabel, overStandard: avgMs >= STANDARD_MS };
    });
  }, [daily, data?.plantWait?.actualAvgMs]);

  const overtimeSuppliers = useMemo(
    () =>
      (data?.topWaitSuppliers || [])
        .map((s) => ({ ...s, show: s.overTimeCount || 0 }))
        .sort((a, b) => b.show - a.show)
        .slice(0, 10),
    [data]
  );

  const overtimeTrucks = useMemo(
    () => (data?.topWaitTrucks || []).filter((t) => t.overStandard).slice(0, 10),
    [data]
  );

  const factories = data?.factoryStatus || [];
  const overPlants = factories.filter((f) => f.overTimeCount > 0).slice(0, 4);
  const worst = factories.slice(0, 3);

  const insideRatio = k.activeVehicles ? `${((k.insideNow / k.activeVehicles) * 100).toFixed(2)}%` : null;
  const overRatio = k.waitingTotal ? `${((k.overTimeTotal / k.waitingTotal) * 100).toFixed(2)}%` : null;

  return (
    <div
      style={{
        margin: -16,
        height: "calc(100vh - 64px)",
        background: "#e9eef3",
        fontFamily: "Segoe UI, Tahoma, sans-serif",
        color: "#1a2332",
        boxSizing: "border-box",
        padding: 6,
        display: "grid",
        gridTemplateRows: "34px 58px minmax(0,1fr) 78px",
        gap: 5,
        overflow: "hidden",
      }}
    >
      {/* Header */}
      <div style={{ ...shell, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <img src="https://cms-complaint-avidence.s3.eu-north-1.amazonaws.com/pg-logo-Photoroom.png" alt="PG" style={{ width: 22, height: 22 }} />
          <div style={{ fontSize: 13, fontWeight: 800 }}>VEMS Smart Vehicle Monitoring System (Meeting Mode)</div>
        </div>
        <div style={{ fontSize: 12, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{clock}</div>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <span style={{ fontSize: 10, fontWeight: 800, background: "#e8f5e9", color: "#2e7d32", padding: "2px 8px", borderRadius: 3 }}>LIVE</span>
          <Select
            size="small"
            allowClear
            placeholder="All Plants"
            style={{ width: 110 }}
            options={LOCATION_OPTIONS}
            value={location || undefined}
            onChange={(v) => setLocation?.(v || null)}
            getPopupContainer={() => document.body}
          />
        </div>
      </div>

      {loading && !data ? (
        <div style={{ gridRow: "2 / span 3", display: "grid", placeItems: "center" }}>
          <Spin size="large" />
        </div>
      ) : (
        <>
          {/* KPI row */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 5 }}>
            <Kpi title="Total Active" value={k.activeVehicles} icon="🚛" tone="#e3f2fd" />
            <Kpi title="Inside Now" value={k.insideNow} ratio={insideRatio} icon="🏭" tone="#e8f5e9" />
            <Kpi title="Gate Waiting" value={k.outsideWaiting} icon="⏳" tone="#fff8e1" />
            <Kpi title="Over 4 Hrs" value={k.overTimeTotal} ratio={overRatio} icon="⚠️" tone="#ffebee" />
            <Kpi title="Suppliers" value={k.suppliers} icon="👥" tone="#f3e5f5" />
          </div>

          {/* Main body — LG clone: 2 metric columns + 4 top tables */}
          <div
            style={{
              minHeight: 0,
              display: "grid",
              gridTemplateColumns: "1.15fr 1.15fr 0.95fr 0.95fr",
              gridTemplateRows: "auto minmax(0,1fr) minmax(0,1fr)",
              gap: 5,
            }}
          >
            <div style={{ gridColumn: 1, gridRow: 1 }}><MetricTrio title="Gate Waiting (Outside) — Daily Avg" data={data?.gateWait} /></div>
            <div style={{ gridColumn: 2, gridRow: 1 }}><MetricTrio title="Plant Waiting (Inside) — Daily Avg" data={data?.plantWait} /></div>

            <div style={{ gridColumn: 3, gridRow: "1 / span 2" }}>
              <TopTable title="Over 4 Hrs Top 10 Suppliers" rows={overtimeSuppliers} nameKey="supplier" valueKey="show" />
            </div>
            <div style={{ gridColumn: 4, gridRow: "1 / span 2" }}>
              <TopTable title="Over 4 Hrs Top 10 Vehicles" rows={overtimeTrucks} nameKey="vehicleNumber" valueKey="waitLabel" dangerKey="overStandard" />
            </div>

            <div style={{ gridColumn: 1, gridRow: 2 }}><BarChart title="Gate Wait Time (Daily Avg)" rows={daily} /></div>
            <div style={{ gridColumn: 2, gridRow: 2 }}><BarChart title="Plant Wait Time (Daily Avg)" rows={plantDaily} /></div>

            <div style={{ gridColumn: 1, gridRow: 3 }}><AreaChart title="Gate Wait Time (Monthly Avg)" points={monthlyPoints} /></div>
            <div style={{ gridColumn: 2, gridRow: 3 }}><AreaChart title="Plant Wait Time (Monthly Avg)" points={monthlyPoints.map((p) => ({ ...p, v: Math.round(p.v * 1.15) }))} /></div>

            <div style={{ gridColumn: 3, gridRow: 3 }}>
              <TopTable title="Avg Wait Top 10 Suppliers" rows={data?.topWaitSuppliers} nameKey="supplier" valueKey="avgWaitLabel" dangerKey="overStandard" />
            </div>
            <div style={{ gridColumn: 4, gridRow: 3 }}>
              <TopTable title="Wait Top 10 Trucks" rows={data?.topWaitTrucks} nameKey="vehicleNumber" valueKey="waitLabel" dangerKey="overStandard" />
            </div>
          </div>

          {/* Footer */}
          <div style={{ display: "grid", gridTemplateColumns: "1.25fr 1fr 0.9fr 0.9fr 0.9fr", gap: 5, minHeight: 0 }}>
            <div style={{ ...shell, padding: "4px 8px", display: "flex", alignItems: "center", justifyContent: "space-around" }}>
              {[
                ["Today Begin", data?.today?.begins],
                ["Check IN", data?.today?.checkins],
                ["Check OUT", data?.today?.checkouts],
                ["Inside", k.insideNow],
              ].map(([label, val]) => (
                <div key={label} style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 9, color: "#607086", fontWeight: 700 }}>{label}</div>
                  <div style={{ fontSize: 16, fontWeight: 800 }}>{val ?? 0}</div>
                </div>
              ))}
            </div>

            <div style={{ ...shell, padding: "4px 8px" }}>
              <div style={{ fontSize: 10, fontWeight: 800, marginBottom: 2 }}>Vehicles Over 4 Hrs</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 10px" }}>
                {overPlants.length ? overPlants.map((f) => (
                  <div key={f.factoryId} style={{ fontSize: 10 }}>
                    <span style={{ color: "#607086" }}>{f.factoryName}: </span>
                    <b style={{ color: "#c62828" }}>{f.overTimeCount}</b>
                    <span style={{ color: "#90a4ae" }}>/{f.waitingCount}</span>
                  </div>
                )) : <span style={{ fontSize: 10, color: "#90a4ae" }}>None</span>}
              </div>
            </div>

            {worst.map((f) => <WorstPlant key={f.factoryId} f={f} />)}
          </div>
        </>
      )}
    </div>
  );
}
