#!/bin/bash
set -e

echo "=========================================="
echo "Iniciando Setup do PULSO ERP na VPS"
echo "=========================================="

# 1. Instalar Node.js e PM2 (se não existirem)
if ! command -v node &> /dev/null
then
    echo "Instalando Node.js 20..."
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt-get install -y nodejs
fi

if ! command -v pm2 &> /dev/null
then
    echo "Instalando PM2..."
    sudo npm install -g pm2
fi

# 2. Instalar Nginx
if ! command -v nginx &> /dev/null
then
    echo "Instalando Nginx..."
    sudo apt-get update
    sudo apt-get install -y nginx
fi

# 3. Clonar Repositório (se não existir)
if [ ! -d "/var/www/pulso-erp" ]; then
    echo "Clonando repositório..."
    sudo mkdir -p /var/www
    sudo chown -R $USER:$USER /var/www
    git clone https://github.com/PULSOsh/OptiCore-360.git /var/www/pulso-erp
else
    echo "Repositório já existe. Atualizando..."
    cd /var/www/pulso-erp
    git reset --hard
    git pull
fi

cd /var/www/pulso-erp

# 4. Iniciar Postgres e Redis via Docker
echo "Subindo Bancos de Dados via Docker Compose..."
docker compose -f deploy/docker-compose.yml up -d

# 5. Configurar .env do Backend
echo "Configurando variáveis de ambiente..."
cat <<EOF > backend/.env
DATABASE_URL="postgresql://pulso:pulsopassword@localhost:5432/pulsodb?schema=public"
REDIS_URL="redis://127.0.0.1:6379"
PORT=3000
NODE_ENV=production
CORS_ORIGIN=http://191.96.251.124
COOKIE_SECRET=s3cr3t_cookie_pulso
JWT_SECRET=s3cr3t_jwt_pulso
EOF

# 6. Instalar dependências e buildar
echo "Instalando pacotes e compilando..."
cd backend
npm install
npx prisma db push
npm run build
cd ..

# 7. Iniciar PM2 Cluster
echo "Iniciando PM2 em Cluster Mode..."
pm2 start ecosystem.config.js
pm2 save
pm2 startup | tail -n 1 | bash

# 8. Configurar Nginx
echo "Configurando Nginx..."
sudo cp deploy/nginx.conf /etc/nginx/sites-available/pulso-erp
sudo ln -sf /etc/nginx/sites-available/pulso-erp /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo systemctl restart nginx

echo "=========================================="
echo "✅ Setup Concluído com Sucesso!"
echo "Acesse http://191.96.251.124 no navegador"
echo "=========================================="
