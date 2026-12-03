// Variáveis apenas para testes locais; nenhum valor real.
process.env.DATABASE_URL ??= 'postgresql://teste:teste@127.0.0.1:5432/teste';
process.env.REDIS_URL ??= 'redis://127.0.0.1:6379';
process.env.JWT_SECRET ??= 'local-test-secret-never-used-outside-this-process';
process.env.COOKIE_SECRET ??= 'local-test-cookie-never-used-outside-this-process';
