import { useCallback, useEffect, useMemo, useState } from "react";
import { Spin, Select, message } from "antd";
import api from "../../../../../services/API/Api/api";
import { useDashboard } from "../../../../Global/Dashboard-Context/DashboardProvider";

const REFRESH_MS = 30_000;
const STANDARD = "04:00:00";

const LOCATION_OPTIONS = [
  { value: undefined, label: "All Plants" },
  { value: "SUPA", label: "Supa" },
  { value: "BHIWADI", label: "Bhiwadi" },
  { value: "KAROLI", label: "Karoli" },
];

const card = {
  background: "#fff",
  border: "1px solid #e5e7eb",
  borderRadius: 6,
  boxShadow: "0 1px 2px rgba(15,23,42,0.06)",
};

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const date = now.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  const time = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true });
  return `${date} | ${time}`;
}

function TopKpi({ title, value, sub, iconBg = "#dbeafe", icon = "🚚" }) {
  return (
    <div style={{ ...card, padding: "8px 10px", display: "flex", gap: 10, alignItems: "center", minHeight: 64 }}>
      <div
        style={{
          width: 40,
          height: 40,
          borderRadius: 8,
          background: iconBg,
          display: "grid",
          placeItems: "center",
          fontSize: 18,
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 11, color: "#6b7280", fontWeight: 600, whiteSpace: "nowrap" }}>{title}</div>
        <div style={{ fontSize: 22, fontWeight: 800, color: "#111827", lineHeight: 1.1 }}>{value ?? 0}</div>
        {sub ? <div style={{ fontSize: 10, color: "#9ca3af" }}>{sub}</div> : null}
      </div>
    </div>
  );
}

function StdActualCard({ title, data }) {
  const over = data?.overTimeCount || 0;
  return (
    <div style={{ ...card, padding: "8px 10px" }}>
      <div style={{ fontSize: 12, fontWeight: 800, color: "#1f2937", marginBottom: 6 }}>{title}</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
        <div style={{ background: "#f0f9ff", borderRadius: 4, padding: "6px 8px" }}>
          <div style={{ fontSize: 9, color: "#64748b", fontWeight: 700 }}>Standard Time</div>
          <div style={{ fontSize: 15, fontWeight: 800, color: "#0369a1" }}>{STANDARD}</div>
        </div>
        <div style={{ background: "#f8fafc", borderRadius: 4, padding: "6px 8px" }}>
          <div style={{ fontSize: 9, color: "#64748b", fontWeight: 700 }}>Actual Time</div>
          <div style={{ fontSize: 15, fontWeight: 800, color: "#111827" }}>{data?.actualAvgLabel || "00:00:00"}</div>
        </div>
        <div style={{ background: over ? "#fef2f2" : "#f0fdf4", borderRadius: 4, padding: "6px 8px" }}>
          <div style={{ fontSize: 9, color: "#64748b", fontWeight: 700 }}>Over Time</div>
          <div style={{ fontSize: 15, fontWeight: 800, color: over ? "#dc2626" : "#16a34a" }}>{over}</div>
        </div>
      </div>
    </div>
  );
}

