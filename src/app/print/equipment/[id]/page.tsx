import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import QRCode from "qrcode";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { EQUIPMENT_CONDITION } from "@/lib/mis-tools";
import { PrintButton } from "../../[code]/print-button";

export const metadata: Metadata = { title: "Equipment sticker", robots: { index: false } };

const shortDate = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", month: "2-digit", day: "2-digit", year: "numeric" });
const amount = new Intl.NumberFormat("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const CSS = `
.stk{font-family:Arial,Helvetica,sans-serif;color:#000}
.stk-tag{width:95mm;border:2px solid #1d4ed8;font-size:9.5pt;background:#fff}
.stk-tag .top{text-align:center;padding:2mm 0;border-bottom:2px solid #1d4ed8;color:#1d4ed8}
.stk-tag .top b{display:block;font-size:17pt;letter-spacing:5px}
.stk-tag .top span{font-size:9pt;font-weight:600}
.stk-tag table{width:100%;border-collapse:collapse}
.stk-tag td{border:1px solid #1d4ed8;padding:1mm 1.5mm;vertical-align:top;color:#1d4ed8;font-weight:600}
.stk-tag td span{color:#000;font-weight:400}
.stk-tag td.v{color:#000;font-weight:400}
.stk-tag .art{min-height:10mm}
.stk-tag .foot{background:#1d4ed8;color:#fff;text-align:center;font-weight:700;letter-spacing:3px;padding:1mm 0;font-size:9pt}
.stk-qr{width:90mm;border:2px solid #1a1a1a;border-radius:2mm;overflow:hidden;background:#fff}
.stk-qr .top{background:#1d3a6b;color:#fff;text-align:center;padding:1.2mm 1mm .8mm;font-size:6.5pt;font-weight:700;letter-spacing:.6px}
.stk-qr .body{display:flex;gap:2.5mm;padding:2mm 2.5mm;align-items:flex-start}
.stk-qr .info{flex:1;min-width:0;font-size:7pt;color:#555;line-height:1.3}
.stk-qr .info .n{font-size:8.5pt;font-weight:700;color:#1a1a1a}
.stk-qr .info .t{font-size:10pt;font-weight:700;color:#1d3a6b;margin-bottom:.8mm}
.stk-qr .info .s{font-size:7.5pt;font-weight:600;color:#333}
.stk-qr .code{flex:none;text-align:center;font-size:5.5pt;color:#999}
.stk-qr .code svg{width:22mm;height:22mm;display:block}
.stk-qr .void{background:repeating-linear-gradient(45deg,#c00,#c00 6px,#900 6px,#900 12px);color:#fff;text-align:center;padding:1mm;font-size:7pt;font-weight:900;letter-spacing:2px}
@page{size:A4;margin:12mm}
@media print{.stk-qr .top,.stk-qr .void,.stk-tag .foot{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
`;

export default async function StickerPage({ params }: PageProps<"/print/equipment/[id]">) {
  await requireUser(["technician", "admin"]);
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const { equipment, departments } = schema;
  const [row] = await db
    .select({ e: equipment, office: departments.name })
    .from(equipment)
    .leftJoin(departments, eq(equipment.departmentId, departments.id))
    .where(eq(equipment.id, id))
    .limit(1);
  if (!row) notFound();
  const e = row.e;
  const qrText = [e.propertyNo, e.name, e.serialNo, row.office].filter(Boolean).join(" | ") || "BISU Asset";
  const qr = await QRCode.toString(qrText, { type: "svg", margin: 0, errorCorrectionLevel: "M" });

  return (
    <div className="min-h-screen bg-border py-8 print:bg-white print:py-0">
      <style>{CSS}</style>
      <div className="no-print mx-auto mb-4 flex max-w-3xl items-center justify-between gap-2 px-4">
        <p className="text-sm text-muted-foreground">Print on sticker paper and cut along the borders.</p>
        <PrintButton />
      </div>
      <div className="stk mx-auto flex max-w-3xl flex-wrap items-start justify-center gap-8 px-4 print:justify-start">
        <section aria-label="Inventory tag" className="stk-tag">
          <div className="top">
            <b>B I S U</b>
            <span>Candijay Campus, Candijay, Bohol</span>
          </div>
          <table>
            <tbody>
              <tr>
                <td style={{ width: "50%" }}>Classification :</td>
                <td className="v">{e.type}</td>
              </tr>
              <tr>
                <td>Property Number:</td>
                <td className="v">{e.propertyNo || e.serialNo || ""}</td>
              </tr>
              <tr>
                <td colSpan={2}>Article and Description:</td>
              </tr>
              <tr>
                <td colSpan={2} className="v art">
                  {e.name}
                  {e.description ? ` — ${e.description}` : ""}
                </td>
              </tr>
              <tr>
                <td>
                  Date Acquired: <span>{e.purchaseDate ? shortDate.format(new Date(`${e.purchaseDate}T00:00:00+08:00`)) : ""}</span>
                </td>
                <td>
                  AMOUNT: <span>{e.purchaseCost ? amount.format(Number(e.purchaseCost)) : ""}</span>
                </td>
              </tr>
              <tr>
                <td>
                  M.R. To: <span>{e.holderName || row.office || ""}</span>
                </td>
                <td>
                  Location: <span>{e.location || row.office || ""}</span>
                </td>
              </tr>
              <tr>
                <td>Inventory Date:</td>
                <td>By:</td>
              </tr>
              <tr>
                <td colSpan={2}>
                  Condition : <span>{EQUIPMENT_CONDITION[e.status]}</span>
                </td>
              </tr>
            </tbody>
          </table>
          <div className="foot">PLEASE DO NOT REMOVE</div>
        </section>

        <section aria-label="Warranty and QR sticker" className="stk-qr">
          <div className="top">BOHOL ISLAND STATE UNIVERSITY — CANDIJAY CAMPUS</div>
          <div className="body">
            <div className="info">
              <div className="n">{e.name}</div>
              <div>{e.type}</div>
              <div style={{ marginTop: "1mm" }}>Property No.</div>
              <div className="t">{e.propertyNo || "—"}</div>
              <div>Serial No.</div>
              <div className="s">{e.serialNo || "—"}</div>
              {row.office && <div style={{ marginTop: ".8mm" }}>Office: {row.office}</div>}
            </div>
            <div className="code">
              <div dangerouslySetInnerHTML={{ __html: qr }} />
              Scan for info
            </div>
          </div>
          <div className="void">✦ VOID WHEN REMOVED ✦</div>
        </section>
      </div>
    </div>
  );
}
