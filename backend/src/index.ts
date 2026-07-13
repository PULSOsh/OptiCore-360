import { createApp } from './app';
import { ensureDefaultStoreAndMembers } from './store/tenant.service';

const PORT = process.env.PORT || 3001;

async function main() {
  const app = createApp();
  await ensureDefaultStoreAndMembers();
  app.listen(PORT, () => {
    console.log(`[PULSO] Backend operando na porta ${PORT}`);
  });
}

main().catch((error) => {
  console.error('[PULSO] Falha ao iniciar:', error);
  process.exit(1);
});