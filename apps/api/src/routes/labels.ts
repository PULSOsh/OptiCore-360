import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { generateLabelsPdf, type LabelBlock } from '../lib/labels';

const idsSchema = z.array(z.string().uuid()).min(1).max(200);

const generateLabelsSchema = z.discriminatedUnion('template', [
  z.object({ template: z.literal('ARMACAO'), ids: idsSchema }),
  z.object({ template: z.literal('LENTE'), ids: idsSchema }),
  z.object({ template: z.literal('OS'), ids: idsSchema }),
  z.object({
    template: z.literal('PRECO'),
    items: z.array(z.object({ label: z.string().min(1), price: z.number().min(0) })).min(1).max(200),
  }),
]);

export async function labelRoutes(app: FastifyInstance): Promise<void> {
  app.post('/labels/generate', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const parsed = generateLabelsSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }
    const input = parsed.data;

    let blocks: LabelBlock[] = [];

    if (input.template === 'ARMACAO') {
      const frames = await prisma.frame.findMany({ where: { id: { in: input.ids }, tenantId: user.tenantId } });
      const allowed = frames.filter((f) => hasPermission(user, f.unitId, 'frame.view'));
      if (allowed.length === 0) {
        return reply.code(403).send({ error: 'sem_permissao' });
      }
      blocks = allowed.map((f) => ({
        lines: [`${f.brand}${f.model ? ` ${f.model}` : ''}`, `Código: ${f.code}`],
        code: f.code,
        codeType: 'code128' as const,
      }));
    } else if (input.template === 'LENTE') {
      if (!user.memberships.some((m) => hasPermission(user, m.unitId, 'lens.view'))) {
        return reply.code(403).send({ error: 'sem_permissao' });
      }
      const lenses = await prisma.lens.findMany({ where: { id: { in: input.ids }, tenantId: user.tenantId } });
      blocks = lenses.map((l) => ({
        lines: [`${l.manufacturer} ${l.line}`, l.design],
        code: l.id,
        codeType: 'qrcode' as const,
      }));
    } else if (input.template === 'OS') {
      const orders = await prisma.serviceOrder.findMany({
        where: { id: { in: input.ids }, tenantId: user.tenantId },
        include: { customer: { select: { name: true } } },
      });
      const allowed = orders.filter((o) => hasPermission(user, o.unitId, 'serviceorder.view'));
      if (allowed.length === 0) {
        return reply.code(403).send({ error: 'sem_permissao' });
      }
      blocks = allowed.map((o) => ({
        lines: [
          `OS #${o.sourceRecordId ?? o.id.slice(0, 8)}`,
          o.customer.name,
          o.expectedDate ? `Previsão: ${new Date(o.expectedDate).toLocaleDateString('pt-BR')}` : '',
        ].filter(Boolean),
        code: o.id,
        codeType: 'qrcode' as const,
      }));
    } else {
      if (!user.memberships.some((m) => hasPermission(user, m.unitId, 'frame.view'))) {
        return reply.code(403).send({ error: 'sem_permissao' });
      }
      blocks = input.items.map((item) => ({
        lines: [item.label, item.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })],
      }));
    }

    if (blocks.length === 0) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }

    const pdf = await generateLabelsPdf(blocks);

    reply.header('Content-Type', 'application/pdf');
    reply.header('Content-Disposition', `inline; filename="etiquetas-${input.template.toLowerCase()}.pdf"`);
    return reply.send(pdf);
  });
}