function DailyBars({ title, rows }) {
  const max = Math.max(...(rows || []).map((r) => r.avgMs || 0), 1);
  return (
    <div style={{ ...card, padding: "8px 10px", height: "100%" }}>
      <div style={{ fontSize: 11, fontWeight: 800, color: "#1f2937" }}>{title}</div>
      <div style={{ fontSize: 9, color: "#9ca3af", marginBottom: 4 }}>Daily Avg (last 5 days)</div>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 72 }}>
        {(rows || []).map((r) => {
          const h = Math.max(4, Math.round(((r.avgMs || 0) / max) * 56));
          return (
            <div key={r.day} style={{ flex: 1, textAlign: "center" }}>
              <div style={{ fontSize: 8, color: "#6b7280", marginBottom: 2, fontWeight: 600 }}>
                {(r.avgLabel || "00:00:00").slice(0, 5)}
              </div>
              <div
                style={{
                  height: h,
                  width: "78%",
                  margin: "0 auto",
                  borderRadius: "3px 3px 0 0",
                  background: r.overStandard ? "#f87171" : "#60a5fa",
                }}
              />
              <div style={{ fontSize: 9, fontWeight: 700, color: "#374151", marginTop: 2 }}>{r.label}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TopList({ title, rows, leftKey, rightKey, rightDanger }) {
  return (
    <div style={{ ...card, padding: 0, height: "100%", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <div
        style={{
          padding: "6px 8px",
          borderBottom: "1px solid #e5e7eb",
          fontSize: 11,
          fontWeight: 800,
          color: "#1f2937",
          background: "#fafafa",
        }}
      >
        {title}
      </div>
      <div style={{ overflow: "hidden", flex: 1 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10 }}>
          <tbody>
            {(rows || []).slice(0, 10).map((r, i) => (
              <tr key={r.rank || i} style={{ background: i % 2 ? "#f9fafb" : "#fff" }}>
                <td style={{ padding: "3px 6px", width: 18, color: "#9ca3af", fontWeight: 700 }}>{i + 1}</td>
                <td style={{ padding: "3px 4px", color: "#111827", fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 110 }}>
                  {r[leftKey]}
                </td>
                <td style={{ padding: "3px 6px", textAlign: "right" }}>
                  <span
                    style={{
                      display: "inline-block",
                      padding: "1px 6px",
                      borderRadius: 10,
                      fontWeight: 800,
                      fontSize: 10,
                      background: rightDanger && r[rightDanger] ? "#fee2e2" : "#e0f2fe",
                      color: rightDanger && r[rightDanger] ? "#dc2626" : "#0369a1",
                    }}
                  >
                    {r[rightKey]}
                  </span>
                </td>
              </tr>
            ))}
            {!rows?.length ? (
              <tr>
                <td colSpan={3} style={{ padding: 10, textAlign: "center", color: "#9ca3af" }}>
                  No data
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FooterStat({ label, value, danger }) {
  return (
    <div style={{ textAlign: "center", padding: "0 6px" }}>
      <div style={{ fontSize: 9, color: "#6b7280", fontWeight: 700 }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 800, color: danger ? "#dc2626" : "#111827" }}>{value ?? 0}</div>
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
  const factories = data?.factoryStatus || [];

  const overByPlant = useMemo(
    () => factories.filter((f) => f.overTimeCount > 0).slice(0, 6),
    [factories]
  );

  const worstCards = useMemo(() => factories.slice(0, 3), [factories]);

  return (
    <div
      style={{
        margin: -16,
        height: "calc(100vh - 64px)",
        overflow: "hidden",
        background: "#eef1f5",
        color: "#111827",
        fontFamily: "'Segoe UI', Tahoma, sans-serif",
        display: "flex",
        flexDirection: "column",
        padding: 8,
        gap: 6,
        boxSizing: "border-box",
      }}
    >
      {/* Header — LG style */}
      <div
        style={{
          ...card,
          padding: "6px 10px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <img
            src="https://cms-complaint-avidence.s3.eu-north-1.amazonaws.com/pg-logo-Photoroom.png"
            alt="PG"
            style={{ width: 28, height: 28, objectFit: "contain" }}
          />
          <div>
            <div style={{ fontSize: 14, fontWeight: 800, color: "#0f172a", lineHeight: 1.1 }}>
              VEMS Meeting Mode
            </div>
            <div style={{ fontSize: 9, color: "#64748b" }}>Smart Vehicle Monitoring · Standard wait {STANDARD}</div>
          </div>
        </div>

        <div style={{ fontSize: 13, fontWeight: 700, color: "#334155", fontVariantNumeric: "tabular-nums" }}>
          {clock}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              fontSize: 10,
              fontWeight: 800,
              color: "#16a34a",
              background: "#dcfce7",
              padding: "3px 8px",
              borderRadius: 4,
            }}
          >
            ● LIVE
          </span>
          <Select
            size="small"
            style={{ width: 120 }}
            placeholder="Location"
            allowClear
            options={LOCATION_OPTIONS.filter((o) => o.value)}
            value={location || undefined}
            onChange={(v) => setLocation?.(v || null)}
            getPopupContainer={() => document.body}
          />
        </div>
      </div>

      {loading && !data ? (
        <div style={{ flex: 1, display: "grid", placeItems: "center" }}>
          <Spin size="large" />
        </div>
      ) : (
        <>
          {/* Top KPIs */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 6, flexShrink: 0 }}>
            <TopKpi title="Total Active" value={k.activeVehicles} icon="🚛" iconBg="#dbeafe" />
            <TopKpi title="Inside Now" value={k.insideNow} sub={`Ready ${k.ready || 0}`} icon="🏭" iconBg="#dcfce7" />
            <TopKpi title="Gate Waiting" value={k.outsideWaiting} icon="⏳" iconBg="#fef3c7" />
            <TopKpi title="Over 4 Hrs" value={k.overTimeTotal} sub={`${k.waitingTotal || 0} waiting`} icon="⚠️" iconBg="#fee2e2" />
            <TopKpi title="Suppliers" value={k.suppliers} icon="👥" iconBg="#ede9fe" />
          </div>

          {/* Main grid: charts left + 4 top lists right */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              display: "grid",
              gridTemplateColumns: "1.15fr 1.15fr 0.85fr 0.95fr",
              gridTemplateRows: "auto 1fr 1fr",
              gap: 6,
            }}
          >
            <div style={{ gridColumn: "1", gridRow: "1" }}>
              <StdActualCard title="Gate Waiting (Outside)" data={data?.gateWait} />
            </div>
            <div style={{ gridColumn: "2", gridRow: "1" }}>
              <StdActualCard title="Plant Waiting (Inside)" data={data?.plantWait} />
            </div>

            <div style={{ gridColumn: "3", gridRow: "1 / span 3" }}>
              <TopList
                title="Avg Wait Top 10 Suppliers"
                rows={data?.topWaitSuppliers}
                leftKey="supplier"
                rightKey="avgWaitLabel"
                rightDanger="overStandard"
              />
            </div>
            <div style={{ gridColumn: "4", gridRow: "1 / span 3" }}>
              <TopList
                title="Wait Top 10 Trucks"
                rows={data?.topWaitTrucks}
                leftKey="vehicleNumber"
                rightKey="waitLabel"
                rightDanger="overStandard"
              />
            </div>

            <div style={{ gridColumn: "1", gridRow: "2 / span 2" }}>
              <DailyBars title="Gate Wait — Daily Avg" rows={data?.dailyGateWait} />
            </div>
            <div style={{ gridColumn: "2", gridRow: "2 / span 2" }}>
              <div style={{ ...card, padding: "8px 10px", height: "100%", boxSizing: "border-box" }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#1f2937" }}>Plant Snapshot</div>
                <div style={{ fontSize: 9, color: "#9ca3af", marginBottom: 6 }}>FG / RM / Enroute / Over 4 Hrs</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                  {[
                    ["FG Inside", k.fgVehicles, "#0369a1"],
                    ["RM Inside", k.rmVehicles, "#7c3aed"],
                    ["En Route", k.enroute, "#2563eb"],
                    ["Over 4 Hrs", k.overTimeTotal, "#dc2626"],
                  ].map(([label, val, color]) => (
                    <div key={label} style={{ background: "#f8fafc", borderRadius: 4, padding: "8px 10px" }}>
                      <div style={{ fontSize: 10, color: "#6b7280", fontWeight: 700 }}>{label}</div>
                      <div style={{ fontSize: 22, fontWeight: 800, color }}>{val ?? 0}</div>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 8, fontSize: 10, color: "#64748b" }}>
                  Gate waiting now: <b>{data?.gateWait?.waitingCount || 0}</b> · Plant waiting:{" "}
                  <b>{data?.plantWait?.waitingCount || 0}</b>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom footer row — LG style */}
          <div
            style={{
              flexShrink: 0,
              display: "grid",
              gridTemplateColumns: "1.2fr 1fr 1fr 1fr 1fr",
              gap: 6,
            }}
          >
            <div style={{ ...card, padding: "6px 8px", display: "flex", alignItems: "center", justifyContent: "space-around" }}>
              <FooterStat label="Today Begin" value={data?.today?.begins} />
              <FooterStat label="Check IN" value={data?.today?.checkins} />
              <FooterStat label="Check OUT" value={data?.today?.checkouts} />
              <FooterStat label="Inside" value={k.insideNow} />
            </div>

            <div style={{ ...card, padding: "6px 8px" }}>
              <div style={{ fontSize: 10, fontWeight: 800, marginBottom: 4 }}>Vehicles Over 4 Hrs</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {overByPlant.length ? (
                  overByPlant.map((f) => (
                    <div key={f.factoryId} style={{ fontSize: 10 }}>
                      <span style={{ color: "#6b7280" }}>{f.factoryName}: </span>
                      <b style={{ color: "#dc2626" }}>{f.overTimeCount}</b>
                    </div>
                  ))
                ) : (
                  <span style={{ fontSize: 10, color: "#9ca3af" }}>None</span>
                )}
              </div>
            </div>

            {worstCards.map((f) => (
              <div
                key={f.factoryId}
                style={{
                  ...card,
                  padding: "6px 8px",
                  borderColor: f.worstVehicle ? "#fecaca" : "#e5e7eb",
                  background: f.worstVehicle ? "#fff7f7" : "#fff",
                }}
              >
                <div style={{ fontSize: 10, fontWeight: 800 }}>{f.factoryName}</div>
                {f.worstVehicle ? (
                  <>
                    <div style={{ fontSize: 12, fontWeight: 800, color: "#111827" }}>{f.worstVehicle}</div>
                    <div style={{ fontSize: 11, fontWeight: 800, color: "#dc2626" }}>{f.worstWaitLabel}</div>
                  </>
                ) : (
                  <div style={{ fontSize: 10, color: "#9ca3af", marginTop: 4 }}>No Vehicle / No delay</div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
