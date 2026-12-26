// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { ImportError, formatOf, titleFromFileName } from './formats';
import { decodeText, parseCsv } from './text';
import { formatValue, readCsv, readXlsx } from './spreadsheet';
import { cleanHtml } from './word';

describe('Dateiformate', () => {
  it('erkennt gängige Formate, auch in Großbuchstaben', () => {
    expect(formatOf('Plan.PDF').kind).toBe('pdf');
    expect(formatOf('a.docx').kind).toBe('word');
    expect(formatOf('a.csv').kind).toBe('excel');
  });
  it('unterscheidet alte Office-Formate von unbekannten', () => {
    const code = (name: string) => {
      try { formatOf(name); } catch (e) { return (e as ImportError).code; }
    };
    expect(code('alt.doc')).toBe('old_format');
    expect(code('x.exe')).toBe('unsupported');
    expect(code('ohne-endung')).toBe('unsupported');
  });
  it('macht aus Dateinamen einen Titel', () => {
    expect(titleFromFileName('Haus_ordnung  2026.v2.pdf')).toBe('Haus ordnung 2026.v2');
    expect(titleFromFileName('.pdf')).toBe('.pdf');
  });
});

describe('Text und CSV', () => {
  it('liest Umlaute aus alten Windows-Dateien', () => {
    expect(decodeText(new Uint8Array([0x4b, 0xfc, 0x63, 0x68, 0x65]).buffer)).toBe('Küche');
  });
  it('erkennt Trennzeichen und Anführungszeichen', () => {
    expect(parseCsv('a;b\r\n"1;2";"sagt ""hallo"""')).toEqual([['a', 'b'], ['1;2', 'sagt "hallo"']]);
    expect(parseCsv('a,b\n1,\n')).toEqual([['a', 'b'], ['1', '']]);
  });
  it('kürzt sehr lange Tabellen', () => {
    const [sheet] = readCsv(new TextEncoder().encode('a;b\n'.repeat(1500)).buffer as ArrayBuffer);
    expect(sheet.rows).toHaveLength(1000);
    expect(sheet.cut).toBe(true);
  });
});

describe('Excel', () => {
  it('schreibt Zahlen und Datum deutsch', () => {
    expect(formatValue(1234.5, '#,##0.00 "€"')).toBe('1.234,50 €');
    expect(formatValue(7.5, 0)).toBe('7,5');
    expect(formatValue(0.256, '0.0%')).toBe('25,6%');
    expect(formatValue(46377, 14)).toBe('21.12.2026');
    expect(formatValue(46377, 'ddd dd. mmmm')).toBe('Mo 21. Dezember');
    expect(formatValue(46377.5, 'dd/mm/yyyy hh:mm')).toBe('21.12.2026 12:00');
    expect(formatValue(0.25, 20)).toBe('6:00');
  });

  it('liest verbundene Zellen, ausgeblendete Zeilen und Blätter', async () => {
    const ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
    const zip = new JSZip();
    zip.file('xl/workbook.xml', `<workbook ${ns} xmlns:r="r"><sheets><sheet name="Plan" r:id="a"/><sheet name="Geheim" state="hidden" r:id="b"/></sheets></workbook>`);
    zip.file('xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="a" Target="worksheets/sheet1.xml"/><Relationship Id="b" Target="/xl/worksheets/sheet1.xml"/></Relationships>');
    zip.file('xl/sharedStrings.xml', `<sst ${ns}><si><r><t>Dienst</t></r><r><t>plan</t></r><rPh><t>x</t></rPh></si></sst>`);
    zip.file('xl/worksheets/sheet1.xml', `<worksheet ${ns}><sheetData>
      <row r="1"><c r="A1" t="s"><v>0</v></c></row>
      <row r="2" hidden="1"><c r="A2"><v>99</v></c></row>
      <row r="3"><c r="B3"><v>1.5</v></c></row></sheetData>
      <mergeCells><mergeCell ref="A1:B1"/></mergeCells></worksheet>`);
    const sheets = await readXlsx(await zip.generateAsync({ type: 'arraybuffer' }));
    expect(sheets).toEqual([{
      name: 'Plan', cut: false,
      rows: [
        [{ text: 'Dienstplan', colSpan: 2, rowSpan: 1 }, null],
        [{ text: '' }, { text: '1,5', align: 'right' }],
      ],
    }]);
  });
});

describe('Word-Inhalt bereinigen', () => {
  it('entfernt Skripte und fremde Bilder, öffnet Links in neuem Fenster', () => {
    const html = cleanHtml('<p onclick="x()">Hallo<script>x()</script></p><img src="https://boese.example/x.png"><a href="javascript:x()">a</a><a href="https://example.com">b</a>');
    expect(html).not.toMatch(/script|onclick|boese/);
    expect(html).toContain('rel="noopener noreferrer"');
  });
});
