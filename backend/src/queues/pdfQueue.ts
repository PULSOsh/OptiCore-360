import { Queue, Worker, type Job } from 'bullmq';
import IORedis from 'ioredis';

const connection = new IORedis(process.env.REDIS_URL || 'redis://127.0.0.1:6379', {
  maxRetriesPerRequest: null,
});

export const pdfQueue = new Queue('pdf-generation', {
  connection: connection as any
});

// Configuração do Worker
export function startPdfWorker() {
  const worker = new Worker('pdf-generation', async (job: Job) => {
    // Aqui vai a lógica de geração de PDF que será movida do document.service
    console.log(`[Worker] Processando PDF do tipo ${job.data.type} para referência ${job.data.referenceId}`);
    // Simulação do processamento
    await new Promise(resolve => setTimeout(resolve, 3000));
    console.log(`[Worker] PDF ${job.id} concluído.`);
    return { success: true };
  }, { connection: connection as any });

  worker.on('completed', job => {
    console.log(`${job.id} finalizado`);
  });

  worker.on('failed', (job, err) => {
    console.log(`${job?.id} falhou com ${err.message}`);
  });
  
  return worker;
}
