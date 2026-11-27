/**
 * The BISU letterhead and A4 sheet used by the office's printed forms
 * (F-ADF-MIS-004 checklist, F-ADF-MIS-005 maintenance schedule).
 */
export const SHEET_CSS = `
.fs{font-family:Arial,Helvetica,sans-serif;color:#000;font-size:10pt;line-height:1.4}
.fs-page{width:210mm;min-height:297mm;padding:14mm 20mm 12mm;margin:0 auto 8mm;background:#fff;display:flex;flex-direction:column}
.fs-hdr{display:flex;align-items:center;gap:4mm}
.fs-hdr .seal{width:21mm;height:21mm;object-fit:contain}
.fs-hdr .txt{flex:1;font-size:10.5pt;line-height:1.3;white-space:nowrap}
.fs-hdr .txt b{font-size:12.5pt}
.fs-hdr .office{display:inline-block;border-bottom:1px solid #000;padding-right:6mm}
.fs-hdr .core{font-family:"Times New Roman",Times,serif;font-style:italic;font-size:10.5pt}
.fs-hdr .right{display:flex;align-items:center;gap:2.5mm}
.fs-hdr .bp{height:18mm;width:auto}
.fs-hdr .iso{height:16mm;width:auto}
.fs h1{text-align:center;font-size:14pt;font-weight:700;margin:8mm 0 5mm}
.fs-ftr{margin-top:auto;padding-top:6mm;font-size:8pt}
.fs-box{display:inline-block;width:3.4mm;height:3.4mm;border:1px solid #000;margin-right:1.8mm;vertical-align:-.4mm;position:relative;flex:none}
.fs-box.on::after{content:"";position:absolute;left:.95mm;top:.1mm;width:1.1mm;height:2.2mm;border:solid #000;border-width:0 .45mm .45mm 0;transform:rotate(45deg)}
@media screen{.fs{overflow-x:auto;padding:0 16px 8px}.fs-page{box-shadow:0 8px 30px -12px rgba(16,24,40,.35)}}
@page{size:A4;margin:0}
@media print{.fs-page{margin:0;height:296mm;min-height:0;overflow:hidden;box-shadow:none;break-after:page}.fs-page:last-child{break-after:auto}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
`;

export function SheetHeader() {
  return (
    <header className="fs-hdr">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="seal" src="/form/bisu-seal.png" alt="BISU seal" />
      <div className="txt">
        <div>Republic of the Philippines</div>
        <b>BOHOL ISLAND STATE UNIVERSITY</b>
        <div>Cogtong, Candijay, 6312, Bohol, Philippines</div>
        <div>
          Office of the <span className="office">Management Information System</span>
        </div>
        <div className="core">
          <b>B</b>alance | <b>I</b>ntegrity | <b>S</b>tewardship | <b>U</b>prightness
        </div>
      </div>
      <div className="right">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="bp" src="/form/bagong-pilipinas.png" alt="Bagong Pilipinas" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="iso" src="/form/iso-certified.jpg" alt="ISO 9001:2015 certified" />
      </div>
    </header>
  );
}

export function SheetBox({ on }: { on: boolean }) {
  return <span className={`fs-box${on ? " on" : ""}`} aria-label={on ? "checked" : "not checked"} />;
}

export function SheetFooter({ form, page = 1, pages = 1 }: { form: string; page?: number; pages?: number }) {
  return (
    <footer className="fs-ftr">
      {form} &nbsp;| &nbsp;Rev. 2 &nbsp;| &nbsp;07/01/24 &nbsp;| &nbsp;Page {page} of {pages}
    </footer>
  );
}
