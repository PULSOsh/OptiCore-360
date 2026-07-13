import { createApp } from './app';
import { ensureDefaultStoreAndMembers } from './store/tenant.service';

const PORT = process.env.PORT || 3001;

import { MemoryLoginThrottleStore } from './auth/auth.throttle';

async function main() {
  const app = createApp({ loginThrottleStore: new MemoryLoginThrottleStore() });
  await ensureDefaultStoreAndMembers();
  app.listen(PORT, () => {
    console.log(`[PULSO] Backend operando na porta ${PORT}`);
  });
}

main().catch((error) => {
  console.error('[PULSO] Falha ao iniciar:', error);
  process.exit(1);
});