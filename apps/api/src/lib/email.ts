import { env } from '../env';

interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail({ to, subject, html }: SendEmailParams): Promise<void> {
  if (!env.resendApiKey) {
    console.log(`[email:noop] destinatario=${to} assunto="${subject}" (RESEND_API_KEY nao configurada)`);
    return;
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: env.emailFrom, to, subject, html }),
    });

    if (!response.ok) {
      const body = await response.text();
      console.error(`[email:erro] status=${response.status} destinatario=${to} body=${body}`);
    }
  } catch (err) {
    console.error(`[email:erro] falha ao enviar para ${to}:`, err);
  }
}

function currency(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function layout(title: string, bodyHtml: string): string {
  return `
    <div style="font-family: 'Inter', Arial, sans-serif; background: #f6faf7; padding: 24px;">
      <div style="max-width: 480px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8e4;">
        <div style="background: #0d3b38; padding: 20px 28px;">
          <span style="color: #ffffff; font-weight: 800; font-size: 16px;">OptiCore 360</span>
        </div>
        <div style="padding: 28px;">
          <h2 style="color: #0d3b38; margin: 0 0 12px; font-size: 19px;">${title}</h2>
          ${bodyHtml}
        </div>
        <div style="padding: 16px 28px; border-top: 1px solid #e2e8e4; color: #7a8983; font-size: 11px;">
          Esta é uma mensagem automática do OptiCore 360. Não é necessário responder este e-mail.
        </div>
      </div>
    </div>
  `;
}

export function welcomeEmailTemplate(userName: string, companyName: string): string {
  return layout(
    `Bem-vindo(a), ${userName}!`,
    `<p style="color:#33413c; font-size:14px; line-height:1.6;">
       A conta da <b>${companyName}</b> foi criada com sucesso no OptiCore 360.
       Você já pode acessar o painel para cadastrar clientes, receitas e começar a organizar a operação da sua ótica.
     </p>`,
  );
}

const PLAN_LABEL: Record<string, string> = {
  BASICO: 'Básico',
  PROFISSIONAL: 'Profissional',
  ENTERPRISE: 'Enterprise',
};

export function planChangedEmailTemplate(userName: string, companyName: string, plan: string): string {
  return layout(
    'Plano atualizado',
    `<p style="color:#33413c; font-size:14px; line-height:1.6;">
       Olá, ${userName}. A assinatura da <b>${companyName}</b> no OptiCore 360 foi atualizada para o plano
       <b>${PLAN_LABEL[plan] ?? plan}</b>.
     </p>`,
  );
}
