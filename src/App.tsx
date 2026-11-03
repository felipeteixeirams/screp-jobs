/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Terminal,
  Cpu,
  CheckCircle2,
  XCircle,
  Send,
  FileCode,
  History,
  Play,
  RefreshCw,
  Copy,
  Check,
  ExternalLink,
  ShieldAlert,
  Sparkles,
  Filter,
  Trash2,
  Sun,
  Moon,
  ChevronRight,
  Code2,
  Layers,
  ArrowUpRight
} from 'lucide-react';

interface Job {
  id: string;
  titulo: string;
  empresa: string;
  portal?: string;
  link: string;
  data?: string;
  descricao?: string;
  score?: number;
  aprovado?: boolean;
  status?: string;
  data_processado?: string;
  resumo_motivo?: string;
  pontos_fortes?: string[];
  pontos_atencao?: string[];
}

interface EvaluationResult {
  score: number;
  aprovado: boolean;
  resumo_motivo: string;
  pontos_fortes: string[];
  pontos_atencao: string[];
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'simulator' | 'sandbox' | 'history' | 'code'>('simulator');
  const [darkMode, setDarkMode] = useState<boolean>(true);

  // Stats & History
  const [seenJobs, setSeenJobs] = useState<Job[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);

  // Pipeline simulation state
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [simulationLogs, setSimulationLogs] = useState<string[]>([]);
  const [simulationResult, setSimulationResult] = useState<any>(null);

  // Sandbox state
  const [sandboxJob, setSandboxJob] = useState({
    titulo: 'Senior Full Stack & AI Engineer (Python / LlamaIndex / React)',
    empresa: 'NeuralFlow Labs',
    portal: 'LinkedIn',
    link: 'https://www.linkedin.com/jobs/view/sample-01',
    descricao: `Estamos contratando Engenheiro de Software Full Stack e Engenheiro de IA Sênior.
Requisitos:
- Sólida experiência em Python, TypeScript e Node.js / NestJS.
- Vivência prática com IA Generativa, LlamaIndex, RAG (Retrieval-Augmented Generation) e Vector DBs.
- Arquitetura de microsserviços e Docker.
- Modelo: 100% Remoto (PJ ou CLT flexível com remuneração em USD/BRL).
- Conhecimentos em C# .NET são um diferencial.`
  });
  const [evaluatingSandbox, setEvaluatingSandbox] = useState<boolean>(false);
  const [sandboxEvaluation, setSandboxEvaluation] = useState<EvaluationResult | null>(null);

  // Code Hub state
  const [pythonFiles, setPythonFiles] = useState<Record<string, string>>({});
  const [selectedFile, setSelectedFile] = useState<string>('python_app/main.py');
  const [copiedFile, setCopiedFile] = useState<boolean>(false);

  // Telegram test modal/drawer state
  const [telegramStatus, setTelegramStatus] = useState<{ loading: boolean; message?: string; preview?: string }>({
    loading: false
  });

  // History search and filter
  const [historySearch, setHistorySearch] = useState<string>('');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'approved' | 'rejected'>('all');

  // Sync dark class on root document
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // Load seen_jobs and python files on mount
  useEffect(() => {
    fetchSeenJobs();
    fetchPythonFiles();
  }, []);

