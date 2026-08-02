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

export function budgetSentEmailTemplate(customerName: string, companyName: string, total: number): string {
  return layout(
    'Seu orçamento chegou',
    `<p style="color:#33413c; font-size:14px; line-height:1.6;">
       Olá, ${customerName}. A <b>${companyName}</b> enviou um orçamento no valor de
       <b>${currency(total)}</b> para sua avaliação. Entre em contato com a loja para tirar dúvidas ou aprovar.
     </p>`,
  );
}

export function saleReceiptEmailTemplate(customerName: string, companyName: string, total: number, saleId: string): string {
  return layout(
    'Pagamento confirmado',
    `<p style="color:#33413c; font-size:14px; line-height:1.6;">
       Olá, ${customerName}. Recebemos a quitação do valor de <b>${currency(total)}</b> referente ao pedido
       <b>#${saleId.slice(0, 8)}</b> na <b>${companyName}</b>. Obrigado pela confiança!
     </p>`,
  );
}

export function warrantyUpdateEmailTemplate(
  customerName: string,
  companyName: string,
  statusLabel: string,
  resolution?: string | null,
): string {
  return layout(
    'Atualização da sua garantia',
    `<p style="color:#33413c; font-size:14px; line-height:1.6;">
       Olá, ${customerName}. Sua solicitação de garantia na <b>${companyName}</b> teve uma atualização de status:
       <b>${statusLabel}</b>.
       ${resolution ? `<br/><br/><i>${resolution}</i>` : ''}
     </p>`,
  );
}
