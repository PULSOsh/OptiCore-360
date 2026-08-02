import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { checkCompatibility } from '../lib/compatibility';

const bodySchema = z.object({
  prescriptionId: z.string().uuid(),
  lensId: z.string().uuid().optional(),
  frameId: z.string().uuid().optional(),
  measurementId: z.string().uuid().optional(),
});

export async function compatibilityRoutes(app: FastifyInstance): Promise<void> {
  app.post('/compatibility/check', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const parsed = bodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos' });
    }
    const { prescriptionId, lensId, frameId, measurementId } = parsed.data;

    const prescription = await prisma.prescription.findFirst({
      where: { id: prescriptionId, tenantId: user.tenantId },
      include: { customer: true },
    });
    if (!prescription) {
      return reply.code(404).send({ error: 'receita_nao_encontrada' });
    }
    if (!hasPermission(user, prescription.customer.unitId, 'prescription.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const lens = lensId ? await prisma.lens.findFirst({ where: { id: lensId, tenantId: user.tenantId } }) : null;
    const frame = frameId ? await prisma.frame.findFirst({ where: { id: frameId, tenantId: user.tenantId } }) : null;
    const measurement = measurementId
      ? await prisma.measurement.findFirst({ where: { id: measurementId, tenantId: user.tenantId } })
      : null;

    const result = checkCompatibility(
      {
        odSpherical: prescription.odSpherical ? Number(prescription.odSpherical) : null,
        odCylinder: prescription.odCylinder ? Number(prescription.odCylinder) : null,
        oeSpherical: prescription.oeSpherical ? Number(prescription.oeSpherical) : null,
        oeCylinder: prescription.oeCylinder ? Number(prescription.oeCylinder) : null,
      },
      lens
        ? {
            rangeSphericalMin: lens.rangeSphericalMin ? Number(lens.rangeSphericalMin) : null,
            rangeSphericalMax: lens.rangeSphericalMax ? Number(lens.rangeSphericalMax) : null,
            rangeCylinderMin: lens.rangeCylinderMin ? Number(lens.rangeCylinderMin) : null,
            rangeCylinderMax: lens.rangeCylinderMax ? Number(lens.rangeCylinderMax) : null,
          }
        : null,
      frame
        ? {
            aro: frame.aro ? Number(frame.aro) : null,
            ponte: frame.ponte ? Number(frame.ponte) : null,
            diagonalMaior: frame.diagonalMaior ? Number(frame.diagonalMaior) : null,
          }
        : null,
      measurement
        ? {
            aro: measurement.aro ? Number(measurement.aro) : null,
            ponte: measurement.ponte ? Number(measurement.ponte) : null,
            diagonalMaior: measurement.diagonalMaior ? Number(measurement.diagonalMaior) : null,
          }
        : null,
    );

    return reply.send({ result });
  });
}
