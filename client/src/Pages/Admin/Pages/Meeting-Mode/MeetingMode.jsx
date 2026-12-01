import { useCallback, useEffect, useState } from "react";
import { Spin, message } from "antd";
import api from "../../../../../services/API/Api/api";
import { useDashboard } from "../../../../Global/Dashboard-Context/DashboardProvider";
import AdminNavbar from "../../Nav/AdminNavbar.jsx";

const REFRESH_MS = 30_000;
const STANDARD_LABEL = "04:00:00";

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

function KpiCard({ label, value, sub, accent = "#38bdf8" }) {
  return (
    <div
      style={{
        background: "linear-gradient(180deg, #0f2744 0%, #0a1b30 100%)",
        border: "1px solid #1e3a5f",
        borderRadius: 8,
        padding: "12px 14px",
        minWidth: 0,
      }}
    >
      <div style={{ fontSize: 11, fontWeight: 700, color: "#94a3b8", letterSpacing: 0.4, textTransform: "uppercase" }}>
        {label}
      </div>
      <div style={{ fontSize: 28, fontWeight: 800, color: accent, lineHeight: 1.15, marginTop: 4 }}>{value ?? "—"}</div>
      {sub ? <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>{sub}</div> : null}
    </div>
  );
}

function WaitCompareCard({ title, data, standardLabel }) {
  const over = data?.overTimeCount || 0;
  return (
    <div
      style={{
        background: "linear-gradient(180deg, #102a45 0%, #0b1e34 100%)",
        border: "1px solid #1e3a5f",
        borderRadius: 8,
        padding: 14,
        height: "100%",
      }}
    >
      <div style={{ fontSize: 13, fontWeight: 800, color: "#e2e8f0", marginBottom: 10 }}>{title}</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
        <div>
          <div style={{ fontSize: 10, color: "#94a3b8", fontWeight: 700 }}>STANDARD</div>
          <div style={{ fontSize: 18, fontWeight: 800, color: "#38bdf8" }}>{standardLabel}</div>
        </div>
        <div>
          <div style={{ fontSize: 10, color: "#94a3b8", fontWeight: 700 }}>ACTUAL AVG</div>
          <div style={{ fontSize: 18, fontWeight: 800, color: "#f8fafc" }}>{data?.actualAvgLabel || "00:00:00"}</div>
        </div>
        <div>
          <div style={{ fontSize: 10, color: "#94a3b8", fontWeight: 700 }}>OVER TIME</div>
          <div style={{ fontSize: 18, fontWeight: 800, color: over > 0 ? "#f87171" : "#4ade80" }}>{over}</div>
        </div>
      </div>
      <div style={{ marginTop: 8, fontSize: 11, color: "#64748b" }}>
        Waiting now: <b style={{ color: "#cbd5e1" }}>{data?.waitingCount || 0}</b>
      </div>
    </div>
  );
}

function MiniBars({ rows, valueKey = "avgMs", maxFallback = MEETING_MAX }) {
  const max = Math.max(...rows.map((r) => r[valueKey] || 0), maxFallback);
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 10, height: 110, paddingTop: 8 }}>
      {rows.map((r) => {
        const h = Math.max(6, Math.round(((r[valueKey] || 0) / max) * 90));
        const over = r.overStandard;
        return (
          <div key={r.day || r.label} style={{ flex: 1, textAlign: "center" }}>
            <div style={{ fontSize: 9, color: "#94a3b8", marginBottom: 4 }}>{r.avgLabel || r.count}</div>
            <div
              style={{
                height: h,
                borderRadius: "4px 4px 0 0",
                background: over ? "linear-gradient(180deg,#f87171,#b91c1c)" : "linear-gradient(180deg,#38bdf8,#0369a1)",
                margin: "0 auto",
                width: "70%",
              }}
            />
            <div style={{ fontSize: 10, color: "#cbd5e1", marginTop: 4, fontWeight: 700 }}>{r.label}</div>
          </div>
        );
      })}
    </div>
  );
}

const MEETING_MAX = 4 * 60 * 60 * 1000;

