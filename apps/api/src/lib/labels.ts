import PdfPrinter from 'pdfmake';
import bwipjs from 'bwip-js';
import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';

const fonts = {
  Helvetica: {
    normal: 'Helvetica',
    bold: 'Helvetica-Bold',
    italics: 'Helvetica-Oblique',
    bolditalics: 'Helvetica-BoldOblique',
  },
};

const printer = new PdfPrinter(fonts);

export interface LabelBlock {
  lines: string[];
  code?: string;
  codeType?: 'code128' | 'qrcode';
}

async function barcodeDataUri(text: string, bcid: 'code128' | 'qrcode'): Promise<string> {
  const buffer = await bwipjs.toBuffer(
    bcid === 'code128'
      ? { bcid, text, scale: 2, height: 8, includetext: false }
      : { bcid, text, scale: 2, includetext: false },
  );
  return `data:image/png;base64,${buffer.toString('base64')}`;
}

async function buildLabelContent(block: LabelBlock): Promise<Content> {
  const stack: Content[] = block.lines.map((line, index) => ({
    text: line,
    fontSize: index === 0 ? 10 : 8,
    bold: index === 0,
  }));

  if (block.code && block.codeType) {
    const image = await barcodeDataUri(block.code, block.codeType);
    stack.push({ image, width: block.codeType === 'qrcode' ? 60 : 100, alignment: 'center', margin: [0, 4, 0, 0] });
  }

  return { stack, margin: [6, 6, 6, 6] };
}

export async function generateLabelsPdf(blocks: LabelBlock[]): Promise<Buffer> {
  const cells = await Promise.all(blocks.map(buildLabelContent));

  const columnsPerRow = 3;
  const rows: Content[][] = [];
  for (let i = 0; i < cells.length; i += columnsPerRow) {
    rows.push(cells.slice(i, i + columnsPerRow));
  }
  const lastRow = rows[rows.length - 1];
  if (lastRow) {
    while (lastRow.length < columnsPerRow) lastRow.push({ text: '' });
  }

  const docDefinition: TDocumentDefinitions = {
    pageSize: 'A4',
    pageMargins: [16, 16, 16, 16],
    defaultStyle: { font: 'Helvetica' },
    content: [
      {
        table: { widths: Array(columnsPerRow).fill('*'), body: rows },
        layout: {
          hLineWidth: () => 0.5,
          vLineWidth: () => 0.5,
          hLineColor: () => '#cccccc',
          vLineColor: () => '#cccccc',
        },
      },
    ],
  };

  return new Promise((resolve, reject) => {
    const doc = printer.createPdfKitDocument(docDefinition);
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
}
