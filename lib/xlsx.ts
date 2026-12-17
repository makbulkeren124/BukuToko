export interface XlsxColumn {
  header: string;
  width: number;
  align?: 'left' | 'right' | 'center';
  numFmt?: 'integer';
}

export type XlsxCell = string | number | null | undefined;

export interface XlsxSheetSpec {
  name: string;
  columns: XlsxColumn[];
  rows: XlsxCell[][];
  autoFilter?: boolean;
  freezeHeader?: boolean;
}

interface ZipEntry {
  name: string;
  data: Uint8Array;
}

const UTF8_ENCODER = new TextEncoder();

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let j = 0; j < 8; j += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeU16(arr: Uint8Array, offset: number, val: number) {
  arr[offset] = val & 0xff;
  arr[offset + 1] = (val >>> 8) & 0xff;
}

function writeU32(arr: Uint8Array, offset: number, val: number) {
  arr[offset] = val & 0xff;
  arr[offset + 1] = (val >>> 8) & 0xff;
  arr[offset + 2] = (val >>> 16) & 0xff;
  arr[offset + 3] = (val >>> 24) & 0xff;
}

function concatUint8Arrays(chunks: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const chunk of chunks) total += chunk.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const chunk of chunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return out;
}

/**
 * Membangun arsip ZIP standar (metode STORE / uncompressed) yang 100% kompatibel
 * di Node.js dan browser tanpa ketergantungan modul node:zlib.
 */