function RankTable({ title, columns, rows, empty = "No data" }) {
  return (
    <div
      style={{
        background: "linear-gradient(180deg, #102a45 0%, #0b1e34 100%)",
        border: "1px solid #1e3a5f",
        borderRadius: 8,
        overflow: "hidden",
        height: "100%",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div
        style={{
          padding: "10px 12px",
          borderBottom: "1px solid #1e3a5f",
          fontSize: 12,
          fontWeight: 800,
          color: "#e2e8f0",
          letterSpacing: 0.3,
        }}
      >
        {title}
      </div>
      <div style={{ overflow: "auto", flex: 1 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
          <thead>
            <tr style={{ background: "#0a1929" }}>
              {columns.map((c) => (
                <th
                  key={c.key}
                  style={{
                    textAlign: c.align || "left",
                    padding: "7px 10px",
                    color: "#94a3b8",
                    fontWeight: 700,
                    borderBottom: "1px solid #1e3a5f",
                    whiteSpace: "nowrap",
                  }}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows?.length ? (
              rows.map((row, i) => (
                <tr key={row.rank || row.vehicleNumber || row.supplier || i} style={{ background: i % 2 ? "#0c2036" : "transparent" }}>
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      style={{
                        padding: "7px 10px",
                        color: c.danger && row[c.danger] ? "#f87171" : "#e2e8f0",
                        fontWeight: c.bold ? 700 : 500,
                        textAlign: c.align || "left",
                        borderBottom: "1px solid #132841",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {c.render ? c.render(row) : row[c.key]}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length} style={{ padding: 16, color: "#64748b", textAlign: "center" }}>
                  {empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function MeetingMode() {
  const clock = useClock();
  const { location, setDateRange, setFactory } = useDashboard();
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

  const kpis = data?.kpis || {};
  const standard = data?.standardWaitLabel || STANDARD_LABEL;

  return (
    <div
      style={{
        minHeight: "calc(100vh - 72px)",
        margin: -16,
        padding: 16,
        background: "radial-gradient(ellipse at top, #123056 0%, #07111f 55%, #050b14 100%)",
        color: "#e2e8f0",
        fontFamily: "'Segoe UI', 'DM Sans', sans-serif",
      }}
    >
      <style>{`
        @keyframes mmPulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.45; }
        }
      `}</style>

      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, gap: 12, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: 0.2 }}>VEMS Meeting Mode</div>
          <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>
            Live plant board · Standard wait <b style={{ color: "#38bdf8" }}>{standard}</b>
            {location ? ` · ${String(location).toUpperCase()}` : " · ALL PLANTS"}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <AdminNavbar vehicleNumber="" refetchDashboard={load} onShare={() => {}} onDownload={() => {}} />
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: "#86efac", fontWeight: 700 }}>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: "#22c55e",
                boxShadow: "0 0 0 3px #22c55e33",
                animation: "mmPulse 1.6s ease-in-out infinite",
              }}
            />
            LIVE
          </span>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#cbd5e1", fontVariantNumeric: "tabular-nums" }}>{clock}</div>
        </div>
      </div>

      {loading && !data ? (
        <div style={{ display: "grid", placeItems: "center", minHeight: 360 }}>
          <Spin size="large" />
        </div>
      ) : (
        <>
          {/* KPI row */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
              gap: 10,
              marginBottom: 12,
            }}
          >
            <KpiCard label="Active Trips" value={kpis.activeVehicles} />
            <KpiCard label="Inside Now" value={kpis.insideNow} accent="#4ade80" />
            <KpiCard label="Gate Waiting" value={kpis.outsideWaiting} accent="#fbbf24" />
            <KpiCard label="En Route" value={kpis.enroute} accent="#60a5fa" />
            <KpiCard label="FG Inside" value={kpis.fgVehicles} />
            <KpiCard label="RM Inside" value={kpis.rmVehicles} />
            <KpiCard label="Ready" value={kpis.ready} accent="#a78bfa" />
            <KpiCard label="Over 4 Hrs" value={kpis.overTimeTotal} accent="#f87171" sub={`${kpis.waitingTotal || 0} waiting`} />
          </div>

          {/* Standard vs Actual */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
            <WaitCompareCard title="Gate Waiting — Daily Avg" data={data?.gateWait} standardLabel={standard} />
            <WaitCompareCard title="Plant Waiting — Daily Avg" data={data?.plantWait} standardLabel={standard} />
          </div>

          {/* Charts + tables */}
          <div style={{ display: "grid", gridTemplateColumns: "1.1fr 1fr 1fr", gap: 10, marginBottom: 12 }}>
            <div
              style={{
                background: "linear-gradient(180deg, #102a45 0%, #0b1e34 100%)",
                border: "1px solid #1e3a5f",
                borderRadius: 8,
                padding: 14,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 800, color: "#e2e8f0" }}>Gate Wait — Last 5 Days (Avg)</div>
              <div style={{ fontSize: 10, color: "#64748b", marginTop: 2 }}>From arrived → check-in · red = over {standard}</div>
              <MiniBars rows={data?.dailyGateWait || []} />
            </div>

            <RankTable
              title="Top 10 Longest Waiting Vehicles"
              rows={data?.topWaitTrucks}
              columns={[
                { key: "rank", label: "#", align: "center" },
                { key: "vehicleNumber", label: "Vehicle", bold: true },
                { key: "supplier", label: "Supplier" },
                { key: "factoryName", label: "Plant" },
                {
                  key: "waitLabel",
                  label: "Wait",
                  align: "right",
                  bold: true,
                  danger: "overStandard",
                  render: (r) => r.waitLabel,
                },
              ]}
            />

            <RankTable
              title="Top 10 Suppliers by Avg Wait"
              rows={data?.topWaitSuppliers}
              columns={[
                { key: "rank", label: "#", align: "center" },
                { key: "supplier", label: "Supplier", bold: true },
                { key: "count", label: "N", align: "center" },
                {
                  key: "avgWaitLabel",
                  label: "Avg Wait",
                  align: "right",
                  bold: true,
                  danger: "overStandard",
                  render: (r) => r.avgWaitLabel,
                },
              ]}
            />
          </div>

          {/* Bottom status */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "220px 1fr",
              gap: 10,
            }}
          >
            <div
              style={{
                background: "linear-gradient(180deg, #102a45 0%, #0b1e34 100%)",
                border: "1px solid #1e3a5f",
                borderRadius: 8,
                padding: 14,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 10 }}>Today</div>
              <div style={{ display: "grid", gap: 8 }}>
                {[
                  ["Begins", data?.today?.begins],
                  ["Arrived", data?.today?.arrived],
                  ["Check-ins", data?.today?.checkins],
                  ["Check-outs", data?.today?.checkouts],
                ].map(([label, val]) => (
                  <div key={label} style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                    <span style={{ color: "#94a3b8" }}>{label}</span>
                    <b style={{ color: "#f8fafc", fontSize: 16 }}>{val ?? 0}</b>
                  </div>
                ))}
              </div>
            </div>

            <div
              style={{
                background: "linear-gradient(180deg, #102a45 0%, #0b1e34 100%)",
                border: "1px solid #1e3a5f",
                borderRadius: 8,
                padding: 14,
                overflow: "auto",
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 10 }}>
                Plant Status — Over {standard} / Worst Vehicle
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
                  gap: 8,
                }}
              >
                {(data?.factoryStatus || []).slice(0, 12).map((f) => (
                  <div
                    key={f.factoryId}
                    style={{
                      background: "#0a1929",
                      border: `1px solid ${f.overTimeCount ? "#7f1d1d" : "#1e3a5f"}`,
                      borderRadius: 6,
                      padding: "10px 12px",
                    }}
                  >
                    <div style={{ fontSize: 12, fontWeight: 800, color: "#e2e8f0" }}>{f.factoryName}</div>
                    <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 4 }}>
                      Waiting {f.waitingCount} · Over{" "}
                      <b style={{ color: f.overTimeCount ? "#f87171" : "#4ade80" }}>{f.overTimeCount}</b>
                    </div>
                    <div style={{ fontSize: 11, marginTop: 6, color: "#cbd5e1" }}>
                      {f.worstVehicle ? (
                        <>
                          Worst: <b>{f.worstVehicle}</b>{" "}
                          <span style={{ color: "#f87171" }}>{f.worstWaitLabel}</span>
                        </>
                      ) : (
                        <span style={{ color: "#64748b" }}>No waiters</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