  const fetchSeenJobs = async () => {
    setLoadingHistory(true);
    try {
      const res = await fetch('/api/seen_jobs');
      const data = await res.json();
      if (data.success && Array.isArray(data.jobs)) {
        setSeenJobs(data.jobs);
      }
    } catch (err) {
      console.error('Failed to load seen jobs', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const fetchPythonFiles = async () => {
    try {
      const res = await fetch('/api/python_files');
      const data = await res.json();
      if (data.success && data.files) {
        setPythonFiles(data.files);
      }
    } catch (err) {
      console.error('Failed to load python files', err);
    }
  };

  const handleRunSimulation = async () => {
    setIsSimulating(true);
    setSimulationLogs(['Iniciando execução do pipeline...']);
    setSimulationResult(null);

    try {
      const res = await fetch('/api/simulate_pipeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const data = await res.json();

      if (data.success) {
        setSimulationLogs(data.logs || []);
        setSimulationResult(data);
        fetchSeenJobs(); // Refresh seen history
      } else {
        setSimulationLogs((prev) => [...prev, `[ERRO] Falha ao rodar simulação: ${data.error || 'Erro desconhecido'}`]);
      }
    } catch (err: any) {
      setSimulationLogs((prev) => [...prev, `[ERRO] Falha de conexão: ${err.message}`]);
    } finally {
      setIsSimulating(false);
    }
  };

  const handleEvaluateSandbox = async () => {
    setEvaluatingSandbox(true);
    setSandboxEvaluation(null);

    try {
      const res = await fetch('/api/evaluate_job', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job: sandboxJob })
      });
      const data = await res.json();

      if (data.success && data.evaluation) {
        setSandboxEvaluation(data.evaluation);
      } else {
        alert(data.error || 'Falha ao avaliar vaga com Gemini');
      }
    } catch (err: any) {
      alert(`Erro na requisição: ${err.message}`);
    } finally {
      setEvaluatingSandbox(false);
    }
  };

  const handleClearHistory = async () => {
    if (!window.confirm('Tem certeza de que deseja limpar o histórico de seen_jobs.json?')) return;
    try {
      const res = await fetch('/api/seen_jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'clear' })
      });
      const data = await res.json();
      if (data.success) {
        setSeenJobs([]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedFile(true);
    setTimeout(() => setCopiedFile(false), 2000);
  };

  const approvedSeenCount = seenJobs.filter((j) => j.aprovado).length;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors">
      {/* Top Bar Contract (3 zones, 1 row) */}
      <header className="flex items-center justify-between gap-8 px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur sticky top-0 z-40">
        {/* Zone 1: Single text element wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-sm">
            <Cpu className="w-4 h-4" />
          </div>
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            AI Job Hunter
          </span>
        </div>

        {/* Zone 2: Navigation Links / Tabs */}
        <nav className="hidden md:flex items-center gap-1">
          <button
            onClick={() => setActiveTab('simulator')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'simulator'
                ? 'bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-400 font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Pipeline Runner
          </button>
          <button
            onClick={() => setActiveTab('sandbox')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'sandbox'
                ? 'bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-400 font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Gemini Evaluator Sandbox
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'history'
                ? 'bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-400 font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            seen_jobs.json ({seenJobs.length})
          </button>
          <button
            onClick={() => setActiveTab('code')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'code'
                ? 'bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-400 font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Python &amp; GitHub Actions Code
          </button>
        </nav>

        {/* Zone 3: Primary Action & Controls */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => setDarkMode(!darkMode)}
            className="p-2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title={darkMode ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
            aria-label="Alternar tema"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            onClick={handleRunSimulation}
            disabled={isSimulating}
            className="flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50 shadow-sm"
          >
            {isSimulating ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Executando...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>Executar Pipeline</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* KPI Strip */}
        <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Vagas no Histórico</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {seenJobs.length}
              </span>
              <span className="text-xs text-slate-400 dark:text-slate-500">seen_jobs.json</span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Vagas Aprovadas (Score ≥ 75)</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {approvedSeenCount}
              </span>
              <span className="text-xs text-slate-400 dark:text-slate-500">Notificadas no Telegram</span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Modelo Avaliador</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-lg font-bold font-mono text-blue-600 dark:text-blue-400">
                gemini-2.5-flash
              </span>
            </div>
            <span className="text-xs text-slate-400 dark:text-slate-500">JSON Schema estrito</span>
          </div>

          <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Automação GitHub Actions</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-lg font-bold text-slate-900 dark:text-white">
                Cron a cada 6h
              </span>
            </div>
            <span className="text-xs text-slate-400 dark:text-slate-500">0 */6 * * *</span>
          </div>
        </section>

        {/* Tab 1: Simulator & Live Execution */}
        {activeTab === 'simulator' && (
          <div className="space-y-6">
            {/* Pipeline Step Overview */}
            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white uppercase mb-4">
                Fluxo de Execução da Automação
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
                  <div className="text-xs font-semibold text-blue-600 dark:text-blue-400 mb-1">1. Raspagem</div>
                  <div className="text-xs font-medium text-slate-900 dark:text-slate-200">LinkedIn &amp; Indeed</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    JobSpy: "Full Stack", "AI Engineer", "Python", "Remote/Brasil"
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
                  <div className="text-xs font-semibold text-blue-600 dark:text-blue-400 mb-1">2. Deduplicação</div>
                  <div className="text-xs font-medium text-slate-900 dark:text-slate-200">seen_jobs.json</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Ignora se ID ou link já existem (O(1) set lookup)
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
                  <div className="text-xs font-semibold text-blue-600 dark:text-blue-400 mb-1">3. Pré-Filtro</div>
                  <div className="text-xs font-medium text-slate-900 dark:text-slate-200">Opt-out em Python</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Descarta "Presencial", "Estágio", "Internship", "Júnior"
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
                  <div className="text-xs font-semibold text-blue-600 dark:text-blue-400 mb-1">4. Avaliação IA</div>
                  <div className="text-xs font-medium text-slate-900 dark:text-slate-200">Gemini 2.5 Flash</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Compara com perfil Full Stack + IA e gera score 0-100
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
                  <div className="text-xs font-semibold text-blue-600 dark:text-blue-400 mb-1">5. Alerta &amp; Histórico</div>
                  <div className="text-xs font-medium text-slate-900 dark:text-slate-200">Telegram &amp; Git</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Se Score ≥ 75, envia HTML via Bot API e persiste no repo
                  </div>
                </div>
              </div>
            </div>

            {/* Live Terminal Logs */}
            <div className="p-5 rounded-xl bg-slate-900 text-slate-100 border border-slate-800 shadow-md">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
                <div className="flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-mono font-semibold tracking-wide">
                    Live Execution Logs (Python Pipeline)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleRunSimulation}
                    disabled={isSimulating}
                    className="px-2.5 py-1 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded transition-colors disabled:opacity-50"
                  >
                    {isSimulating ? 'Executando...' : 'Iniciar Teste'}
                  </button>
                  <button
                    onClick={() => setSimulationLogs([])}
                    className="px-2 py-1 text-xs text-slate-400 hover:text-white transition-colors"
                  >
                    Limpar
                  </button>
                </div>
              </div>

              <div className="font-mono text-xs max-h-56 overflow-y-auto space-y-1 text-slate-300 pr-2">
                {simulationLogs.length === 0 ? (
                  <span className="text-slate-500 italic">
                    Clique em "Executar Pipeline" para disparar o ciclo completo de raspagem, filtro e avaliação...
                  </span>
                ) : (
                  simulationLogs.map((log, idx) => (
                    <div
                      key={idx}
                      className={
                        log.includes('APROVADA')
                          ? 'text-emerald-400 font-semibold'
                          : log.includes('❌') || log.includes('descartou')
                          ? 'text-amber-400'
                          : log.includes('[ERRO]')
                          ? 'text-rose-400'
                          : 'text-slate-300'
                      }
                    >
                      {log}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Results Grid if available */}
            {simulationResult && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Resultados da Última Rodada
                  </h3>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <span>{simulationResult.summary.evaluatedCount} avaliadas</span>
                    <span className="mx-2">·</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      {simulationResult.summary.approvedCount} aprovadas
                    </span>
                    <span className="mx-2">·</span>
                    <span>{simulationResult.summary.filteredOutCount} descartadas no pré-filtro</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Evaluated Jobs */}
                  {simulationResult.evaluatedJobs.map((item: any, idx: number) => {
                    const isApp = item.evaluation.aprovado;
                    return (
                      <div
                        key={idx}
                        className={`p-4 rounded-xl border bg-white dark:bg-slate-900 transition-all ${
                          isApp
                            ? 'border-emerald-300 dark:border-emerald-800/80 shadow-xs'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
                              <span>{item.job.portal || 'Portal'}</span>
                              <span aria-hidden="true">·</span>
                              <span>{item.job.empresa}</span>
                            </div>
                            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                              {item.job.titulo}
                            </h4>
                          </div>

                          <div className="text-right shrink-0">
                            <span
                              className={`text-lg font-bold font-mono tabular-nums ${
                                isApp ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                              }`}
                            >
                              {item.evaluation.score}/100
                            </span>
                            <div className="text-[11px] font-medium text-slate-500">
                              {isApp ? 'Aprovada' : 'Reprovada'}
                            </div>
                          </div>
                        </div>

                        <p className="mt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {item.evaluation.resumo_motivo}
                        </p>

                        {item.evaluation.pontos_fortes?.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/60">
                            <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                              Pontos Fortes:
                            </div>
                            <ul className="text-xs text-emerald-700 dark:text-emerald-400 space-y-0.5">
                              {item.evaluation.pontos_fortes.map((p: string, pIdx: number) => (
                                <li key={pIdx}>• {p}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {item.evaluation.pontos_atencao?.length > 0 && (
                          <div className="mt-2">
                            <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                              Pontos de Atenção:
                            </div>
                            <ul className="text-xs text-amber-700 dark:text-amber-400 space-y-0.5">
                              {item.evaluation.pontos_atencao.map((p: string, pIdx: number) => (
                                <li key={pIdx}>• {p}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                          {isApp ? (
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                              <Send className="w-3 h-3" /> Notificação enviada ao Telegram
                            </span>
                          ) : (
                            <span className="text-slate-400">Score &lt; 75 (Sem alerta)</span>
                          )}

                          <a
                            href={item.job.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-medium"
                          >
                            Ver Vaga <ArrowUpRight className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Gemini Evaluator Sandbox */}
        {activeTab === 'sandbox' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Input Form */}
            <div className="lg:col-span-7 p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                    Simulador de Avaliação Gemini 2.5 Flash
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Envie qualquer Job Description para testar o JSON Schema e os critérios de pontuação.
                  </p>
                </div>
                <div className="text-xs text-blue-600 dark:text-blue-400 font-mono font-medium">
                  google-genai SDK
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Título da Vaga
                  </label>
                  <input
                    type="text"
                    value={sandboxJob.titulo}
                    onChange={(e) => setSandboxJob({ ...sandboxJob, titulo: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                    placeholder="Ex: Senior Full Stack Developer"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Empresa &amp; Portal
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={sandboxJob.empresa}
                      onChange={(e) => setSandboxJob({ ...sandboxJob, empresa: e.target.value })}
                      className="w-2/3 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                      placeholder="Empresa"
                    />
                    <select
                      value={sandboxJob.portal}
                      onChange={(e) => setSandboxJob({ ...sandboxJob, portal: e.target.value })}
                      className="w-1/3 px-2 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="LinkedIn">LinkedIn</option>
                      <option value="Indeed">Indeed</option>
                      <option value="Outro">Outro</option>
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Link da Vaga
                </label>
                <input
                  type="text"
                  value={sandboxJob.link}
                  onChange={(e) => setSandboxJob({ ...sandboxJob, link: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  placeholder="https://..."
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Job Description Completa
                </label>
                <textarea
                  rows={8}
                  value={sandboxJob.descricao}
                  onChange={(e) => setSandboxJob({ ...sandboxJob, descricao: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  placeholder="Cole aqui o texto da descrição da vaga..."
                />
              </div>

              {/* Quick Preset Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs text-slate-500">Exemplos rápidos:</span>
                <button
                  onClick={() =>
                    setSandboxJob({
                      titulo: 'AI Engineer & Full Stack Python (100% Remoto)',
                      empresa: 'Cognitive Data Inc.',
                      portal: 'LinkedIn',
                      link: 'https://linkedin.com/jobs/view/sample-ai',
                      descricao:
                        'Buscamos Desenvolvedor Full Stack com forte vivência em Python, TypeScript, Node.js e Docker. Atuação em RAG com LlamaIndex e LangChain, construção de microsserviços em NestJS e APIs de alta vazão. 100% Remoto, modelo PJ ou CLT.'
                    })
                  }
                  className="px-2.5 py-1 text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                >
                  Match Perfeito (Full Stack + IA)
                </button>
                <button
                  onClick={() =>
                    setSandboxJob({
                      titulo: 'Desenvolvedor PHP & Oracle (Presencial São Paulo)',
                      empresa: 'Legado Tech Corp',
                      portal: 'Indeed',
                      link: 'https://indeed.com/view/sample-presencial',
                      descricao:
                        'Vaga para programador PHP 5.6 presencial com banco Oracle e PL/SQL. Trabalho Presencial de segunda a sexta no escritório.'
                    })
                  }
                  className="px-2.5 py-1 text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                >
                  Opt-out (Presencial / Incompatível)
                </button>
              </div>

              <div className="pt-2">
                <button
                  onClick={handleEvaluateSandbox}
                  disabled={evaluatingSandbox}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50 shadow-sm"
                >
                  {evaluatingSandbox ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Consultando Gemini 2.5 Flash...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Avaliar com Gemini 2.5 Flash</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Evaluation Results & Telegram Preview */}
            <div className="lg:col-span-5 space-y-4">
              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-3">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                    Saída Estruturada (JSON Schema)
                  </h3>
                  {sandboxEvaluation && (
                    <span
                      className={`text-xs font-bold font-mono px-2 py-0.5 rounded ${
                        sandboxEvaluation.aprovado
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                          : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      Score: {sandboxEvaluation.score}/100
                    </span>
                  )}
                </div>

                {!sandboxEvaluation ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    Clique em "Avaliar com Gemini 2.5 Flash" para gerar a nota e a justificativa técnica.
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <div className="text-[11px] font-semibold text-slate-500 uppercase">
                        Decisão de Aprovação
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        {sandboxEvaluation.aprovado ? (
                          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-4 h-4" /> Vaga Aprovada (Score ≥ 75)
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-xs font-bold text-rose-600 dark:text-rose-400">
                            <XCircle className="w-4 h-4" /> Vaga Reprovada (Score &lt; 75)
                          </div>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="text-[11px] font-semibold text-slate-500 uppercase">
                        Resumo do Motivo
                      </div>
                      <p className="mt-1 text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-lg border border-slate-200/60 dark:border-slate-700/60">
                        {sandboxEvaluation.resumo_motivo}
                      </p>
                    </div>

                    {sandboxEvaluation.pontos_fortes?.length > 0 && (
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500 uppercase mb-1">
                          Pontos Fortes Identificados
                        </div>
                        <ul className="text-xs text-emerald-700 dark:text-emerald-400 space-y-1">
                          {sandboxEvaluation.pontos_fortes.map((p, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <span className="font-bold">•</span>
                              <span>{p}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {sandboxEvaluation.pontos_atencao?.length > 0 && (
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500 uppercase mb-1">
                          Pontos de Atenção / Lacunas
                        </div>
                        <ul className="text-xs text-amber-700 dark:text-amber-400 space-y-1">
                          {sandboxEvaluation.pontos_atencao.map((p, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <span className="font-bold">•</span>
                              <span>{p}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Telegram Card Mockup */}
              <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-slate-300/80 dark:border-slate-800">
                <div className="flex items-center gap-2 pb-2 text-xs font-bold text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 mb-2">
                  <Send className="w-3.5 h-3.5 text-blue-500" />
                  <span>Preview do Alerta Telegram (Formato HTML)</span>
                </div>

                <div className="p-3 rounded-lg bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 text-xs text-slate-800 dark:text-slate-200 space-y-1.5 font-sans leading-relaxed shadow-xs">
                  <div className="font-bold text-blue-600 dark:text-blue-400">
                    🚀 EXCELENTE | NOVA OPORTUNIDADE
                  </div>
                  <div>
                    💼 <b>{sandboxJob.titulo}</b>
                  </div>
                  <div className="text-slate-600 dark:text-slate-400">
                    🏢 <b>Empresa:</b> {sandboxJob.empresa} (<i>{sandboxJob.portal}</i>)
                  </div>
                  <div>
                    ⭐ <b>Score IA:</b>{' '}
                    <code className="font-mono bg-slate-100 dark:bg-slate-900 px-1 py-0.5 rounded text-emerald-600 dark:text-emerald-400 font-bold">
                      {sandboxEvaluation ? sandboxEvaluation.score : 92}/100
                    </code>
                  </div>

                  <div className="pt-1 text-[11px] text-slate-600 dark:text-slate-300">
                    📝 <b>Resumo da Avaliação:</b>
                    <br />
                    {sandboxEvaluation
                      ? sandboxEvaluation.resumo_motivo
                      : 'Forte aderência às tecnologias principais de Full Stack (Python, TypeScript, NestJS) e Engenharia de IA (RAG/Docker). Vaga 100% Remota.'}
                  </div>

                  <div className="pt-2 text-blue-600 dark:text-blue-400 underline font-medium">
                    🔗 Clique aqui para ver a vaga e se candidatar
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: seen_jobs.json History */}
        {activeTab === 'history' && (
          <div className="space-y-4">
            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                    Histórico Persistido: seen_jobs.json
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Garante deduplicação estrita de vagas no GitHub Actions para evitar chamadas duplicadas à IA.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={fetchSeenJobs}
                    className="p-1.5 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors flex items-center gap-1 border border-slate-200 dark:border-slate-700"
                    title="Recarregar dados"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
                    <span>Atualizar</span>
                  </button>
                  <button
                    onClick={handleClearHistory}
                    className="p-1.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors flex items-center gap-1 border border-rose-200 dark:border-rose-900"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Limpar Histórico</span>
                  </button>
                </div>
              </div>

              {/* Filter & Search Bar */}
              <div className="pt-4 flex flex-col sm:flex-row gap-3">
                <div className="flex-1">
                  <input
                    type="text"
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    placeholder="Filtrar por título, empresa ou link..."
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg shrink-0">
                  <button
                    onClick={() => setHistoryFilter('all')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                      historyFilter === 'all'
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    Todas ({seenJobs.length})
                  </button>
                  <button
                    onClick={() => setHistoryFilter('approved')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                      historyFilter === 'approved'
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    Aprovadas ({approvedSeenCount})
                  </button>
                  <button
                    onClick={() => setHistoryFilter('rejected')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                      historyFilter === 'rejected'
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    Descartadas / Reprovadas ({seenJobs.length - approvedSeenCount})
                  </button>
                </div>
              </div>

              {/* Data Table */}
              <div className="mt-4 border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Vaga &amp; Empresa</th>
                      <th className="py-2.5 px-3 font-semibold">Status / Decisão</th>
                      <th className="py-2.5 px-3 font-semibold font-mono text-right">Score IA</th>
                      <th className="py-2.5 px-3 font-semibold font-mono text-right">Data</th>
                      <th className="py-2.5 px-3 font-semibold text-center">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {seenJobs.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-400">
                          Nenhuma vaga no histórico ainda. Execute o pipeline para popular o seen_jobs.json.
                        </td>
                      </tr>
                    ) : (
                      seenJobs
                        .filter((job) => {
                          if (historyFilter === 'approved' && !job.aprovado) return false;
                          if (historyFilter === 'rejected' && job.aprovado) return false;
                          if (historySearch) {
                            const q = historySearch.toLowerCase();
                            const matchTitle = (job.titulo || '').toLowerCase().includes(q);
                            const matchCompany = (job.empresa || '').toLowerCase().includes(q);
                            const matchId = (job.id || '').toLowerCase().includes(q);
                            return matchTitle || matchCompany || matchId;
                          }
                          return true;
                        })
                        .map((job, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-slate-900 dark:text-white">
                                {job.titulo || 'Sem título'}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {job.empresa || 'Empresa desconhecida'} · ID: <span className="font-mono">{job.id || 'N/A'}</span>
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              {job.aprovado ? (
                                <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Aprovada
                                </span>
                              ) : (
                                <span className="text-slate-500 dark:text-slate-400">
                                  {job.status || 'Reprovada'}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                              {job.score !== undefined ? (
                                <span className={job.score >= 75 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}>
                                  {job.score}/100
                                </span>
                              ) : (
                                <span className="text-slate-400">-</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-slate-500 text-[11px] tabular-nums">
                              {job.data_processado ? job.data_processado.slice(0, 10) : '-'}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              {job.link ? (
                                <a
                                  href={job.link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                                >
                                  Link <ArrowUpRight className="w-3 h-3" />
                                </a>
                              ) : (
                                <span className="text-slate-400">-</span>
                              )}
                            </td>
                          </tr>
                        ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Python & GitHub Actions Code Hub */}
        {activeTab === 'code' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* File List Navigation */}
            <div className="lg:col-span-4 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Arquivos do Sistema
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Arquivos Python prontos para rodar no GitHub Actions ou máquina local.
                </p>
              </div>

              <div className="space-y-1">
                {[
                  { file: 'python_app/main.py', label: 'main.py', desc: 'Orquestrador do Pipeline' },
                  { file: 'python_app/scraper.py', label: 'scraper.py', desc: 'Raspagem LinkedIn & Indeed (JobSpy)' },
                  { file: 'python_app/filters.py', label: 'filters.py', desc: 'Pré-filtro (Opt-out Rápido)' },
                  { file: 'python_app/ai_evaluator.py', label: 'ai_evaluator.py', desc: 'Gemini 2.5 Flash & JSON Schema' },
                  { file: 'python_app/telegram_bot.py', label: 'telegram_bot.py', desc: 'Notificações HTML Telegram' },
                  { file: '.github/workflows/job_scraper.yml', label: 'job_scraper.yml', desc: 'Workflow GitHub Actions CI/CD' },
                  { file: 'requirements.txt', label: 'requirements.txt', desc: 'Dependências Python' },
                  { file: 'README.md', label: 'README.md', desc: 'Guia de Configuração e Secrets' },
                ].map((item) => (
                  <button
                    key={item.file}
                    onClick={() => setSelectedFile(item.file)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors flex items-center justify-between ${
                      selectedFile === item.file
                        ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-900 font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div>
                      <div className="font-mono">{item.label}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{item.desc}</div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                ))}
              </div>

              {/* Secrets Setup Reminder */}
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
                <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
                  <span>Secrets do GitHub Actions</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  Cadastre no repositório GitHub (Settings &gt; Secrets):
                </p>
                <div className="font-mono text-[11px] bg-slate-200/70 dark:bg-slate-900 p-2 rounded space-y-0.5">
                  <div>GEMINI_API_KEY</div>
                  <div>TELEGRAM_BOT_TOKEN</div>
                  <div>TELEGRAM_CHAT_ID</div>
                </div>
              </div>
            </div>

            {/* Code Viewer */}
            <div className="lg:col-span-8 p-5 rounded-xl bg-slate-950 text-slate-100 border border-slate-800 flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
                <div className="flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-blue-400" />
                  <span className="font-mono text-xs font-semibold text-slate-200">
                    {selectedFile}
                  </span>
                </div>

                <button
                  onClick={() => copyToClipboard(pythonFiles[selectedFile] || '')}
                  className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white rounded transition-colors"
                >
                  {copiedFile ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copiar Código</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex-1 overflow-auto max-h-[560px]">
                <pre className="font-mono text-xs text-slate-300 leading-relaxed whitespace-pre p-2">
                  {pythonFiles[selectedFile] || '# Carregando arquivo...'}
                </pre>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 py-4 px-6 text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-2 bg-white dark:bg-slate-900">
        <div>
          AI Job Hunter &amp; Automation System · Powered by Gemini 2.5 Flash &amp; python-jobspy
        </div>
        <div className="flex items-center gap-3">
          <span>GitHub Actions Ready</span>
          <span aria-hidden="true">·</span>
          <span>100% Remoto</span>
          <span aria-hidden="true">·</span>
          <span>Telegram Alerts</span>
        </div>
      </footer>
    </div>
  );
}
