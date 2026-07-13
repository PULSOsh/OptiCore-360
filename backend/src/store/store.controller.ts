import type { Request, Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import sharp from 'sharp';

import { getStoreIdentity, updateStoreIdentity } from './tenant.service';
import { validateStoreIdentity } from './store.validation';

const UPLOADS_DIR = path.resolve(__dirname, '..', '..', 'uploads', 'logos');
const MAX_LOGO_SIZE = 2 * 1024 * 1024; // 2MB

function ensureUploadsDir() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

export async function getIdentity(request: Request, response: Response) {
  try {
    const storeId = request.auth!.storeId;
    const store = await getStoreIdentity(storeId);
    response.json(store);
  } catch (error) {
    response.status(500).json({ message: 'Erro ao buscar identidade da loja.' });
  }
}

export async function updateIdentity(request: Request, response: Response) {
  try {
    const storeId = request.auth!.storeId;
    const data = validateStoreIdentity(request.body as Record<string, unknown>);
    const store = await updateStoreIdentity(storeId, data);
    response.json(store);
  } catch (error) {
    if (error instanceof Error) {
      response.status(400).json({ message: error.message });
      return;
    }
    response.status(500).json({ message: 'Erro ao atualizar identidade.' });
  }
}

export async function uploadLogo(request: Request, response: Response) {
  try {
    const storeId = request.auth!.storeId;

    if (!request.file) {
      response.status(400).json({ message: 'Nenhum arquivo enviado.' });
      return;
    }

    if (request.file.size > MAX_LOGO_SIZE) {
      response.status(400).json({ message: 'Arquivo excede o limite de 2MB.' });
      return;
    }

    const allowedMimes = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowedMimes.includes(request.file.mimetype)) {
      response.status(400).json({ message: 'Formato não suportado. Use PNG, JPEG ou WebP.' });
      return;
    }

    ensureUploadsDir();

    const outputFilename = `${storeId}.webp`;
    const outputPath = path.join(UPLOADS_DIR, outputFilename);

    await sharp(request.file.buffer)
      .resize(512, 512, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 })
      .toFile(outputPath);

    const logoPath = `uploads/logos/${outputFilename}`;
    await updateStoreIdentity(storeId, { logoPath } as never);

    // Update via prisma directly to avoid validation overhead
    const { prisma } = await import('../prisma');
    await prisma.store.update({
      where: { id: storeId },
      data: { logoPath },
    });

    response.json({ logoPath });
  } catch (error) {
    response.status(500).json({ message: 'Erro ao fazer upload do logo.' });
  }
}

export async function downloadLogo(request: Request, response: Response) {
  try {
    const storeId = request.auth!.storeId;
    const store = await getStoreIdentity(storeId);

    if (!store.logoPath) {
      response.status(404).json({ message: 'Logo não encontrado.' });
      return;
    }

    const filePath = path.resolve(__dirname, '..', '..', store.logoPath);
    if (!fs.existsSync(filePath)) {
      response.status(404).json({ message: 'Arquivo de logo não encontrado.' });
      return;
    }

    response.setHeader('Cache-Control', 'no-store');
    response.sendFile(filePath);
  } catch (error) {
    response.status(500).json({ message: 'Erro ao baixar logo.' });
  }
}