function buildZip(entries: ZipEntry[]): Uint8Array {
  const localChunks: Uint8Array[] = [];
  const centralChunks: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = UTF8_ENCODER.encode(entry.name);
    const data = entry.data;
    const crc = crc32(data);

    const localHeader = new Uint8Array(30);
    writeU32(localHeader, 0, 0x04034b50); // Local file header signature
    writeU16(localHeader, 4, 20); // Version needed
    writeU16(localHeader, 6, 0x0800); // UTF-8 flag
    writeU16(localHeader, 8, 0); // Method 0 = STORE (kompatibel penuh browser & Node)
    writeU16(localHeader, 10, 0);
    writeU16(localHeader, 12, 0x5421);
    writeU32(localHeader, 14, crc);
    writeU32(localHeader, 18, data.length);
    writeU32(localHeader, 22, data.length);
    writeU16(localHeader, 26, nameBuf.length);
    writeU16(localHeader, 28, 0);

    localChunks.push(localHeader, nameBuf, data);

    const centralHeader = new Uint8Array(46);
    writeU32(centralHeader, 0, 0x02014b50); // Central directory signature
    writeU16(centralHeader, 4, 20);
    writeU16(centralHeader, 6, 20);
    writeU16(centralHeader, 8, 0x0800);
    writeU16(centralHeader, 10, 0);
    writeU16(centralHeader, 12, 0);
    writeU16(centralHeader, 14, 0x5421);
    writeU32(centralHeader, 16, crc);
    writeU32(centralHeader, 20, data.length);
    writeU32(centralHeader, 24, data.length);
    writeU16(centralHeader, 28, nameBuf.length);
    writeU16(centralHeader, 30, 0);
    writeU16(centralHeader, 32, 0);
    writeU16(centralHeader, 34, 0);
    writeU16(centralHeader, 36, 0);
    writeU32(centralHeader, 38, 0);
    writeU32(centralHeader, 42, offset);

    centralChunks.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + data.length;
  }

  const centralDir = concatUint8Arrays(centralChunks);
  const endRecord = new Uint8Array(22);
  writeU32(endRecord, 0, 0x06054b50);
  writeU16(endRecord, 4, 0);
  writeU16(endRecord, 6, 0);
  writeU16(endRecord, 8, entries.length);
  writeU16(endRecord, 10, entries.length);
  writeU32(endRecord, 12, centralDir.length);
  writeU32(endRecord, 16, offset);
  writeU16(endRecord, 20, 0);

  return concatUint8Arrays([...localChunks, centralDir, endRecord]);
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function columnLetter(indexZeroBased: number): string {
  let n = indexZeroBased + 1;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

function getDataCellStyleIndex(col?: XlsxColumn): number {
  if (!col) return 0;
  if (col.numFmt === 'integer') return 2;
  if (col.align === 'right') return 3;
  if (col.align === 'center') return 4;
  return 0;
}

function buildWorksheetXml(
  spec: XlsxSheetSpec,
  isFirstSheet: boolean
): string {
  const colCount = Math.max(1, spec.columns.length);
  const lastCol = columnLetter(colCount - 1);
  const lastRow = Math.max(1, spec.rows.length + 1);

  const colsXml = spec.columns
    .map(
      (col, idx) =>
        `<col min="${idx + 1}" max="${idx + 1}" width="${col.width}" customWidth="1"/>`
    )
    .join('');

  const headerCells = spec.columns
    .map(
      (col, cIdx) =>
        `<c r="${columnLetter(cIdx)}1" s="1" t="inlineStr"><is><t>${escapeXml(
          col.header
        )}</t></is></c>`
    )
    .join('');

  const dataRowsXml = spec.rows
    .map((row, rIdx) => {
      const rowNum = rIdx + 2;
      const cells = spec.columns
        .map((col, cIdx) => {
          const val = row[cIdx];
          const ref = `${columnLetter(cIdx)}${rowNum}`;
          if (val === null || val === undefined || val === '') {
            return '';
          }
          const styleIndex = getDataCellStyleIndex(col);
          const styleAttr = styleIndex > 0 ? ` s="${styleIndex}"` : '';
          if (typeof val === 'number' && Number.isFinite(val)) {
            return `<c r="${ref}"${styleAttr}><v>${val}</v></c>`;
          }
          return `<c r="${ref}"${styleAttr} t="inlineStr"><is><t>${escapeXml(
            String(val)
          )}</t></is></c>`;
        })
        .join('');
      return `<row r="${rowNum}">${cells}</row>`;
    })
    .join('');

  const sheetViewsXml = spec.freezeHeader
    ? `<sheetViews><sheetView ${
        isFirstSheet ? 'tabSelected="1" ' : ''
      }workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    : isFirstSheet
      ? '<sheetViews><sheetView tabSelected="1" workbookViewId="0"/></sheetViews>'
      : '';

  const autoFilterXml = spec.autoFilter
    ? `<autoFilter ref="A1:${lastCol}${lastRow}"/>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  ${sheetViewsXml}
  <cols>${colsXml}</cols>
  <sheetData>
    <row r="1" ht="22" customHeight="1">${headerCells}</row>
    ${dataRowsXml}
  </sheetData>
  ${autoFilterXml}
</worksheet>`;
}

export function buildMultiSheetXlsxBuffer(sheets: XlsxSheetSpec[]): Uint8Array {
  const safeSheets = sheets.map((s, idx) => ({
    ...s,
    name: escapeXml((s.name || `Sheet${idx + 1}`).slice(0, 31)),
  }));

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1">
    <numFmt numFmtId="164" formatCode="#,##0"/>
  </numFmts>
  <fonts count="2">
    <font><sz val="11"/><color rgb="FF2D2D2A"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF2D2D2A"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF3F2EE"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFE4E2DC"/></left>
      <right style="thin"><color rgb="FFE4E2DC"/></right>
      <top style="thin"><color rgb="FFE4E2DC"/></top>
      <bottom style="thin"><color rgb="FFE4E2DC"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="5">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="right"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>
  </cellXfs>
</styleSheet>`;

  const sheetOverrides = safeSheets
    .map(
      (_s, idx) =>
        `<Override PartName="/xl/worksheets/sheet${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('\n  ');

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  ${sheetOverrides}
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const sheetsXml = safeSheets
    .map(
      (s, idx) =>
        `<sheet name="${s.name}" sheetId="${idx + 1}" r:id="rId${idx + 1}"/>`
    )
    .join('\n    ');

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${sheetsXml}
  </sheets>
</workbook>`;

  const worksheetRels = safeSheets
    .map(
      (_s, idx) =>
        `<Relationship Id="rId${idx + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx + 1}.xml"/>`
    )
    .join('\n  ');

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${worksheetRels}
  <Relationship Id="rId${safeSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const entries: ZipEntry[] = [
    { name: '[Content_Types].xml', data: UTF8_ENCODER.encode(contentTypesXml) },
    { name: '_rels/.rels', data: UTF8_ENCODER.encode(relsXml) },
    { name: 'xl/workbook.xml', data: UTF8_ENCODER.encode(workbookXml) },
    {
      name: 'xl/_rels/workbook.xml.rels',
      data: UTF8_ENCODER.encode(workbookRelsXml),
    },
    { name: 'xl/styles.xml', data: UTF8_ENCODER.encode(stylesXml) },
  ];

  safeSheets.forEach((sheet, idx) => {
    const xml = buildWorksheetXml(sheet, idx === 0);
    entries.push({
      name: `xl/worksheets/sheet${idx + 1}.xml`,
      data: UTF8_ENCODER.encode(xml),
    });
  });

  return buildZip(entries);
}

export function buildXlsxBuffer(
  sheetName: string,
  columns: XlsxColumn[],
  rows: XlsxCell[][]
): Uint8Array {
  return buildMultiSheetXlsxBuffer([
    {
      name: sheetName,
      columns,
      rows,
      autoFilter: true,
      freezeHeader: true,
    },
  ]);
}
