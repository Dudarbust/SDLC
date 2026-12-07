import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { IReportExporter, SalesSummaryRowDTO } from '../types/domain';

export class ExcelPdfExporter implements IReportExporter {
  public async exportXlsx(rows: SalesSummaryRowDTO[]): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Sales Summary');

    sheet.columns = [
      { header: 'Мероприятие', key: 'title', width: 32 },
      { header: 'Площадка', key: 'venue', width: 24 },
      { header: 'Дата', key: 'eventDate', width: 22 },
      { header: 'Статус', key: 'status', width: 14 },
      { header: 'VIP (прод./квота)', key: 'vip', width: 18 },
      { header: 'Стандарт (прод./квота)', key: 'std', width: 22 },
      { header: 'Заполняемость (%)', key: 'occupancyPercent', width: 18 },
      { header: 'Выручка (BYN)', key: 'totalRevenue', width: 16 },
    ];

    for (const row of rows) {
      sheet.addRow({
        title: row.title,
        venue: row.venue,
        eventDate: row.eventDate.slice(0, 16).replace('T', ' '),
        status: row.status,
        vip: `${row.vipSold}/${row.vipQuota}`,
        std: `${row.standardSold}/${row.standardQuota}`,
        occupancyPercent: row.occupancyPercent,
        totalRevenue: row.totalRevenue,
      });
    }

    const totalRevenue = rows.reduce((acc, r) => acc + r.totalRevenue, 0);
    sheet.addRow({
      title: 'ИТОГО',
      totalRevenue: Number(totalRevenue.toFixed(2)),
    });

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }

  public async exportPdf(rows: SalesSummaryRowDTO[]): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 40, size: 'A4' });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.fontSize(16).text('EventPulse Dashboard - Financial Sales Summary', { align: 'center' });
      doc.moveDown();

      let grandTotal = 0;
      for (const r of rows) {
        grandTotal += r.totalRevenue;
        doc
          .fontSize(11)
          .text(
            `${r.title} (${r.status}) | VIP: ${r.vipSold}/${r.vipQuota} | Std: ${r.standardSold}/${r.standardQuota} | Occ: ${r.occupancyPercent}% | Revenue: ${r.totalRevenue.toFixed(2)} BYN`
          );
      }

      doc.moveDown();
      doc.fontSize(13).text(`Gross Revenue: ${grandTotal.toFixed(2)} BYN`, { align: 'right' });
      doc.end();
    });
  }
}
