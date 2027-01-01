export const SAMPLES = [
  {
    id: "pdf-invoice",
    title: "PDF Invoice",
    format: "pdf",
    badge: "PDF",
    badgeColor: "#ff4d6a",
    description: "A professional invoice with line items, totals, and footer.",
    explanation: [
      { line: "PDFDocument.create()", text: "Creates a blank PDF document in memory." },
      { line: "page.drawText()", text: "Draws text at exact x/y coordinates (in points, from bottom-left)." },
      { line: "rgb(r, g, b)", text: "Colors are 0–1 floats. rgb(0.1, 0.4, 0.9) = blue." },
      { line: "embedFont(StandardFonts.Helvetica)", text: "Embeds a standard font — no external file needed." },
      { line: "page.drawLine()", text: "Draws a line between two points. Used here for the invoice table separator." },
    ],
    filename: "invoice",
    code: `// PDF Invoice using pdf-lib
const pdfDoc = await PDFDocument.create();
const page = pdfDoc.addPage([595, 842]); // A4
const { width, height } = page.getSize();

const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

const blue = rgb(0.1, 0.3, 0.8);
const gray = rgb(0.5, 0.5, 0.5);
const black = rgb(0.1, 0.1, 0.1);
const light = rgb(0.95, 0.95, 0.97);

// Header
page.drawRectangle({ x: 0, y: height - 100, width, height: 100, color: blue });
page.drawText("INVOICE", { x: 40, y: height - 48, size: 28, font: fontBold, color: rgb(1,1,1) });
page.drawText("#INV-2024-001", { x: 40, y: height - 70, size: 11, font, color: rgb(0.8,0.8,1) });

// Company info (right)
page.drawText("Acme Corp", { x: width - 200, y: height - 42, size: 13, font: fontBold, color: rgb(1,1,1) });
page.drawText("hello@acme.io", { x: width - 200, y: height - 60, size: 10, font, color: rgb(0.8,0.8,1) });
page.drawText("123 Dev Street, Code City", { x: width - 200, y: height - 76, size: 10, font, color: rgb(0.8,0.8,1) });

// Bill to
page.drawText("BILL TO", { x: 40, y: height - 135, size: 9, font: fontBold, color: gray });
page.drawText("Jane Developer", { x: 40, y: height - 152, size: 13, font: fontBold, color: black });
page.drawText("jane@client.com", { x: 40, y: height - 168, size: 11, font, color: gray });

// Dates
page.drawText("DATE", { x: 400, y: height - 135, size: 9, font: fontBold, color: gray });
page.drawText("12 Jun 2024", { x: 400, y: height - 152, size: 11, font, color: black });
page.drawText("DUE DATE", { x: 400, y: height - 172, size: 9, font: fontBold, color: gray });
page.drawText("26 Jun 2024", { x: 400, y: height - 188, size: 11, font, color: black });

// Table header
const tableY = height - 240;
page.drawRectangle({ x: 40, y: tableY, width: width - 80, height: 28, color: rgb(0.12, 0.12, 0.18) });
page.drawText("DESCRIPTION", { x: 52, y: tableY + 9, size: 9, font: fontBold, color: rgb(0.7,0.7,0.9) });
page.drawText("QTY", { x: 340, y: tableY + 9, size: 9, font: fontBold, color: rgb(0.7,0.7,0.9) });
page.drawText("RATE", { x: 400, y: tableY + 9, size: 9, font: fontBold, color: rgb(0.7,0.7,0.9) });
page.drawText("AMOUNT", { x: 475, y: tableY + 9, size: 9, font: fontBold, color: rgb(0.7,0.7,0.9) });

// Table rows
const items = [
  { desc: "Frontend Development", qty: 20, rate: 150 },
  { desc: "API Integration", qty: 8, rate: 150 },
  { desc: "UI/UX Consulting", qty: 5, rate: 180 },
  { desc: "Code Review & Testing", qty: 10, rate: 120 },
];

let rowY = tableY - 28;
let subtotal = 0;
items.forEach((item, i) => {
  const amount = item.qty * item.rate;
  subtotal += amount;
  if (i % 2 === 1) {
    page.drawRectangle({ x: 40, y: rowY - 4, width: width - 80, height: 26, color: rgb(0.97, 0.97, 0.99) });
  }
  page.drawText(item.desc, { x: 52, y: rowY + 5, size: 11, font, color: black });
  page.drawText(String(item.qty), { x: 348, y: rowY + 5, size: 11, font, color: black });
  page.drawText(\`$\${item.rate}\`, { x: 400, y: rowY + 5, size: 11, font, color: black });
  page.drawText(\`$\${amount.toLocaleString()}\`, { x: 470, y: rowY + 5, size: 11, font: fontBold, color: black });
  rowY -= 28;
});

// Divider
page.drawLine({ start: { x: 40, y: rowY + 10 }, end: { x: width - 40, y: rowY + 10 }, thickness: 1, color: rgb(0.85,0.85,0.9) });

// Totals
const tax = subtotal * 0.1;
const total = subtotal + tax;
rowY -= 15;
page.drawText("Subtotal", { x: 380, y: rowY, size: 11, font, color: gray });
page.drawText(\`$\${subtotal.toLocaleString()}\`, { x: 470, y: rowY, size: 11, font, color: black });
rowY -= 22;
page.drawText("Tax (10%)", { x: 380, y: rowY, size: 11, font, color: gray });
page.drawText(\`$\${tax.toLocaleString()}\`, { x: 470, y: rowY, size: 11, font, color: black });
rowY -= 28;
page.drawRectangle({ x: 360, y: rowY - 4, width: width - 400, height: 28, color: blue });
page.drawText("TOTAL", { x: 380, y: rowY + 6, size: 12, font: fontBold, color: rgb(1,1,1) });
page.drawText(\`$\${total.toLocaleString()}\`, { x: 462, y: rowY + 6, size: 12, font: fontBold, color: rgb(1,1,1) });

// Footer
page.drawText("Thank you for your business!", { x: 40, y: 60, size: 12, font: fontBold, color: blue });
page.drawText("Payment due within 14 days. Bank transfer or PayPal accepted.", { x: 40, y: 42, size: 9, font, color: gray });
`,
  },

  {
    id: "docx-resume",
    title: "Word Resume",
    format: "docx",
    badge: "DOCX",
    badgeColor: "#4db8ff",
    description: "A clean two-column resume with skills, experience, and education.",
    explanation: [
      { line: "new Document({ sections })", text: "The top-level container. Everything lives inside sections." },
      { line: "new Paragraph({ children })", text: "A paragraph holds inline content (TextRun, ImageRun, etc.)." },
      { line: "new TextRun({ text, bold, color })", text: "Inline styled text. Multiple TextRuns can live in one Paragraph." },
      { line: "HeadingLevel.HEADING_1", text: "Semantic heading levels — important for accessibility and Word's outline view." },
      { line: "spacing: { after: 200 }", text: "Spacing is in twentieths of a point (twips). 200 twips ≈ 14px." },
    ],
    filename: "resume",
    code: `// Word Resume using docx
const { AlignmentType: A, HeadingLevel: H, BorderStyle } = { 
  AlignmentType: { LEFT: "left", CENTER: "center", RIGHT: "right", JUSTIFIED: "both" },
  HeadingLevel: { HEADING_1: "Heading1", HEADING_2: "Heading2" },
  BorderStyle: { SINGLE: "single", NONE: "none" }
};

function heading(text, level = 1) {
  return new Paragraph({
    text,
    heading: level === 1 ? "Heading1" : "Heading2",
    spacing: { before: 300, after: 100 },
  });
}

function bullet(text) {
  return new Paragraph({
    children: [new TextRun({ text: "▸  " + text, size: 22, font: "Calibri" })],
    spacing: { after: 80 },
    indent: { left: 200 },
  });
}

function divider() {
  return new Paragraph({
    children: [new TextRun({ text: "" })],
    border: { bottom: { color: "E2E8F0", size: 6, space: 1, style: "single" } },
    spacing: { after: 160 },
  });
}

const doc = new Document({
  styles: {
    paragraphStyles: [
      {
        id: "Heading1",
        name: "Heading 1",
        basedOn: "Normal",
        run: { size: 32, bold: true, color: "1E293B", font: "Calibri" },
        paragraph: { spacing: { after: 100 } },
      },
      {
        id: "Heading2",
        name: "Heading 2",
        basedOn: "Normal",
        run: { size: 24, bold: true, color: "3B82F6", font: "Calibri" },
        paragraph: { spacing: { before: 260, after: 80 } },
      },
    ],
  },
  sections: [{
    properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 900, right: 1000, bottom: 900, left: 1000 } } },
    children: [
      // Name & title
      new Paragraph({
        children: [new TextRun({ text: "Alex Chen", bold: true, size: 52, font: "Calibri", color: "0F172A" })],
        alignment: "center",
        spacing: { after: 60 },
      }),
      new Paragraph({
        children: [new TextRun({ text: "Senior Software Engineer", size: 28, font: "Calibri", color: "3B82F6" })],
        alignment: "center",
        spacing: { after: 80 },
      }),
      new Paragraph({
        children: [
          new TextRun({ text: "alex@email.com", size: 20, font: "Calibri", color: "64748B" }),
          new TextRun({ text: "  ·  ", size: 20, font: "Calibri", color: "CBD5E1" }),
          new TextRun({ text: "github.com/alexchen", size: 20, font: "Calibri", color: "64748B" }),
          new TextRun({ text: "  ·  ", size: 20, font: "Calibri", color: "CBD5E1" }),
          new TextRun({ text: "San Francisco, CA", size: 20, font: "Calibri", color: "64748B" }),
        ],
        alignment: "center",
        spacing: { after: 200 },
      }),

      divider(),
      heading("Summary", 2),
      new Paragraph({
        children: [new TextRun({
          text: "Software engineer with 6+ years building scalable web applications and developer tools. Passionate about clean APIs, developer experience, and shipping fast without breaking things.",
          size: 22, font: "Calibri", color: "334155"
        })],
        spacing: { after: 120 },
      }),

      divider(),
      heading("Experience", 2),

      new Paragraph({
        children: [
          new TextRun({ text: "Staff Engineer — ", bold: true, size: 24, font: "Calibri", color: "1E293B" }),
          new TextRun({ text: "Vercel", size: 24, font: "Calibri", color: "3B82F6" }),
          new TextRun({ text: "   2022 – Present", size: 20, font: "Calibri", color: "94A3B8" }),
        ],
        spacing: { after: 80 },
      }),
      bullet("Led migration of monorepo build pipeline, reducing CI time by 62%"),
      bullet("Designed and shipped Edge Functions runtime serving 4B+ requests/month"),
      bullet("Mentored 5 engineers across platform and DX teams"),

      new Paragraph({ children: [new TextRun({ text: "" })], spacing: { after: 120 } }),
      new Paragraph({
        children: [
          new TextRun({ text: "Senior Engineer — ", bold: true, size: 24, font: "Calibri", color: "1E293B" }),
          new TextRun({ text: "Stripe", size: 24, font: "Calibri", color: "3B82F6" }),
          new TextRun({ text: "   2019 – 2022", size: 20, font: "Calibri", color: "94A3B8" }),
        ],
        spacing: { after: 80 },
      }),
      bullet("Built Stripe Radar ML rules engine UI — reduced fraud review time by 40%"),
      bullet("Contributed to open-source stripe-node SDK (2.3k GitHub stars)"),
      bullet("Owned onboarding flow serving 15k new merchants/month"),

      divider(),
      heading("Skills", 2),
      new Paragraph({
        children: [
          new TextRun({ text: "Languages: ", bold: true, size: 22, font: "Calibri", color: "1E293B" }),
          new TextRun({ text: "TypeScript, Go, Rust, Python", size: 22, font: "Calibri", color: "475569" }),
        ],
        spacing: { after: 80 },
      }),
      new Paragraph({
        children: [
          new TextRun({ text: "Platforms: ", bold: true, size: 22, font: "Calibri", color: "1E293B" }),
          new TextRun({ text: "React, Next.js, Node.js, PostgreSQL, Redis, K8s", size: 22, font: "Calibri", color: "475569" }),
        ],
        spacing: { after: 80 },
      }),

      divider(),
      heading("Education", 2),
      new Paragraph({
        children: [
          new TextRun({ text: "B.Sc. Computer Science", bold: true, size: 24, font: "Calibri", color: "1E293B" }),
          new TextRun({ text: " — UC Berkeley", size: 24, font: "Calibri", color: "475569" }),
          new TextRun({ text: "  2015 – 2019", size: 20, font: "Calibri", color: "94A3B8" }),
        ],
      }),
    ],
  }],
});
`,
  },

  {
    id: "pptx-presentation",
    title: "Sales Presentation",
    format: "pptx",
    badge: "PPTX",
    badgeColor: "#39d98a",
    description: "A 5-slide sales deck with a title slide, metrics, and CTA.",
    explanation: [
      { line: "new PptxGenJS()", text: "Creates a new presentation. All slides belong to this instance." },
      { line: "pptx.addSlide()", text: "Adds a blank slide. Returns a slide object you add elements to." },
      { line: "slide.addText()", text: "Adds a text box. x/y/w/h are in inches (1 inch = 96px at 96dpi)." },
      { line: "slide.addShape()", text: "Adds rectangles, circles, etc. Used here for background blocks." },
      { line: "pptx.layout = 'LAYOUT_WIDE'", text: "Sets 16:9 widescreen. Default is 4:3. Set this before adding slides." },
    ],
    filename: "presentation",
    code: `// Sales Presentation using PptxGenJS
const pptx = new PptxGenJS();
pptx.layout = "LAYOUT_WIDE"; // 16:9

const DARK = "0A0A0F";
const ACCENT = "6C63FF";
const WHITE = "FFFFFF";
const GRAY = "9090AA";
const GREEN = "39D98A";

// ── Slide 1: Title ──────────────────────────────────────
const s1 = pptx.addSlide();
s1.background = { color: DARK };
s1.addShape("rect", { x: 0, y: 0, w: 0.4, h: 5.63, fill: { color: ACCENT } });
s1.addText("FLAUDE", { x: 0.7, y: 0.8, w: 9, h: 1, fontSize: 52, bold: true, color: WHITE, fontFace: "Arial" });
s1.addText("Turn JavaScript into documents.\\nInstantly. Securely. No setup.", {
  x: 0.7, y: 2.0, w: 8, h: 1.5, fontSize: 22, color: GRAY, fontFace: "Arial", breakLine: true
});
s1.addText("Q3 2024 Product Overview", { x: 0.7, y: 4.5, w: 6, h: 0.5, fontSize: 13, color: ACCENT, fontFace: "Arial" });

// ── Slide 2: Problem ─────────────────────────────────────
const s2 = pptx.addSlide();
s2.background = { color: DARK };
s2.addShape("rect", { x: 0, y: 0, w: "100%", h: 1.2, fill: { color: "0F0F17" } });
s2.addText("The Problem", { x: 0.6, y: 0.3, w: 8, h: 0.6, fontSize: 28, bold: true, color: WHITE, fontFace: "Arial" });

const problems = [
  { icon: "⏱", text: "Teams waste hours in Word/Excel instead of code" },
  { icon: "🔒", text: "Export APIs are clunky, vendor-locked, or expensive" },
  { icon: "📄", text: "Generated docs look generic and off-brand" },
];
problems.forEach((p, i) => {
  const y = 1.6 + i * 1.1;
  s2.addShape("rect", { x: 0.6, y, w: 8.8, h: 0.85, fill: { color: "14141E" }, line: { color: "20202F", width: 1 } });
  s2.addText(p.icon + "  " + p.text, { x: 0.9, y: y + 0.18, w: 8, h: 0.5, fontSize: 17, color: "C0C0D8", fontFace: "Arial" });
});

// ── Slide 3: Solution ─────────────────────────────────────
const s3 = pptx.addSlide();
s3.background = { color: DARK };
s3.addShape("rect", { x: 0, y: 0, w: "100%", h: 1.2, fill: { color: "0F0F17" } });
s3.addText("The Solution", { x: 0.6, y: 0.3, w: 8, h: 0.6, fontSize: 28, bold: true, color: WHITE, fontFace: "Arial" });
s3.addText("Write JS. Get a document.", { x: 0.6, y: 1.4, w: 9, h: 0.6, fontSize: 18, color: ACCENT, fontFace: "Arial" });

const features = ["Sandboxed execution — zero host risk", "PDF · DOCX · PPTX · XLSX", "No storage. Files stream back instantly", "Open source. Self-host or use our API"];
features.forEach((f, i) => {
  s3.addText("✓  " + f, { x: 0.6, y: 2.2 + i * 0.7, w: 9, h: 0.5, fontSize: 16, color: i === 0 ? GREEN : "C0C0D8", fontFace: "Arial" });
});

// ── Slide 4: Metrics ──────────────────────────────────────
const s4 = pptx.addSlide();
s4.background = { color: DARK };
s4.addShape("rect", { x: 0, y: 0, w: "100%", h: 1.2, fill: { color: "0F0F17" } });
s4.addText("Early Numbers", { x: 0.6, y: 0.3, w: 8, h: 0.6, fontSize: 28, bold: true, color: WHITE, fontFace: "Arial" });

const metrics = [
  { value: "12k+", label: "Documents generated" },
  { value: "<800ms", label: "Avg generation time" },
  { value: "0", label: "Security incidents" },
];
metrics.forEach((m, i) => {
  const x = 0.5 + i * 3.1;
  s4.addShape("rect", { x, y: 1.5, w: 2.8, h: 2.2, fill: { color: "14141E" }, line: { color: ACCENT, width: 1 } });
  s4.addText(m.value, { x, y: 1.8, w: 2.8, h: 0.9, fontSize: 36, bold: true, color: ACCENT, fontFace: "Arial", align: "center" });
  s4.addText(m.label, { x, y: 2.8, w: 2.8, h: 0.5, fontSize: 13, color: GRAY, fontFace: "Arial", align: "center" });
});

// ── Slide 5: CTA ─────────────────────────────────────────
const s5 = pptx.addSlide();
s5.background = { color: ACCENT };
s5.addText("Ready to ship?", { x: 0.5, y: 1.5, w: 9, h: 1.2, fontSize: 48, bold: true, color: WHITE, fontFace: "Arial", align: "center" });
s5.addText("flaude.dev  ·  Free to start  ·  No credit card", { x: 0.5, y: 3.2, w: 9, h: 0.6, fontSize: 18, color: "DDDDFF", fontFace: "Arial", align: "center" });
`,
  },

  {
    id: "xlsx-report",
    title: "Excel Report",
    format: "xlsx",
    badge: "XLSX",
    badgeColor: "#ffc845",
    description: "A monthly revenue report with formatted table, totals row, and styled headers.",
    explanation: [
      { line: "new ExcelJS.Workbook()", text: "Creates a new Excel workbook (the .xlsx file)." },
      { line: "workbook.addWorksheet()", text: "Adds a named sheet tab. You can add multiple." },
      { line: "worksheet.columns", text: "Defines column headers and widths. key maps to data object properties." },
      { line: "cell.fill / cell.font", text: "Direct cell styling. Rich API for colors, borders, alignment." },
      { line: "worksheet.addRow()", text: "Appends a row of data. Pass an object matching your column keys." },
    ],
    filename: "revenue-report",
    code: `// Excel Revenue Report using ExcelJS
const workbook = new ExcelJS.Workbook();
workbook.creator = "Flaude";
workbook.created = new Date();

const ws = workbook.addWorksheet("Q2 Revenue", {
  pageSetup: { paperSize: 9, orientation: "portrait" },
});

// Column definitions
ws.columns = [
  { header: "Month", key: "month", width: 16 },
  { header: "Product", key: "product", width: 22 },
  { header: "Units Sold", key: "units", width: 14 },
  { header: "Unit Price", key: "price", width: 14 },
  { header: "Revenue", key: "revenue", width: 16 },
  { header: "Growth %", key: "growth", width: 14 },
];

// Title row
ws.mergeCells("A1:F1");
const titleCell = ws.getCell("A1");
titleCell.value = "Q2 2024 — Revenue Report";
titleCell.font = { bold: true, size: 16, color: { argb: "FF1E293B" } };
titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE0E7FF" } };
titleCell.alignment = { horizontal: "center", vertical: "middle" };
ws.getRow(1).height = 36;

ws.addRow([]); // spacer

// Header row (row 3)
const headerRow = ws.getRow(3);
headerRow.values = ["Month", "Product", "Units Sold", "Unit Price", "Revenue", "Growth %"];
headerRow.height = 28;
headerRow.eachCell((cell) => {
  cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4F46E5" } };
  cell.alignment = { horizontal: "center", vertical: "middle" };
  cell.border = {
    bottom: { style: "medium", color: { argb: "FF6C63FF" } },
  };
});

// Data
const data = [
  { month: "April", product: "Pro Plan", units: 412, price: 29, growth: 12.4 },
  { month: "April", product: "Team Plan", units: 88, price: 99, growth: 8.1 },
  { month: "May", product: "Pro Plan", units: 489, price: 29, growth: 18.7 },
  { month: "May", product: "Team Plan", units: 103, price: 99, growth: 17.0 },
  { month: "June", product: "Pro Plan", units: 561, price: 29, growth: 14.7 },
  { month: "June", product: "Team Plan", units: 127, price: 99, growth: 23.3 },
];

let totalRevenue = 0;
data.forEach((d, i) => {
  const revenue = d.units * d.price;
  totalRevenue += revenue;
  const row = ws.addRow({
    month: d.month,
    product: d.product,
    units: d.units,
    price: d.price,
    revenue,
    growth: d.growth,
  });
  row.height = 22;

  const isAlt = i % 2 === 1;
  row.eachCell((cell, col) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: isAlt ? "FFF8F8FF" : "FFFFFFFF" } };
    cell.alignment = { horizontal: col <= 2 ? "left" : "center", vertical: "middle" };
    cell.border = { bottom: { style: "thin", color: { argb: "FFE2E8F0" } } };
  });

  // Format currency columns
  ws.getCell(\`D\${row.number}\`).numFmt = '"$"#,##0.00';
  ws.getCell(\`E\${row.number}\`).numFmt = '"$"#,##0.00';
  ws.getCell(\`F\${row.number}\`).numFmt = '0.0"%"';

  // Highlight high growth
  if (d.growth > 20) {
    ws.getCell(\`F\${row.number}\`).font = { bold: true, color: { argb: "FF16A34A" } };
  }
});

// Totals row
ws.addRow([]);
const totalRow = ws.addRow({ month: "TOTAL", revenue: totalRevenue });
totalRow.height = 26;
ws.getCell(\`A\${totalRow.number}\`).font = { bold: true };
ws.getCell(\`E\${totalRow.number}\`).numFmt = '"$"#,##0.00';
ws.getCell(\`E\${totalRow.number}\`).font = { bold: true, color: { argb: "FF4F46E5" } };
ws.getCell(\`E\${totalRow.number}\`).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE0E7FF" } };

// Freeze header rows
ws.views = [{ state: "frozen", ySplit: 3 }];
`,
  },

  {
    id: "pdf-certificate",
    title: "Certificate",
    format: "pdf",
    badge: "PDF",
    badgeColor: "#ff4d6a",
    description: "An elegant completion certificate with border, seal, and signature line.",
    explanation: [
      { line: "page.drawRectangle()", text: "Draws a filled rectangle. Used here for decorative borders by drawing layered rectangles." },
      { line: "font.widthOfTextAtSize()", text: "Measures how wide a string will be — essential for centering text manually." },
      { line: "page.getWidth() / 2", text: "Half the page width. Subtract half the text width to center it." },
      { line: "page.drawEllipse()", text: "Draws an ellipse. Perfect circles use equal xScale and yScale." },
      { line: "opacity: 0.15", text: "Transparency for watermark/decorative elements behind main content." },
    ],
    filename: "certificate",
    code: `// Certificate of Completion using pdf-lib
const pdfDoc = await PDFDocument.create();
const page = pdfDoc.addPage([841, 595]); // A4 Landscape
const { width, height } = page.getSize();

const font = await pdfDoc.embedFont(StandardFonts.TimesRoman);
const fontBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
const fontItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);

const gold = rgb(0.72, 0.58, 0.18);
const darkGold = rgb(0.55, 0.42, 0.08);
const navy = rgb(0.05, 0.1, 0.35);
const lightGold = rgb(0.95, 0.90, 0.75);

// Outer border
page.drawRectangle({ x: 0, y: 0, width, height, color: lightGold });
page.drawRectangle({ x: 12, y: 12, width: width - 24, height: height - 24, borderColor: gold, borderWidth: 3, color: rgb(1,1,1) });
page.drawRectangle({ x: 22, y: 22, width: width - 44, height: height - 44, borderColor: darkGold, borderWidth: 1, color: rgb(1,1,1) });

// Corner ornaments (simple diamond shapes)
const corners = [[30, 30], [width - 30, 30], [30, height - 30], [width - 30, height - 30]];
corners.forEach(([cx, cy]) => {
  page.drawRectangle({ x: cx - 8, y: cy - 8, width: 16, height: 16, color: gold, rotate: { angle: 45, type: "degrees" } });
});

// Background watermark circle
page.drawEllipse({ x: width / 2, y: height / 2, xScale: 180, yScale: 180, color: rgb(0.72, 0.58, 0.18), opacity: 0.04 });
page.drawEllipse({ x: width / 2, y: height / 2, xScale: 175, yScale: 175, borderColor: gold, borderWidth: 1, opacity: 0.12 });

// Header
const org = "FLAUDE ACADEMY";
const orgW = fontBold.widthOfTextAtSize(org, 14);
page.drawText(org, { x: (width - orgW) / 2, y: height - 80, size: 14, font: fontBold, color: navy, letterSpacing: 4 });

// Decorative line under org
page.drawLine({ start: { x: width/2 - 120, y: height - 90 }, end: { x: width/2 + 120, y: height - 90 }, thickness: 0.5, color: gold });
page.drawEllipse({ x: width / 2, y: height - 90, xScale: 4, yScale: 4, color: gold });

// Main title
const title = "Certificate of Completion";
const titleW = fontItalic.widthOfTextAtSize(title, 36);
page.drawText(title, { x: (width - titleW) / 2, y: height - 150, size: 36, font: fontItalic, color: navy });

// Subtitle
const sub = "This is to certify that";
const subW = font.widthOfTextAtSize(sub, 14);
page.drawText(sub, { x: (width - subW) / 2, y: height - 210, size: 14, font, color: rgb(0.4, 0.4, 0.4) });

// Recipient name
const name = "Vihan Sharma";
const nameW = fontBold.widthOfTextAtSize(name, 40);
page.drawText(name, { x: (width - nameW) / 2, y: height - 265, size: 40, font: fontBold, color: navy });
page.drawLine({ start: { x: width/2 - 160, y: height - 272 }, end: { x: width/2 + 160, y: height - 272 }, thickness: 1, color: gold });

// Course name
const course = "has successfully completed";
const courseW = font.widthOfTextAtSize(course, 14);
page.drawText(course, { x: (width - courseW) / 2, y: height - 305, size: 14, font, color: rgb(0.4, 0.4, 0.4) });

const courseName = "Advanced JavaScript & Document Engineering";
const courseNameW = fontBold.widthOfTextAtSize(courseName, 20);
page.drawText(courseName, { x: (width - courseNameW) / 2, y: height - 335, size: 20, font: fontBold, color: darkGold });

// Date and details
const detail = "With distinction  ·  June 2024  ·  40 hours";
const detailW = font.widthOfTextAtSize(detail, 12);
page.drawText(detail, { x: (width - detailW) / 2, y: height - 370, size: 12, font, color: rgb(0.5, 0.5, 0.5) });

// Signature lines
const sigY = 85;
const positions = [{ x: 120, label: "Program Director" }, { x: width/2 - 60, label: "Date Issued" }, { x: width - 280, label: "Academic Registrar" }];
positions.forEach(({ x, label }) => {
  page.drawLine({ start: { x, y: sigY + 30 }, end: { x: x + 140, y: sigY + 30 }, thickness: 0.8, color: navy });
  const labelW = font.widthOfTextAtSize(label, 10);
  page.drawText(label, { x: x + (140 - labelW) / 2, y: sigY + 15, size: 10, font, color: rgb(0.5, 0.5, 0.5) });
});

// Seal
page.drawEllipse({ x: width / 2, y: sigY + 30, xScale: 38, yScale: 38, color: gold, opacity: 0.9 });
page.drawEllipse({ x: width / 2, y: sigY + 30, xScale: 32, yScale: 32, borderColor: rgb(1,1,1), borderWidth: 1.5 });
const seal = "SEAL";
const sealW = fontBold.widthOfTextAtSize(seal, 10);
page.drawText(seal, { x: width/2 - sealW/2, y: sigY + 26, size: 10, font: fontBold, color: rgb(1,1,1) });
`,
  },

  {
    id: "docx-proposal",
    title: "Project Proposal",
    format: "docx",
    badge: "DOCX",
    badgeColor: "#4db8ff",
    description: "A structured project proposal with sections, a budget table, and timeline.",
    explanation: [
      { line: "new Table({ rows })", text: "Tables in docx consist of TableRow > TableCell > Paragraph. They nest deeply." },
      { line: "new TableCell({ children, width })", text: "Width uses WidthType.PERCENTAGE or DXA (device-independent pixels)." },
      { line: "shading: { fill }", text: "Background color for a table cell. Hex without the #." },
      { line: "columnSpan", text: "Makes a cell span multiple columns — like HTML colspan." },
      { line: "borders on Paragraph", text: "You can add top/bottom/left/right borders to paragraphs for callout boxes." },
    ],
    filename: "project-proposal",
    code: `// Project Proposal using docx
function h1(text) {
  return new Paragraph({
    children: [new TextRun({ text, bold: true, size: 32, color: "1E3A5F", font: "Calibri" })],
    spacing: { before: 400, after: 120 },
    border: { bottom: { color: "3B82F6", size: 8, space: 4, style: "single" } },
  });
}

function h2(text) {
  return new Paragraph({
    children: [new TextRun({ text, bold: true, size: 24, color: "3B82F6", font: "Calibri" })],
    spacing: { before: 280, after: 80 },
  });
}

function p(text) {
  return new Paragraph({
    children: [new TextRun({ text, size: 22, font: "Calibri", color: "374151" })],
    spacing: { after: 120 },
  });
}

function callout(text) {
  return new Paragraph({
    children: [new TextRun({ text: "💡  " + text, size: 22, font: "Calibri", color: "1E3A5F", italics: true })],
    spacing: { before: 120, after: 120 },
    indent: { left: 300, right: 300 },
    shading: { fill: "EFF6FF", type: "clear" },
    border: {
      left: { color: "3B82F6", size: 20, space: 8, style: "single" },
    },
  });
}

function tableRow(cells, isHeader = false) {
  return new TableRow({
    tableHeader: isHeader,
    children: cells.map(({ text, width = 25, span = 1 }) =>
      new TableCell({
        columnSpan: span,
        width: { size: width, type: "pct" },
        shading: isHeader ? { fill: "1E3A5F", type: "clear" } : undefined,
        children: [new Paragraph({
          children: [new TextRun({
            text,
            bold: isHeader,
            size: isHeader ? 20 : 20,
            color: isHeader ? "FFFFFF" : "374151",
            font: "Calibri",
          })],
          spacing: { before: 80, after: 80 },
          indent: { left: 100 },
        })],
      })
    ),
  });
}

const doc = new Document({
  sections: [{
    properties: { page: { margin: { top: 1000, right: 1200, bottom: 1000, left: 1200 } } },
    children: [
      // Cover
      new Paragraph({
        children: [new TextRun({ text: "PROJECT PROPOSAL", bold: true, size: 48, color: "1E3A5F", font: "Calibri" })],
        alignment: "center",
        spacing: { before: 400, after: 120 },
      }),
      new Paragraph({
        children: [new TextRun({ text: "Flaude Document Platform — v2.0", size: 28, color: "3B82F6", font: "Calibri" })],
        alignment: "center",
        spacing: { after: 80 },
      }),
      new Paragraph({
        children: [new TextRun({ text: "Prepared by: Engineering Team  ·  June 2024  ·  Confidential", size: 18, color: "9CA3AF", font: "Calibri", italics: true })],
        alignment: "center",
        spacing: { after: 600 },
      }),

      h1("Executive Summary"),
      p("This proposal outlines the roadmap for Flaude v2.0 — a major release adding collaborative editing, template marketplace, and enterprise SSO. Total estimated effort is 14 weeks across a team of 4 engineers."),
      callout("Flaude currently serves 12,000+ monthly active developers. V2.0 is projected to increase ARR by 40% within two quarters of launch."),

      h1("Project Scope"),
      h2("In Scope"),
      ...["Template Marketplace with 50+ starter templates", "Real-time collaborative editing via WebSockets", "Enterprise SSO (SAML 2.0 + OIDC)", "API v2 with webhook support", "Usage analytics dashboard"].map(item =>
        new Paragraph({
          children: [new TextRun({ text: "→  " + item, size: 22, font: "Calibri", color: "374151" })],
          spacing: { after: 80 },
          indent: { left: 240 },
        })
      ),
      h2("Out of Scope"),
      p("Mobile app, white-label solution, and custom enterprise integrations are deferred to v2.1."),

      h1("Budget Breakdown"),
      new Table({
        width: { size: 100, type: "pct" },
        rows: [
          tableRow([
            { text: "Item", width: 40 },
            { text: "Hours", width: 20 },
            { text: "Rate", width: 20 },
            { text: "Cost", width: 20 },
          ], true),
          tableRow([{ text: "Frontend Engineering", width: 40 }, { text: "280h", width: 20 }, { text: "$150/h", width: 20 }, { text: "$42,000", width: 20 }]),
          tableRow([{ text: "Backend Engineering", width: 40 }, { text: "240h", width: 20 }, { text: "$150/h", width: 20 }, { text: "$36,000", width: 20 }]),
          tableRow([{ text: "Design & UX", width: 40 }, { text: "80h", width: 20 }, { text: "$120/h", width: 20 }, { text: "$9,600", width: 20 }]),
          tableRow([{ text: "QA & Testing", width: 40 }, { text: "60h", width: 20 }, { text: "$100/h", width: 20 }, { text: "$6,000", width: 20 }]),
          tableRow([{ text: "TOTAL", width: 40, span: 3 }, { text: "$93,600", width: 20 }], true),
        ],
      }),

      h1("Timeline"),
      new Table({
        width: { size: 100, type: "pct" },
        rows: [
          tableRow([{ text: "Phase", width: 30 }, { text: "Duration", width: 20 }, { text: "Deliverable", width: 50 }], true),
          tableRow([{ text: "Discovery", width: 30 }, { text: "Weeks 1–2", width: 20 }, { text: "Spec docs, architecture review", width: 50 }]),
          tableRow([{ text: "Development", width: 30 }, { text: "Weeks 3–10", width: 20 }, { text: "Feature builds, weekly demos", width: 50 }]),
          tableRow([{ text: "QA & Staging", width: 30 }, { text: "Weeks 11–12", width: 20 }, { text: "Full regression, performance testing", width: 50 }]),
          tableRow([{ text: "Launch", width: 30 }, { text: "Weeks 13–14", width: 20 }, { text: "Phased rollout, monitoring", width: 50 }]),
        ],
      }),

      h1("Next Steps"),
      ...["Approve budget by June 21", "Kick-off meeting: June 24", "Engineering sprint start: July 1"].map((item, i) =>
        new Paragraph({
          children: [new TextRun({ text: \`\${i + 1}.  \${item}\`, size: 22, font: "Calibri", color: "374151" })],
          spacing: { after: 100 },
          indent: { left: 200 },
        })
      ),
    ],
  }],
});
`,
  },
];
