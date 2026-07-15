import { useState, useEffect } from 'react';
import { SurfaceCard as Card } from '../../components/PageChrome';
import { Plus, Wallet, ArrowDownCircle, ArrowUpCircle, CheckCircle, Clock } from 'lucide-react';
import { apiFetch } from '../../services/apiClient';
import { apiPath } from '../../services/apiBase';

export function FinanceDashboard() {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      try {
        const [txRes, accRes] = await Promise.all([
          apiFetch(apiPath(`/finance/transactions?page=${page}&limit=20`)).then(res => res.json()),
          apiFetch(apiPath('/finance/accounts')).then(res => res.json())
        ]);
        setTransactions(txRes?.data || []);
        setTotalPages(txRes?.meta?.totalPages || 1);
        setAccounts(accRes || []);
      } catch (error) {
        console.error("Failed to fetch finance data", error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [page]);

  const totalBalance = accounts.reduce((acc, account) => acc + (account.balanceCents || 0), 0);
  const pendingIncome = transactions.filter(t => t.type === 'INCOME' && t.status === 'PENDING').reduce((acc, t) => acc + (t.amountCents || 0), 0);
  const pendingExpense = transactions.filter(t => t.type === 'EXPENSE' && t.status === 'PENDING').reduce((acc, t) => acc + (t.amountCents || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-100">Controle Financeiro</h1>
          <p className="text-slate-400">Gerencie contas a pagar, receber e o fluxo de caixa.</p>
        </div>
        <div className="flex space-x-2">
          <button className="px-4 py-2 text-sm font-medium rounded-md bg-slate-800 border border-slate-700 text-slate-300 hover:text-white transition-colors">
            Plano de Contas
          </button>
          <button className="flex items-center px-4 py-2 text-sm font-medium rounded-md bg-teal-600 hover:bg-teal-700 text-white shadow-lg shadow-teal-500/20 transition-colors">
            <Plus className="w-4 h-4 mr-2" />
            Novo Lançamento
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-slate-900 border-slate-800">
          <div className="p-6">
            <div className="flex flex-row items-center justify-between pb-2">
              <h3 className="text-sm font-medium text-slate-400">Saldo em Contas</h3>
              <Wallet className="h-4 w-4 text-slate-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-white">
                {(totalBalance / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </div>
              <p className="text-xs text-slate-500 mt-1">Soma de todos os caixas</p>
            </div>
          </div>
        </Card>
        
        <Card className="bg-slate-900 border-slate-800">
          <div className="p-6">
            <div className="flex flex-row items-center justify-between pb-2">
              <h3 className="text-sm font-medium text-slate-400">A Receber</h3>
              <ArrowUpCircle className="h-4 w-4 text-emerald-500" />
            </div>
            <div>
              <div className="text-2xl font-bold text-emerald-400">
                {(pendingIncome / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </div>
              <p className="text-xs text-slate-500 mt-1">Lançamentos pendentes</p>
            </div>
          </div>
        </Card>
        
        <Card className="bg-slate-900 border-slate-800">
          <div className="p-6">
            <div className="flex flex-row items-center justify-between pb-2">
              <h3 className="text-sm font-medium text-slate-400">A Pagar</h3>
              <ArrowDownCircle className="h-4 w-4 text-rose-500" />
            </div>
            <div>
              <div className="text-2xl font-bold text-rose-400">
                {(pendingExpense / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </div>
              <p className="text-xs text-slate-500 mt-1">Lançamentos pendentes</p>
            </div>
          </div>
        </Card>
      </div>

      <Card className="bg-slate-900 border-slate-800">
        <div className="p-6">
          <div className="mb-4">
            <h3 className="text-lg font-medium text-slate-100">Lançamentos</h3>
            <p className="text-sm text-slate-400">Contas a pagar e receber do período.</p>
          </div>
          <div>
            {loading ? (
              <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-500"></div></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left text-slate-300">
                  <thead className="text-xs text-slate-400 uppercase bg-slate-800/50">
                    <tr>
                      <th className="px-4 py-3">Vencimento</th>
                      <th className="px-4 py-3">Descrição</th>
                      <th className="px-4 py-3">Categoria</th>
                      <th className="px-4 py-3">Valor</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-slate-500">Nenhum lançamento encontrado.</td>
                      </tr>
                    ) : (
                      transactions.map((tx: any) => (
                        <tr key={tx.id} className="border-b border-slate-800 hover:bg-slate-800/20">
                          <td className="px-4 py-3 whitespace-nowrap">{new Date(tx.dueDate).toLocaleDateString('pt-BR')}</td>
                          <td className="px-4 py-3 font-medium text-white">{tx.description}</td>
                          <td className="px-4 py-3 text-slate-400">{tx.category?.name || '---'}</td>
                          <td className={`px-4 py-3 font-semibold ${tx.type === 'INCOME' ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {tx.type === 'INCOME' ? '+' : '-'} {(tx.amountCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                          </td>
                          <td className="px-4 py-3">
                            {tx.status === 'PAID' ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-500/10 text-emerald-400">
                                <CheckCircle className="w-3 h-3 mr-1" /> Pago
                              </span>
                            ) : tx.status === 'OVERDUE' ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-rose-500/10 text-rose-400">
                                <Clock className="w-3 h-3 mr-1" /> Atrasado
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-500/10 text-amber-400">
                                <Clock className="w-3 h-3 mr-1" /> Pendente
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {tx.status !== 'PAID' && (
                              <button className="px-3 py-1 text-xs font-medium rounded-md text-teal-400 hover:text-teal-300 hover:bg-teal-400/10 transition-colors">
                                Baixar
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          {!loading && (page > 1 || page < totalPages) && (
            <div className="flex items-center justify-between border-t border-slate-800 pt-4 mt-4">
              <button
                disabled={page <= 1}
                onClick={() => setPage(p => p - 1)}
                className="px-4 py-2 text-sm font-medium rounded-md bg-slate-800 border border-slate-700 text-slate-300 hover:text-white transition-colors disabled:opacity-50"
              >
                Anterior
              </button>
              <span className="text-sm text-slate-400">Página {page} de {totalPages}</span>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage(p => p + 1)}
                className="px-4 py-2 text-sm font-medium rounded-md bg-slate-800 border border-slate-700 text-slate-300 hover:text-white transition-colors disabled:opacity-50"
              >
                Próxima
              </button>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
