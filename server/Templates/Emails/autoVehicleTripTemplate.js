const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function sectionTable(section) {
  const rows = (section.rows || [])
    .map(
      (r, i) => `
    <tr>
      <td style="padding:8px 10px;border:1px solid #bfdbfe;text-align:center;">${i + 1}</td>
      <td style="padding:8px 10px;border:1px solid #bfdbfe;">${esc(r.vehicleNumber)}</td>
      <td style="padding:8px 10px;border:1px solid #bfdbfe;">${esc(r.driverName || "—")}</td>
      <td style="padding:8px 10px;border:1px solid #bfdbfe;text-align:center;font-weight:600;">${Number(r.tripCount) || 0}</td>
      <td style="padding:8px 10px;border:1px solid #bfdbfe;color:#b91c1c;">${esc(r.reason || "")}</td>
    </tr>`
    )
    .join("");

  return `
  <table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;margin:0 0 22px;font-family:Arial,sans-serif;font-size:13px;">
    <tr>
      <td colspan="4" style="background:#dbeafe;padding:10px 12px;border:1px solid #93c5fd;font-weight:700;letter-spacing:0.3px;">
        ${esc(section.title)}
      </td>
      <td style="background:#dbeafe;padding:10px 12px;border:1px solid #93c5fd;text-align:right;font-weight:700;white-space:nowrap;">
        ${esc(section.dateLabel)}
      </td>
    </tr>
    <tr style="background:#eff6ff;">
      <th style="padding:8px 10px;border:1px solid #93c5fd;text-align:center;width:56px;">Sr.No</th>
      <th style="padding:8px 10px;border:1px solid #93c5fd;text-align:left;">Vehicle No.</th>
      <th style="padding:8px 10px;border:1px solid #93c5fd;text-align:left;">Driver's Name</th>
      <th style="padding:8px 10px;border:1px solid #93c5fd;text-align:center;">Total Trip</th>
      <th style="padding:8px 10px;border:1px solid #93c5fd;text-align:left;">Reason</th>
    </tr>
    ${rows || `<tr><td colspan="5" style="padding:12px;border:1px solid #bfdbfe;color:#64748b;">No vehicles for this plant</td></tr>`}
    <tr style="background:#93c5fd;">
      <td colspan="3" style="padding:9px 10px;border:1px solid #60a5fa;font-weight:800;text-align:right;">TOTAL TRIP</td>
      <td style="padding:9px 10px;border:1px solid #60a5fa;font-weight:800;text-align:center;">${Number(section.totalTrips) || 0}</td>
      <td style="padding:9px 10px;border:1px solid #60a5fa;"></td>
    </tr>
  </table>`;
}

export function autoVehicleTripTemplate(payload) {
  const {
    greeting = "Dear Sir,",
    introText = "",
    dateLabel = "",
    sections = [],
    signOffName = "",
  } = payload;

  const intro = String(introText || "").replace(/\{\{\s*date\s*\}\}/gi, dateLabel);

  return {
    subject: `Interunit Vehicle Trip Data — ${dateLabel}`,
    html: `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:820px;margin:0 auto;color:#0f172a;line-height:1.45;">
        <p style="margin:0 0 12px;font-size:14px;">${esc(greeting)}</p>
        <p style="margin:0 0 20px;font-size:14px;">${esc(intro)}</p>
        ${sections.map(sectionTable).join("")}
        <p style="margin:18px 0 4px;font-size:14px;">Thanks &amp; Regards,</p>
        <p style="margin:0;font-size:14px;font-weight:700;">${esc(signOffName || "VEMS Auto Report")}</p>
      </div>
    `,
  };
}
