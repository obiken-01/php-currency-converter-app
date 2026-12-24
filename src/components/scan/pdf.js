/** A4 in points, and the white edge around each page's photo. */
const SHORT = 595;
const LONG = 842;
const MARGIN = 18;

/**
 * A PDF with one JPEG per A4 page, turned sideways for wide photos.
 * PDF stores JPEG data as it is, so nothing is compressed a second time.
 *
 * @param {{ jpeg: Uint8Array, width: number, height: number }[]} pages
 * @returns {Blob}
 */
export function buildPdf(pages) {
  const encoder = new TextEncoder();
  const parts = [];
  const offsets = [];
  let length = 0;

  const add = (chunk) => {
    const bytes = typeof chunk === "string" ? encoder.encode(chunk) : chunk;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (id, dictionary, stream) => {
    offsets[id] = length;
    add(`${id} 0 obj\n${dictionary}\n`);
    if (stream) {
      add("stream\n");
      add(stream);
      add("\nendstream\n");
    }
    add("endobj\n");
  };

  // Objects 1 and 2 are the catalog and page tree, then three per page.
  const pageId = (i) => 3 + i * 3;
  add("%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${pageId(i)} 0 R`).join(" ")}] >>`);

  pages.forEach(({ jpeg, width, height }, i) => {
    const id = pageId(i);
    const [pageW, pageH] = width > height ? [LONG, SHORT] : [SHORT, LONG];
    const scale = Math.min((pageW - 2 * MARGIN) / width, (pageH - 2 * MARGIN) / height);
    const [w, h] = [width * scale, height * scale];
    const content = encoder.encode(
      `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${((pageW - w) / 2).toFixed(2)} ${((pageH - h) / 2).toFixed(2)} cm /Photo Do Q`,
    );
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Photo ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`);
    object(id + 1, `<< /Length ${content.length} >>`, content);
    object(
      id + 2,
      `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`,
      jpeg,
    );
  });

  const xref = length;
  const count = offsets.length;
  add(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let id = 1; id < count; id++) add(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
  add(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: "application/pdf" });
}

/** A safe file name ending in .pdf, whatever was typed. */
export function pdfName(typed) {
  // eslint-disable-next-line no-control-regex
  const name = typed.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").trim().replace(/\.pdf$/i, "").trim();
  return `${name || "scan"}.pdf`;
}
