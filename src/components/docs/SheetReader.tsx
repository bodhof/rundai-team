import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { extensionOf } from '../../lib/docs/formats';
import { readCsv, readXlsx } from '../../lib/docs/spreadsheet';
import { ReaderError, type ReaderProps } from './DocReader';
import { useFileData } from './useFileData';

const read = (data: ArrayBuffer, fileName: string) => (extensionOf(fileName) === 'csv' ? readCsv(data) : readXlsx(data));

export default function SheetReader({ url, fileName }: ReaderProps) {
  const { t } = useTranslation();
  const doc = useFileData(url, fileName, read);
  const [active, setActive] = useState(0);
  if (doc.state === 'loading') return <p className="muted">{t('app.loading')}</p>;
  if (doc.state === 'error') return <ReaderError />;
  const sheets = doc.value;
  const sheet = sheets[active];
  return (
    <>
      {sheets.length > 1 && (
        <div className="filter-chips">
          {sheets.map((s, i) => (
            <button key={i} className={`chip button ${i === active ? 'on' : ''}`} onClick={() => setActive(i)}>{s.name}</button>
          ))}
        </div>
      )}
      {sheet?.cut && <div className="notice info">{t('kb.tableCut')}</div>}
      {!sheet || sheet.rows.length === 0 ? <p className="muted">{t('kb.sheetEmpty')}</p> : (
        <div className="table-wrap sheet-table" dir="ltr">
          <table>
            <tbody>
              {sheet.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((c, i) => c && (
                    <td key={i} colSpan={c.colSpan} rowSpan={c.rowSpan} dir="auto"
                      style={{ fontWeight: c.bold ? 600 : undefined, textAlign: c.align }}>{c.text}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
