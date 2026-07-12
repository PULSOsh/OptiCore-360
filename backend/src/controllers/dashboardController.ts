import { Request, Response } from 'express';
import { prisma } from '../prisma';

export const getDashboardData = async (req: Request, res: Response) => {
  try {
    // Basic dashboard logic
    const orders = await prisma.order.findMany();
    const totalRevenue = orders.reduce((sum: number, o: any) => sum + o.value, 0);
    
    // Monthly goal calculation (mock goals logic combined with real revenue)
    const data = {
      goals: {
        monthlyTotal: 50000,
        monthlyProgress: totalRevenue,
        weeklyTotal: 12000,
        weeklyProgress: totalRevenue * 0.25, // simplificando
        ranking: [
          { name: "Sofia Silva (Você)", sales: totalRevenue, avatar: "👩‍💼" },
          { name: "Carlos Mendes", sales: totalRevenue * 0.8, avatar: "👨‍💼" },
          { name: "Ana Júlia", sales: totalRevenue * 0.5, avatar: "👩‍🔬" }
        ],
        productMix: {
          multifocais: { current: 15, target: 20, label: "Multifocais Freeform" },
          antirreflexo: { current: 42, target: 50, label: "Tratamento Antirreflexo Premium" },
          fotossensiveis: { current: 8, target: 15, label: "Lentes Fotossensíveis" }
        },
        campaigns: [
          { name: "Semana Varilux", multiplier: 1.5, description: "Bônus de 50% na comissão para vendas de lentes Varilux X Series." },
          { name: "Combo Armação + Lente Solar", multiplier: 1.2, description: "Venda o segundo par solar com desconto e ganhe multiplicador de 1.2x." }
        ]
      },
      orders
    };
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao gerar dados do dashboard' });
  }
};
