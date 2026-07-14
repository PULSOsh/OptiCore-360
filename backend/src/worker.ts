import { startPdfWorker } from './queues/pdfQueue';

console.log('Iniciando workers em background...');
const worker = startPdfWorker();

process.on('SIGINT', async () => {
  console.log('Desligando workers de forma segura...');
  await worker.close();
  process.exit(0);
});
