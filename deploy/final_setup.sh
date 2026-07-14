#!/bin/bash
set -e

sudo apt-get update
sudo apt-get install -y nginx

sudo mkdir -p /var/www/pulso-erp
sudo chown -R $USER:$USER /var/www/pulso-erp
tar -xf pulso-erp.tar -C /var/www/pulso-erp
cd /var/www/pulso-erp

sudo docker compose -f deploy/docker-compose.yml up -d

if ! command -v node &> /dev/null
then
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt-get install -y nodejs
fi

if ! command -v pm2 &> /dev/null
then
    sudo npm install -g pm2
fi

cat <<EOF > backend/.env
DATABASE_URL="postgresql://pulso:pulsopassword@localhost:5432/pulsodb?schema=public"
REDIS_URL="redis://127.0.0.1:6379"
PORT=3000
NODE_ENV=production
CORS_ORIGIN=http://191.96.251.124
COOKIE_SECRET=s3cr3t_cookie_pulso
JWT_SECRET=s3cr3t_jwt_pulso
EOF

cd backend
npm install
npx prisma db push --accept-data-loss
npm run build
cd ..

pm2 start ecosystem.config.js
pm2 save

sudo cp deploy/nginx.conf /etc/nginx/sites-available/pulso-erp
sudo ln -sf /etc/nginx/sites-available/pulso-erp /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo systemctl restart nginx

echo "VPS SETUP DONE"
