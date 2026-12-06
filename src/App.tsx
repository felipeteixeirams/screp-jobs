/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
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
  Sparkles,
  Filter,
  Trash2,
  Sun,
  Moon,
  ArrowUpRight,
  AlertTriangle,
  Plus,
  X,
  RotateCcw,
  SlidersHorizontal,
  Menu,
  Search,
  Briefcase,
  Bot,
  ChevronRight,
  Code2,
  MessageSquare,
  BellRing,
  Monitor,
  Palette,
  Clock,
  Volume2,
  VolumeX,
  HardDrive,
  Folder,
  Sliders,
  Tv,
  HelpCircle,
  ExternalLink,
  BarChart3,
  TrendingUp,
  Activity,
  Layers,
  ShieldCheck,
  FileText,
  PieChart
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

type ThemeMode = 'dark' | 'light' | 'win95';
type WindowState = 'normal' | 'minimized' | 'maximized';

const DEFAULT_DISQUALIFY_LIST = [
  'estágio',
  'estagio',
  'internship',
  'intern',
  'júnior',
  'junior',
  'jr',
  'trainee',
  'banco de talentos',
  'banco de currículos'
];

const DEFAULT_SEARCH_TERMS_LIST = [
  'Full Stack',
  'AI Engineer',
  'Desenvolvedor Python',
  'Software Analyst'
];

const DEFAULT_CANDIDATE_PROFILE = `PERFIL DO CANDIDATO ALVO:
- Especialidade: Desenvolvedor Full Stack e Engenheiro de IA
- Tecnologias Dominantes (Pleno / Sênior): Python, JavaScript, TypeScript, Node.js, NestJS, React/Next.js, LlamaIndex, RAG, Docker
- Stack em Nível Júnior (< 1 ano): C# e .NET (vagas dedicadas a .NET/C# devem ser reprovadas / ter score reduzido)
- Stack Excluída: NÃO aceita vagas de Java ou frameworks/bibliotecas do ecossistema Java (Java EE, Spring Boot, Hibernate, JPA, Quarkus, etc.)
- Modelo de Trabalho: Preferência 100% Remoto (PJ ou CLT); mudança de endereço avaliada pelo critério de localização
- Viagens a Negócios: NÃO aceita vagas com disponibilidade para viajar a negócios/trabalho
- Idioma: Inglês nível A2 (apenas leitura e escrita técnica básica). NÃO aceita nível B1/B2/C1/C2 nem qualquer conversação em inglês (mesmo "conversação técnica" ou "sem fluência nativa"). Vagas que não citam conversação expressamente NÃO exigem reuniões em inglês.
- Nível de Experiência: Pleno/Sênior/Especialista em Python/JS/TS/Node/IA (vagas júnior, estágio ou dedicadas a .NET/C# não são compatíveis)`;

export default function App() {
  const [activeTab, setActiveTab] = useState<'monitor' | 'history' | 'metrics' | 'filters' | 'sandbox' | 'telegram' | 'code'>('monitor');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [startMenuOpen, setStartMenuOpen] = useState<boolean>(false);
  const [activeDropdown, setActiveDropdown] = useState<'file' | 'view' | 'options' | 'help' | null>(null);

  // Win95 Specific Interactive Desktop State
  const [windowState, setWindowState] = useState<WindowState>('normal');
  const [aboutModalOpen, setAboutModalOpen] = useState<boolean>(false);
  const [recycleModalOpen, setRecycleModalOpen] = useState<boolean>(false);
  const [resetMetricsModalOpen, setResetMetricsModalOpen] = useState<boolean>(false);
  const [selectedDesktopIcon, setSelectedDesktopIcon] = useState<string | null>(null);

  // Sound & CRT Retro Effects
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ai_job_sound') !== 'false';
    } catch {
      return true;
    }
  });

  const [crtEnabled, setCrtEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ai_job_crt') === 'true';
    } catch {
      return false;
    }
  });

  // Theme Mode State: High Contrast Dark, High Contrast Light, or Windows 95 Retro
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('ai_job_theme');
      if (saved === 'dark' || saved === 'light' || saved === 'win95') return saved;
    } catch (e) {}
    return 'dark';
  });

  // Filter & Custom Parameters State
  const [disqualifyKeywords, setDisqualifyKeywords] = useState<string[]>(DEFAULT_DISQUALIFY_LIST);
  const [newKeywordInput, setNewKeywordInput] = useState<string>('');
  const [minScore, setMinScore] = useState<number>(85);
  const [searchTerms, setSearchTerms] = useState<string[]>(DEFAULT_SEARCH_TERMS_LIST);
  const [newSearchTermInput, setNewSearchTermInput] = useState<string>('');
  const [candidateProfile, setCandidateProfile] = useState<string>(DEFAULT_CANDIDATE_PROFILE);
  const [maxJobsToEval, setMaxJobsToEval] = useState<number>(15);
  const [selectedAiModel, setSelectedAiModel] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('ai_job_model');
      if (saved && !saved.startsWith('gemini-2.5') && !saved.startsWith('gemini-1.5') && !saved.startsWith('gemini-2.0')) {
        return saved;
      }
    } catch {}
    return 'gemini-3.1-flash-lite';
  });
  const [filtersSavedToast, setFiltersSavedToast] = useState<boolean>(false);

  // Telegram credentials (configured for Felipe)
  const [telegramToken, setTelegramToken] = useState<string>('9297509711:AAE4O0WBStpjHFKCnTukYOQrqm6CEAi-VKY');
  const [telegramChatId, setTelegramChatId] = useState<string>('939664615');
  const [telegramSending, setTelegramSending] = useState<boolean>(false);
  const [telegramFeedback, setTelegramFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Stats & History
  const [seenJobs, setSeenJobs] = useState<Job[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);

  // Pipeline Metrics & Evolution Spec State
  const [pipelineMetrics, setPipelineMetrics] = useState<any>(null);
  const [loadingMetrics, setLoadingMetrics] = useState<boolean>(false);
  const [evolutionSpec, setEvolutionSpec] = useState<string>('');
  const [specSubTab, setSpecSubTab] = useState<'funnel' | 'runs_history' | 'spec_doc' | 'filter_audit'>('funnel');
  const [specCopied, setSpecCopied] = useState<boolean>(false);
  const [filterAuditData, setFilterAuditData] = useState<any>(null);
  const [loadingFilterAudit, setLoadingFilterAudit] = useState<boolean>(false);

  const fetchFilterAudit = async () => {
    setLoadingFilterAudit(true);
    try {
      const res = await fetch('/api/filter_audit');
      const data = await res.json();
      if (data.success && data.audit) {
        setFilterAuditData(data.audit);
      }
    } catch (err) {
      console.error('Failed to fetch filter audit', err);
    } finally {
      setLoadingFilterAudit(false);
    }
  };


  // Live preview & Telegram status
  const [systemStatus, setSystemStatus] = useState<{
    geminiKeyActive: boolean;
    model: string;
    telegramBot: string;
    telegramChatId: string;
    seenJobsCount: number;
    dryRunCount: number;
  } | null>(null);

  // Pipeline simulation state
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [simulationMode, setSimulationMode] = useState<'fresh_scrape' | 'audit_history'>('fresh_scrape');
  const [simulationLogs, setSimulationLogs] = useState<string[]>([]);
  const [logFilter, setLogFilter] = useState<'all' | 'approved' | 'discarded' | 'errors'>('all');
  const [simulationResult, setSimulationResult] = useState<any>(null);

  // Sandbox state
  const [sandboxJob, setSandboxJob] = useState({
    titulo: 'Senior Full Stack & AI Engineer (Python / LlamaIndex / React)',
    empresa: 'NeuralFlow Labs',
    portal: 'LinkedIn',
    link: 'https://www.linkedin.com/jobs/view/4482541880/',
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
  const [sandboxError, setSandboxError] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);

  // Code Hub state
  const [pythonFiles, setPythonFiles] = useState<Record<string, string>>({});
  const [selectedFile, setSelectedFile] = useState<string>('python_app/main.py');
  const [copiedFile, setCopiedFile] = useState<boolean>(false);

  // History search and filter
  const [historySearch, setHistorySearch] = useState<string>('');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'approved' | 'rejected'>('all');

  // Live Windows 95 System Clock
  const [systemTime, setSystemTime] = useState<string>(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setSystemTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  // Native Web Audio Synthesizer for Authentic Windows 95 Sound Effects
  const playWin95Audio = (type: 'startup' | 'click' | 'chord' | 'ding' | 'recycle' | 'success') => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') ctx.resume();

      if (type === 'click') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(800, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(320, ctx.currentTime + 0.03);
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.005, ctx.currentTime + 0.03);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.035);
      } else if (type === 'ding') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1046.5, ctx.currentTime);
        gain.gain.setValueAtTime(0.25, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.5);
      } else if (type === 'chord' || type === 'startup') {
        // Win95 Ethereal Chord Sequence (C major 9th Brian Eno ambient chord)
        const notes = [261.63, 392.00, 523.25, 659.25, 783.99, 987.77, 1046.50];
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(freq, ctx.currentTime);
          const start = ctx.currentTime + (idx * 0.1);
          gain.gain.setValueAtTime(0.0001, ctx.currentTime);
          gain.gain.setValueAtTime(0.12 / (idx + 1), start);
          gain.gain.exponentialRampToValueAtTime(0.001, start + 1.8);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 2.0);
        });
      } else if (type === 'recycle') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(70, ctx.currentTime + 0.25);
        gain.gain.setValueAtTime(0.18, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.005, ctx.currentTime + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.26);
      } else if (type === 'success') {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, ctx.currentTime);
          const start = ctx.currentTime + (idx * 0.08);
          gain.gain.setValueAtTime(0.15, start);
          gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.35);
        });
      }
    } catch {
      // Audio fallback
    }
  };

  // Sync theme class on root document
  useEffect(() => {
    try {
      localStorage.setItem('ai_job_theme', themeMode);
    } catch (e) {}

    const root = document.documentElement;
    if (themeMode === 'dark') {
      root.classList.add('dark');
      root.classList.remove('win95');
    } else if (themeMode === 'win95') {
      root.classList.remove('dark');
      root.classList.add('win95');
      playWin95Audio('chord');
    } else {
      root.classList.remove('dark');
      root.classList.remove('win95');
    }
  }, [themeMode]);

  useEffect(() => {
    try {
      localStorage.setItem('ai_job_sound', String(soundEnabled));
    } catch {}
  }, [soundEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem('ai_job_crt', String(crtEnabled));
    } catch {}
  }, [crtEnabled]);

  // Load seen_jobs, metrics, evolution spec, system status and python files on mount
  useEffect(() => {
    fetchSeenJobs();
    fetchPythonFiles();
    fetchPipelineMetrics();
    fetchEvolutionSpec();
    fetchSystemStatus();
    fetchFilterAudit();

    try {
      const savedKeywords = localStorage.getItem('ai_job_disqualify_keywords');
      if (savedKeywords) setDisqualifyKeywords(JSON.parse(savedKeywords));
      const savedMinScore = localStorage.getItem('ai_job_min_score');
      if (savedMinScore) setMinScore(Number(savedMinScore));
      const savedSearchTerms = localStorage.getItem('ai_job_search_terms');
      if (savedSearchTerms) setSearchTerms(JSON.parse(savedSearchTerms));
      const savedProfile = localStorage.getItem('ai_job_candidate_profile');
      if (savedProfile) setCandidateProfile(savedProfile);
      const savedModel = localStorage.getItem('ai_job_model');
      if (savedModel) setSelectedAiModel(savedModel);
    } catch (e) {
      console.warn('Could not load filters from localStorage', e);
    }
  }, []);

  const saveFiltersToStorage = () => {
    try {
      localStorage.setItem('ai_job_disqualify_keywords', JSON.stringify(disqualifyKeywords));
      localStorage.setItem('ai_job_min_score', String(minScore));
      localStorage.setItem('ai_job_search_terms', JSON.stringify(searchTerms));
      localStorage.setItem('ai_job_candidate_profile', candidateProfile);
      localStorage.setItem('ai_job_model', selectedAiModel);
      setFiltersSavedToast(true);
      playWin95Audio('success');
      setTimeout(() => setFiltersSavedToast(false), 2500);
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddKeyword = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = newKeywordInput.trim().toLowerCase();
    if (clean && !disqualifyKeywords.includes(clean)) {
      setDisqualifyKeywords([...disqualifyKeywords, clean]);
      setNewKeywordInput('');
      playWin95Audio('click');
    }
  };

  const handleRemoveKeyword = (kw: string) => {
    setDisqualifyKeywords(disqualifyKeywords.filter((k) => k !== kw));
    playWin95Audio('click');
  };

  const handleAddSearchTerm = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = newSearchTermInput.trim();
    if (clean && !searchTerms.includes(clean)) {
      setSearchTerms([...searchTerms, clean]);
      setNewSearchTermInput('');
      playWin95Audio('click');
    }
  };

  const handleRemoveSearchTerm = (term: string) => {
    setSearchTerms(searchTerms.filter((t) => t !== term));
    playWin95Audio('click');
  };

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

  const fetchPipelineMetrics = async () => {
    setLoadingMetrics(true);
    try {
      const res = await fetch('/api/metrics');
      const data = await res.json();
      if (data.success && data.metrics) {
        setPipelineMetrics(data.metrics);
      }
    } catch (err) {
      console.error('Failed to load pipeline metrics', err);
    } finally {
      setLoadingMetrics(false);
    }
  };

  const fetchEvolutionSpec = async () => {
    try {
      const res = await fetch('/api/specs/evolution');
      const data = await res.json();
      if (data.success && data.content) {
        setEvolutionSpec(data.content);
      }
    } catch (err) {
      console.error('Failed to load evolution spec', err);
    }
  };

  const fetchSystemStatus = async () => {
    try {
      const res = await fetch('/api/status');
      const data = await res.json();
      if (data.success) {
        setSystemStatus(data);
      }
    } catch (err) {
      console.error('Failed to load system status', err);
    }
  };

  const handleResetMetrics = () => {
    playWin95Audio('click');
    setResetMetricsModalOpen(true);
  };

  const executeResetMetrics = async () => {
    try {
      const res = await fetch('/api/metrics/reset', { method: 'POST' });
      const data = await res.json();
      if (data.success && data.metrics) {
        setPipelineMetrics(data.metrics);
        setResetMetricsModalOpen(false);
        playWin95Audio('success');
      }
    } catch (err) {
      console.error('Failed to reset metrics', err);
      setResetMetricsModalOpen(false);
    }
  };

  const handleRunSimulation = async (modeParam?: 'fresh_scrape' | 'audit_history' | React.MouseEvent | unknown) => {
    const effectiveMode: 'fresh_scrape' | 'audit_history' =
      modeParam === 'fresh_scrape' || modeParam === 'audit_history'
        ? modeParam
        : simulationMode;
    setIsSimulating(true);
    setSimulationMode(effectiveMode);
    setSimulationLogs([
      effectiveMode === 'audit_history'
        ? '[START] 🔍 Iniciando auditoria profunda das vagas reais salvas em seen_jobs.json...'
        : '[START] 🌐 Iniciando varredura ao vivo de vagas frescas (LinkedIn & Indeed)...'
    ]);
    setSimulationResult(null);
    playWin95Audio('click');

    try {
      const res = await fetch('/api/simulate_pipeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: effectiveMode,
          telegramBotToken: telegramToken,
          telegramChatId: telegramChatId,
          disqualifyKeywords,
          minScore,
          searchTerms,
          candidateProfile,
          maxJobsToEval,
          model: selectedAiModel
        })
      });
      const data = await res.json();

      if (data.success) {
        setSimulationLogs(data.logs || []);
        setSimulationResult(data);
        fetchSeenJobs();
        fetchSystemStatus();
        if (data.metricsData) {
          setPipelineMetrics(data.metricsData);
        } else {
          fetchPipelineMetrics();
        }
        playWin95Audio('success');
      } else {
        setSimulationLogs((prev) => [...prev, `[ERRO] Falha ao rodar simulação: ${data.error || 'Erro desconhecido'}`]);
        playWin95Audio('ding');
      }
    } catch (err: any) {
      setSimulationLogs((prev) => [...prev, `[ERRO] Falha de conexão: ${err.message}`]);
      playWin95Audio('ding');
    } finally {
      setIsSimulating(false);
    }
  };

  const handleTestTelegramNotification = async (customJob?: any, customEval?: any) => {
    setTelegramSending(true);
    setTelegramFeedback(null);
    playWin95Audio('click');

    try {
      const res = await fetch('/api/test_telegram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          botToken: telegramToken,
          chatId: telegramChatId,
          job: customJob || {
            titulo: 'Senior Full Stack & AI Engineer (Teste em Tempo Real)',
            empresa: 'AI Automation Labs',
            portal: 'LinkedIn',
            link: 'https://www.linkedin.com/jobs/view/4482541880/'
          },
          evaluation: customEval || {
            score: 95,
            resumo_motivo: 'Teste disparado com sucesso! Vaga altamente compatível com Full Stack Python, IA generativa e 100% Remota.',
            pontos_fortes: ['Python & TypeScript', 'Engenharia de IA & RAG', '100% Remoto'],
            pontos_atencao: ['Mensagem de teste de conectividade']
          }
        })
      });

      const data = await res.json();
      if (data.success) {
        setTelegramFeedback({
          type: 'success',
          message: 'Alerta enviado! Verifique seu app no Telegram (@minhasvagastechbot).'
        });
        playWin95Audio('success');
      } else {
        setTelegramFeedback({
          type: 'error',
          message: data.error || 'Falha ao enviar mensagem no Telegram. Verifique Token e Chat ID.'
        });
        playWin95Audio('ding');
      }
    } catch (err: any) {
      setTelegramFeedback({
        type: 'error',
        message: `Erro de conexão: ${err.message}`
      });
      playWin95Audio('ding');
    } finally {
      setTelegramSending(false);
    }
  };

  const handleEvaluateSandbox = async () => {
    setEvaluatingSandbox(true);
    setSandboxEvaluation(null);
    setSandboxError(null);
    playWin95Audio('click');

    try {
      const res = await fetch('/api/evaluate_job', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          job: sandboxJob,
          disqualifyKeywords,
          minScore,
          candidateProfile,
          model: selectedAiModel
        })
      });
      const data = await res.json();

      if (data.success && data.evaluation) {
        setSandboxEvaluation(data.evaluation);
        playWin95Audio('chord');
      } else {
        setSandboxError(data.error || 'Falha ao avaliar vaga com Gemini');
        playWin95Audio('ding');
      }
    } catch (err: any) {
      setSandboxError(`Erro na requisição: ${err.message}`);
      playWin95Audio('ding');
    } finally {
      setEvaluatingSandbox(false);
    }
  };

  const handleClearHistory = async () => {
    playWin95Audio('recycle');
    setHistoryError(null);
    try {
      const res = await fetch('/api/seen_jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'clear' })
      });
      const data = await res.json();
      if (data.success) {
        setSeenJobs([]);
        setSimulationLogs((prev) => [
          ...prev,
          `[${new Date().toLocaleTimeString()}] 🗑️ Histórico de seen_jobs.json foi limpo (0 registros).`
        ]);
        setRecycleModalOpen(false);
        playWin95Audio('recycle');
      } else {
        setHistoryError(data.error || 'Falha ao limpar histórico.');
      }
    } catch (err: any) {
      console.error(err);
      setHistoryError(err?.message || 'Erro ao limpar histórico.');
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedFile(true);
    playWin95Audio('click');
    setTimeout(() => setCopiedFile(false), 2000);
  };

  const approvedSeenCount = useMemo(() => seenJobs.filter((j) => j.aprovado).length, [seenJobs]);
  const rejectedSeenCount = useMemo(() => seenJobs.filter((j) => !j.aprovado).length, [seenJobs]);

  const filteredLogs = useMemo(() => {
    if (logFilter === 'all') return simulationLogs;
    if (logFilter === 'approved') return simulationLogs.filter((l) => l.includes('APROVADA') || l.includes('entregue') || l.includes('Disparando'));
    if (logFilter === 'discarded') return simulationLogs.filter((l) => l.includes('descartou') || l.includes('❌') || l.includes('Ignorando'));
    if (logFilter === 'errors') return simulationLogs.filter((l) => l.includes('[ERRO]') || l.includes('⚠️'));
    return simulationLogs;
  }, [simulationLogs, logFilter]);

  const tabTitles: Record<string, string> = {
    monitor: 'Execução & Monitor',
    history: 'Vagas & Histórico',
    metrics: 'Auditoria & Funil',
    filters: 'Filtros & Parâmetros',
    sandbox: 'Sandbox Gemini 3.1 Flash Lite',
    telegram: 'Telegram Bot (@minhasvagastechbot)',
    code: 'Código Python & CI/CD'
  };

  const isWin95 = themeMode === 'win95';

  return (
    <div
      className={`min-h-screen flex flex-col font-sans transition-colors relative ${
        isWin95
          ? 'bg-[#008080] text-black pb-12 select-none'
          : 'bg-[#030712] dark:bg-[#030712] text-slate-100 dark:text-slate-100 selection:bg-blue-600 selection:text-white'
      } ${themeMode === 'light' ? '!bg-white !text-slate-950' : ''}`}
      onClick={() => {
        if (activeDropdown) setActiveDropdown(null);
      }}
    >
      {/* Optional CRT Scanlines Filter Overlay */}
      {isWin95 && crtEnabled && <div className="win95-crt-overlay" />}


      {/* Win95 Desktop Icons Layer (Visible on large screens) */}
      {isWin95 && (
        <div className="absolute top-2 left-2 z-0 hidden lg:flex flex-col gap-4 select-none">
          <div
            className={`win95-desktop-icon ${selectedDesktopIcon === 'computer' ? 'selected' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedDesktopIcon('computer');
              playWin95Audio('click');
            }}
            onDoubleClick={() => {
              setAboutModalOpen(true);
              playWin95Audio('chord');
            }}
          >
            <div className="text-2xl mb-1">💻</div>
            <span className="leading-tight">Meu Computador</span>
          </div>

          <div
            className={`win95-desktop-icon ${selectedDesktopIcon === 'monitor' ? 'selected' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedDesktopIcon('monitor');
              playWin95Audio('click');
            }}
            onDoubleClick={() => {
              setActiveTab('monitor');
              setWindowState('normal');
              playWin95Audio('chord');
            }}
          >
            <div className="text-2xl mb-1">⚡</div>
            <span className="leading-tight">JobHunter.exe</span>
          </div>

          <div
            className={`win95-desktop-icon ${selectedDesktopIcon === 'history' ? 'selected' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedDesktopIcon('history');
              playWin95Audio('click');
            }}
            onDoubleClick={() => {
              setActiveTab('history');
              setWindowState('normal');
              playWin95Audio('chord');
            }}
          >
            <div className="text-2xl mb-1">📋</div>
            <span className="leading-tight">Vagas.db</span>
          </div>

          <div
            className={`win95-desktop-icon ${selectedDesktopIcon === 'filters' ? 'selected' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedDesktopIcon('filters');
              playWin95Audio('click');
            }}
            onDoubleClick={() => {
              setActiveTab('filters');
              setWindowState('normal');
              playWin95Audio('chord');
            }}
          >
            <div className="text-2xl mb-1">⚙️</div>
            <span className="leading-tight">Filtros.cpl</span>
          </div>

          <div
            className={`win95-desktop-icon ${selectedDesktopIcon === 'telegram' ? 'selected' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedDesktopIcon('telegram');
              playWin95Audio('click');
            }}
            onDoubleClick={() => {
              setActiveTab('telegram');
              setWindowState('normal');
              playWin95Audio('chord');
            }}
          >
            <div className="text-2xl mb-1">✈️</div>
            <span className="leading-tight">Telegram.lnk</span>
          </div>

          <div
            className={`win95-desktop-icon ${selectedDesktopIcon === 'gemini' ? 'selected' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedDesktopIcon('gemini');
              playWin95Audio('click');
            }}
            onDoubleClick={() => {
              setActiveTab('sandbox');
              setWindowState('normal');
              playWin95Audio('chord');
            }}
          >
            <div className="text-2xl mb-1">🤖</div>
            <span className="leading-tight">Gemini 3.1</span>
          </div>

          <div
            className={`win95-desktop-icon ${selectedDesktopIcon === 'recycle' ? 'selected' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedDesktopIcon('recycle');
              playWin95Audio('click');
            }}
            onDoubleClick={() => {
              setRecycleModalOpen(true);
              playWin95Audio('recycle');
            }}
          >
            <div className="text-2xl mb-1">{seenJobs.length > 0 ? '🗑️' : '🗑️'}</div>
            <span className="leading-tight">Lixeira ({seenJobs.length})</span>
          </div>
        </div>
      )}

      {/* Main Workspace Layout */}
      <div className="flex-1 flex min-w-0">
        {/* Modern Sidebar (only shown in Dark/Light themes; in Win95 we use the authentic desktop & taskbar window model) */}
        {!isWin95 && (
          <>
            {/* Mobile Drawer Backdrop - clean dark curtain strictly behind sidebar (z-40 vs z-50), no glass blur */}
            {mobileMenuOpen && (
              <div
                className="fixed inset-0 bg-black/75 z-40 lg:hidden transition-opacity duration-200"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Fechar menu"
              />
            )}

            <aside
              className={`fixed lg:sticky top-0 left-0 h-screen w-64 flex flex-col justify-between shrink-0 z-50 transition-transform duration-200 shadow-2xl lg:shadow-none ${
                mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
              } ${
                themeMode === 'light'
                  ? 'bg-slate-50 border-r-2 border-slate-300 text-slate-900'
                  : 'bg-[#080d1a] border-r-2 border-slate-800/90 text-slate-100'
              }`}
            >
            <div className="flex flex-col h-full overflow-y-auto">
              <div
                className={`p-4 border-b flex items-center justify-between ${
                  themeMode === 'light' ? 'border-slate-300 bg-white' : 'border-slate-800 bg-[#0c1324]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-xs">
                    <Cpu className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <h1 className="text-sm font-bold tracking-tight leading-tight">
                      AI Job Hunter
                    </h1>
                    <div className={`text-[11px] font-medium ${themeMode === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>
                      Automação Remota · Brasil
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="lg:hidden text-slate-400 hover:text-slate-600 p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Navigation Links Grouped */}
              <nav className="p-3 space-y-5 flex-1">
                <div>
                  <div className={`px-3 mb-1.5 text-[10px] font-bold uppercase tracking-wider ${themeMode === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
                    Operação &amp; Pipeline
                  </div>
                  <div className="space-y-1">
                    <button
                      onClick={() => {
                        setActiveTab('monitor');
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-lg transition-all ${
                        activeTab === 'monitor'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : themeMode === 'light'
                          ? 'text-slate-800 hover:bg-slate-200'
                          : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Terminal className="w-4 h-4 shrink-0" />
                        <span>Execução &amp; Monitor</span>
                      </div>
                      {isSimulating && (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-400" />
                      )}
                    </button>

                    <button
                      onClick={() => {
                        setActiveTab('history');
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-lg transition-all ${
                        activeTab === 'history'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : themeMode === 'light'
                          ? 'text-slate-800 hover:bg-slate-200'
                          : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <History className="w-4 h-4 shrink-0" />
                        <span>Vagas &amp; Histórico</span>
                      </div>
                      <span className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded ${activeTab === 'history' ? 'bg-blue-800 text-white' : themeMode === 'light' ? 'bg-slate-200 text-slate-800' : 'bg-slate-800 text-slate-200'}`}>
                        {seenJobs.length}
                      </span>
                    </button>

                    <button
                      onClick={() => {
                        setActiveTab('metrics');
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-lg transition-all ${
                        activeTab === 'metrics'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : themeMode === 'light'
                          ? 'text-slate-800 hover:bg-slate-200'
                          : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <BarChart3 className="w-4 h-4 shrink-0" />
                        <span>Auditoria &amp; Funil</span>
                      </div>
                      <span className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded ${activeTab === 'metrics' ? 'bg-blue-800 text-white' : themeMode === 'light' ? 'bg-amber-100 text-amber-800' : 'bg-amber-950/80 text-amber-300'}`}>
                        {pipelineMetrics?.runs?.[0]?.metrics?.raw_scraped ? `${pipelineMetrics.runs[0].metrics.raw_scraped} vagas` : '141 vagas'}
                      </span>
                    </button>
                  </div>
                </div>

                <div>
                  <div className={`px-3 mb-1.5 text-[10px] font-bold uppercase tracking-wider ${themeMode === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
                    Inteligência &amp; Filtros
                  </div>
                  <div className="space-y-1">
                    <button
                      onClick={() => {
                        setActiveTab('filters');
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-lg transition-all ${
                        activeTab === 'filters'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : themeMode === 'light'
                          ? 'text-slate-800 hover:bg-slate-200'
                          : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <SlidersHorizontal className="w-4 h-4 shrink-0" />
                        <span>Filtros &amp; Parâmetros</span>
                      </div>
                      <span className="font-mono text-[10px] font-bold text-emerald-400">
                        ≥ {minScore}
                      </span>
                    </button>

                    <button
                      onClick={() => {
                        setActiveTab('sandbox');
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-lg transition-all ${
                        activeTab === 'sandbox'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : themeMode === 'light'
                          ? 'text-slate-800 hover:bg-slate-200'
                          : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Sparkles className="w-4 h-4 shrink-0" />
                        <span>Sandbox Gemini</span>
                      </div>
                    </button>
                  </div>
                </div>

                <div>
                  <div className={`px-3 mb-1.5 text-[10px] font-bold uppercase tracking-wider ${themeMode === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
                    Integrações &amp; Código
                  </div>
                  <div className="space-y-1">
                    <button
                      onClick={() => {
                        setActiveTab('telegram');
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-lg transition-all ${
                        activeTab === 'telegram'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : themeMode === 'light'
                          ? 'text-slate-800 hover:bg-slate-200'
                          : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <MessageSquare className="w-4 h-4 shrink-0" />
                        <span>Telegram Bot</span>
                      </div>
                      <span className="w-2 h-2 rounded-full bg-emerald-500" title="Ativo" />
                    </button>

                    <button
                      onClick={() => {
                        setActiveTab('code');
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-lg transition-all ${
                        activeTab === 'code'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : themeMode === 'light'
                          ? 'text-slate-800 hover:bg-slate-200'
                          : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <FileCode className="w-4 h-4 shrink-0" />
                        <span>Scripts &amp; CI/CD</span>
                      </div>
                    </button>
                  </div>
                </div>
              </nav>

              {/* Sidebar Footer */}
              <div
                className={`p-3 border-t space-y-2.5 ${
                  themeMode === 'light' ? 'border-slate-300 bg-white' : 'border-slate-800 bg-[#0a1020]'
                }`}
              >
                <div
                  className={`p-2 rounded text-[11px] space-y-1.5 ${
                    themeMode === 'light'
                      ? 'bg-slate-100 border border-slate-300 text-slate-800'
                      : 'bg-slate-900 border border-slate-800 text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between font-semibold">
                    <span>@minhasvagastechbot</span>
                    <span className="text-emerald-500 text-[10px] flex items-center gap-1 font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" /> ONLINE
                    </span>
                  </div>
                  <div className="font-mono text-[10px] text-slate-500">
                    Chat ID: {telegramChatId}
                  </div>
                  <button
                    onClick={handleTestTelegramNotification}
                    disabled={telegramSending}
                    className="w-full py-1 text-[11px] bg-emerald-600 hover:bg-emerald-500 text-white rounded font-semibold flex items-center justify-center gap-1.5 transition-all"
                  >
                    <Send className="w-3 h-3" />
                    <span>{telegramSending ? 'Enviando...' : 'Testar Telegram'}</span>
                  </button>
                </div>

                {/* Theme Selector Widget */}
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1 flex items-center gap-1">
                    <Palette className="w-3 h-3" />
                    <span>Tema da Interface</span>
                  </div>
                  <div className={`grid grid-cols-3 gap-1 p-1 rounded ${themeMode === 'light' ? 'bg-slate-200' : 'bg-slate-900 border border-slate-800'}`}>
                    <button
                      onClick={() => setThemeMode('dark')}
                      className={`py-1 text-[11px] font-bold rounded transition-colors flex items-center justify-center gap-1 ${
                        themeMode === 'dark' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Moon className="w-3 h-3" />
                      <span>Dark</span>
                    </button>
                    <button
                      onClick={() => setThemeMode('light')}
                      className={`py-1 text-[11px] font-bold rounded transition-colors flex items-center justify-center gap-1 ${
                        themeMode === 'light' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Sun className="w-3 h-3" />
                      <span>Light</span>
                    </button>
                    <button
                      onClick={() => {
                        setThemeMode('win95');
                        setMobileMenuOpen(false);
                      }}
                      className="py-1 text-[11px] font-bold rounded text-slate-400 hover:text-white flex items-center justify-center gap-1"
                    >
                      <span>🪟</span>
                      <span>Win95</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </>
      )}

        {/* Main Content Area */}
        <div className={`flex-1 flex flex-col min-w-0 ${isWin95 ? 'lg:pl-24' : ''}`}>
          {/* WINDOWS 95 RETRO WINDOW CHROME */}
          {isWin95 ? (
            <div
              className={`win95-window m-2 flex flex-col transition-all duration-150 ${
                windowState === 'minimized'
                  ? 'hidden'
                  : windowState === 'maximized'
                  ? 'fixed inset-2 bottom-12 z-20 m-0'
                  : 'shadow-2xl'
              }`}
            >
              {/* Authentic Win95 Title Bar */}
              <div className="win95-titlebar flex items-center justify-between text-xs select-none">
                <div className="flex items-center gap-2 font-bold tracking-wide">
                  <span className="text-sm">🪟</span>
                  <span>AI Job Hunter Pro 95 - [{tabTitles[activeTab]}]</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      setWindowState('minimized');
                      playWin95Audio('click');
                    }}
                    className="win95-titlebar-btn w-4 h-4 flex items-center justify-center font-bold text-[10px]"
                    title="Minimizar para Barra de Tarefas"
                  >
                    _
                  </button>
                  <button
                    onClick={() => {
                      setWindowState(windowState === 'maximized' ? 'normal' : 'maximized');
                      playWin95Audio('click');
                    }}
                    className="win95-titlebar-btn w-4 h-4 flex items-center justify-center font-bold text-[10px]"
                    title={windowState === 'maximized' ? 'Restaurar Tamanho' : 'Maximizar'}
                  >
                    {windowState === 'maximized' ? '❐' : '□'}
                  </button>
                  <button
                    onClick={() => {
                      setAboutModalOpen(true);
                      playWin95Audio('ding');
                    }}
                    className="win95-titlebar-btn w-4 h-4 flex items-center justify-center font-bold text-[10px]"
                    title="Sobre / Fechar"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* Windows 95 Menu Bar with Working Dropdowns */}
              <div className="relative flex items-center gap-1 px-1 py-0.5 text-xs text-black border-b border-[#808080] bg-[#c0c0c0] select-none font-sans">
                {activeDropdown && (
                  <div
                    className="fixed inset-0 z-40 bg-transparent"
                    onClick={() => setActiveDropdown(null)}
                  />
                )}
                {/* Arquivo Menu */}
                <div className="relative">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveDropdown(activeDropdown === 'file' ? null : 'file');
                      playWin95Audio('click');
                    }}
                    className={`px-2 py-0.5 hover:bg-[#000080] hover:text-white cursor-pointer ${activeDropdown === 'file' ? 'bg-[#000080] text-white' : ''}`}
                  >
                    <u>A</u>rquivo
                  </button>
                  {activeDropdown === 'file' && (
                    <div className="absolute top-full left-0 w-48 win95-box-raised bg-[#c0c0c0] shadow-xl z-50 py-1 text-black font-sans text-xs">
                      <div
                        onClick={() => {
                          handleRunSimulation();
                          setActiveDropdown(null);
                        }}
                        className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer flex items-center justify-between"
                      >
                        <span>▶ Executar Varredura</span>
                        <span className="text-[10px] text-slate-500 font-mono">F5</span>
                      </div>
                      <div
                        onClick={() => {
                          setRecycleModalOpen(true);
                          setActiveDropdown(null);
                        }}
                        className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer"
                      >
                        🗑️ Esvaziar Vagas Vistas...
                      </div>
                      <div className="border-t border-[#808080] my-1" />
                      <div
                        onClick={() => {
                          setThemeMode('dark');
                          setActiveDropdown(null);
                        }}
                        className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer"
                      >
                        Sair para Modo Moderno
                      </div>
                    </div>
                  )}
                </div>

                {/* Exibir Menu */}
                <div className="relative">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveDropdown(activeDropdown === 'view' ? null : 'view');
                      playWin95Audio('click');
                    }}
                    className={`px-2 py-0.5 hover:bg-[#000080] hover:text-white cursor-pointer ${activeDropdown === 'view' ? 'bg-[#000080] text-white' : ''}`}
                  >
                    <u>E</u>xibir
                  </button>
                  {activeDropdown === 'view' && (
                    <div className="absolute top-full left-0 w-52 win95-box-raised bg-[#c0c0c0] shadow-xl z-50 py-1 text-black font-sans text-xs">
                      <div
                        onClick={() => {
                          setActiveTab('monitor');
                          setActiveDropdown(null);
                          playWin95Audio('click');
                        }}
                        className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer"
                      >
                        ⚡ 1. Execução &amp; Monitor
                      </div>
                      <div
                        onClick={() => {
                          setActiveTab('history');
                          setActiveDropdown(null);
                          playWin95Audio('click');
                        }}
                        className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer"
                      >
                        📋 2. Vagas &amp; Histórico
                      </div>
                      <div
                        onClick={() => {
                          setActiveTab('metrics');
                          setActiveDropdown(null);
                          playWin95Audio('click');
                        }}
                        className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer"
                      >
                        📊 3. Auditoria &amp; Funil
                      </div>
                      <div
                        onClick={() => {
                          setActiveTab('filters');
                          setActiveDropdown(null);
                          playWin95Audio('click');
                        }}
                        className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer"
                      >
                        🎯 4. Filtros &amp; Parâmetros
                      </div>
                      <div
                        onClick={() => {
                          setActiveTab('sandbox');
                          setActiveDropdown(null);
                          playWin95Audio('click');
                        }}
                        className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer"
                      >
                        🧪 4. Sandbox Gemini
                      </div>
                      <div
                        onClick={() => {
                          setActiveTab('telegram');
                          setActiveDropdown(null);
                          playWin95Audio('click');
                        }}
                        className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer"
                      >
                        ✈️ 5. Telegram Bot
                      </div>
                      <div
                        onClick={() => {
                          setActiveTab('code');
                          setActiveDropdown(null);
                          playWin95Audio('click');
                        }}
                        className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer"
                      >
                        📦 6. Scripts Python &amp; CI/CD
                      </div>
                    </div>
                  )}
                </div>

                {/* Opções Menu */}
                <div className="relative">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveDropdown(activeDropdown === 'options' ? null : 'options');
                      playWin95Audio('click');
                    }}
                    className={`px-2 py-0.5 hover:bg-[#000080] hover:text-white cursor-pointer ${activeDropdown === 'options' ? 'bg-[#000080] text-white' : ''}`}
                  >
                    <u>O</u>pções
                  </button>
                  {activeDropdown === 'options' && (
                    <div className="absolute top-full left-0 w-56 win95-box-raised bg-[#c0c0c0] shadow-xl z-50 py-1 text-black font-sans text-xs">
                      <div
                        onClick={() => {
                          setSoundEnabled(!soundEnabled);
                          playWin95Audio('click');
                        }}
                        className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer flex items-center justify-between"
                      >
                        <span>Efeitos Sonoros Retrô</span>
                        <span className="font-bold">{soundEnabled ? '✓' : ''}</span>
                      </div>
                      <div
                        onClick={() => {
                          setCrtEnabled(!crtEnabled);
                          playWin95Audio('click');
                        }}
                        className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer flex items-center justify-between"
                      >
                        <span>Filtro CRT Scanlines</span>
                        <span className="font-bold">{crtEnabled ? '✓' : ''}</span>
                      </div>
                      <div className="border-t border-[#808080] my-1" />
                      <div
                        onClick={() => setThemeMode('dark')}
                        className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer"
                      >
                        Mudar para Tema Escuro
                      </div>
                      <div
                        onClick={() => setThemeMode('light')}
                        className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer"
                      >
                        Mudar para Tema Claro
                      </div>
                    </div>
                  )}
                </div>

                {/* Ajuda Menu */}
                <div className="relative">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveDropdown(activeDropdown === 'help' ? null : 'help');
                      playWin95Audio('click');
                    }}
                    className={`px-2 py-0.5 hover:bg-[#000080] hover:text-white cursor-pointer ${activeDropdown === 'help' ? 'bg-[#000080] text-white' : ''}`}
                  >
                    A<u>j</u>uda
                  </button>
                  {activeDropdown === 'help' && (
                    <div className="absolute top-full left-0 w-56 win95-box-raised bg-[#c0c0c0] shadow-xl z-50 py-1 text-black font-sans text-xs">
                      <div
                        onClick={() => {
                          setAboutModalOpen(true);
                          setActiveDropdown(null);
                          playWin95Audio('chord');
                        }}
                        className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer font-bold"
                      >
                        🪟 Sobre o AI Job Hunter 95...
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Windows 95 Quick Icon Toolbar */}
              <div className="flex flex-wrap items-center justify-between p-1.5 border-b border-[#808080] bg-[#c0c0c0] gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    onClick={handleRunSimulation}
                    disabled={isSimulating}
                    className="win95-btn px-2.5 py-1 text-xs font-bold flex items-center gap-1"
                    title="Iniciar varredura nos portais de emprego"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Executar</span>
                  </button>

                  <button
                    onClick={handleTestTelegramNotification}
                    disabled={telegramSending}
                    className="win95-btn px-2.5 py-1 text-xs font-bold flex items-center gap-1"
                    title="Testar envio imediato no Telegram"
                  >
                    <Send className="w-3 h-3" />
                    <span>Telegram</span>
                  </button>

                  <button
                    onClick={() => setRecycleModalOpen(true)}
                    className="win95-btn px-2.5 py-1 text-xs font-bold flex items-center gap-1"
                    title="Zerar vagas vistas do histórico"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Limpar</span>
                  </button>

                  <div className="h-4 border-l border-[#808080] mx-0.5" />

                  <button
                    onClick={() => {
                      setSoundEnabled(!soundEnabled);
                      playWin95Audio('click');
                    }}
                    className={`win95-btn px-2 py-1 text-xs font-bold flex items-center gap-1 ${!soundEnabled ? 'opacity-60' : ''}`}
                    title={soundEnabled ? 'Desativar Som Retrô' : 'Ativar Som Retrô'}
                  >
                    {soundEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
                    <span>{soundEnabled ? 'Som: ON' : 'Som: OFF'}</span>
                  </button>

                  <button
                    onClick={() => {
                      setCrtEnabled(!crtEnabled);
                      playWin95Audio('click');
                    }}
                    className={`win95-btn px-2 py-1 text-xs font-bold flex items-center gap-1 ${crtEnabled ? 'win95-btn-active bg-[#dfdfdf]' : ''}`}
                    title="Alternar efeito de monitor CRT / Scanlines"
                  >
                    <Tv className="w-3 h-3" />
                    <span>CRT: {crtEnabled ? 'ON' : 'OFF'}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <div className="win95-sunken px-2 py-0.5 text-xs font-mono font-bold bg-white text-black flex items-center gap-2">
                    <span>Score: <b>≥ {minScore}</b></span>
                    <span>·</span>
                    <span>Vistas: <b>{seenJobs.length}</b></span>
                  </div>
                </div>
              </div>

              {/* Windows 95 Property Sheet Tabs (Authentic TabControl) */}
              <div className="pt-2 px-2 bg-[#c0c0c0] flex items-end gap-1 border-b-2 border-white select-none overflow-x-auto">
                <button
                  onClick={() => {
                    setActiveTab('monitor');
                    playWin95Audio('click');
                  }}
                  className={`px-3 py-1 text-xs rounded-t ${
                    activeTab === 'monitor' ? 'win95-tab-active' : 'win95-tab hover:bg-[#d0d0d0]'
                  }`}
                >
                  ⚡ Execução &amp; Monitor
                </button>

                <button
                  onClick={() => {
                    setActiveTab('history');
                    playWin95Audio('click');
                  }}
                  className={`px-3 py-1 text-xs rounded-t ${
                    activeTab === 'history' ? 'win95-tab-active' : 'win95-tab hover:bg-[#d0d0d0]'
                  }`}
                >
                  📋 Vagas &amp; Histórico ({seenJobs.length})
                </button>

                <button
                  onClick={() => {
                    setActiveTab('metrics');
                    playWin95Audio('click');
                  }}
                  className={`px-3 py-1 text-xs rounded-t ${
                    activeTab === 'metrics' ? 'win95-tab-active' : 'win95-tab hover:bg-[#d0d0d0]'
                  }`}
                >
                  📊 Auditoria &amp; Funil
                </button>

                <button
                  onClick={() => {
                    setActiveTab('filters');
                    playWin95Audio('click');
                  }}
                  className={`px-3 py-1 text-xs rounded-t ${
                    activeTab === 'filters' ? 'win95-tab-active' : 'win95-tab hover:bg-[#d0d0d0]'
                  }`}
                >
                  🎯 Filtros &amp; Parâmetros
                </button>

                <button
                  onClick={() => {
                    setActiveTab('sandbox');
                    playWin95Audio('click');
                  }}
                  className={`px-3 py-1 text-xs rounded-t ${
                    activeTab === 'sandbox' ? 'win95-tab-active' : 'win95-tab hover:bg-[#d0d0d0]'
                  }`}
                >
                  🧪 Sandbox Gemini
                </button>

                <button
                  onClick={() => {
                    setActiveTab('telegram');
                    playWin95Audio('click');
                  }}
                  className={`px-3 py-1 text-xs rounded-t ${
                    activeTab === 'telegram' ? 'win95-tab-active' : 'win95-tab hover:bg-[#d0d0d0]'
                  }`}
                >
                  ✈️ Telegram Bot
                </button>

                <button
                  onClick={() => {
                    setActiveTab('code');
                    playWin95Audio('click');
                  }}
                  className={`px-3 py-1 text-xs rounded-t ${
                    activeTab === 'code' ? 'win95-tab-active' : 'win95-tab hover:bg-[#d0d0d0]'
                  }`}
                >
                  📦 Scripts &amp; CI/CD
                </button>
              </div>

              {/* Segmented Win95 Progress Bar when scraping */}
              {isSimulating && (
                <div className="p-2 bg-[#c0c0c0] border-b border-[#808080]">
                  <div className="text-[11px] font-bold text-black mb-1 flex items-center justify-between">
                    <span>Varrendo LinkedIn, Indeed &amp; Nerdin... Analisando com Gemini 3.1 Flash Lite</span>
                    <span className="font-mono">Processando</span>
                  </div>
                  <div className="win95-sunken h-5 p-0.5 flex gap-1 bg-white overflow-hidden">
                    {[...Array(24)].map((_, i) => (
                      <div
                        key={i}
                        className="h-full w-2.5 bg-[#000080] animate-pulse"
                        style={{ animationDelay: `${i * 70}ms` }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Modern High Contrast Header */
            <header
              className={`h-14 border-b px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30 ${
                themeMode === 'light'
                  ? 'border-slate-300 bg-white text-slate-900 shadow-xs'
                  : 'border-slate-800 bg-[#050811] text-slate-100'
              }`}
            >
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setMobileMenuOpen(true)}
                  className={`lg:hidden p-1.5 rounded-lg border ${
                    themeMode === 'light'
                      ? 'border-slate-300 hover:bg-slate-100 text-slate-800'
                      : 'border-slate-800 hover:bg-slate-800 text-slate-300'
                  }`}
                >
                  <Menu className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400 font-bold uppercase tracking-wider">Job Hunter</span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                  <span className="font-bold text-sm tracking-tight text-white dark:text-white">
                    {tabTitles[activeTab]}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="hidden sm:flex items-center gap-2 text-xs font-mono font-semibold px-2 py-1 rounded bg-slate-800/60 dark:bg-slate-900 border border-slate-700 dark:border-slate-800">
                  <span className="text-emerald-400">Score ≥ {minScore}</span>
                  <span className="text-slate-500" aria-hidden="true">·</span>
                  <span className="text-blue-400">{seenJobs.length} vistas</span>
                </div>

                <div className="hidden md:flex items-center gap-1 p-0.5 rounded-lg bg-slate-800/80 border border-slate-700 text-xs">
                  <button
                    onClick={() => setThemeMode('dark')}
                    className={`px-2 py-1 rounded font-bold transition-colors flex items-center gap-1 ${
                      themeMode === 'dark' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Moon className="w-3 h-3" />
                    <span>Dark</span>
                  </button>
                  <button
                    onClick={() => setThemeMode('light')}
                    className={`px-2 py-1 rounded font-bold transition-colors flex items-center gap-1 ${
                      themeMode === 'light' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Sun className="w-3 h-3" />
                    <span>Light</span>
                  </button>
                  <button
                    onClick={() => setThemeMode('win95')}
                    className="px-2 py-1 rounded font-bold text-slate-300 hover:text-white hover:bg-slate-700 flex items-center gap-1"
                  >
                    <span>🪟</span>
                    <span>Win95</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleRunSimulation('fresh_scrape')}
                    disabled={isSimulating}
                    className="px-3.5 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 active:scale-98 rounded-lg transition-all flex items-center gap-1.5 shadow-md disabled:opacity-50 whitespace-nowrap cursor-pointer"
                    title="Gera novo lote de vagas inéditas, pré-filtra e avalia com IA"
                  >
                    {isSimulating && simulationMode === 'fresh_scrape' ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Varrendo...</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-white" />
                        <span>Varredura Live</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={() => handleRunSimulation('audit_history')}
                    disabled={isSimulating}
                    className="px-3 py-1.5 text-xs font-bold text-emerald-300 hover:text-white bg-emerald-950/80 hover:bg-emerald-800/80 border border-emerald-600/70 active:scale-98 rounded-lg transition-all flex items-center gap-1.5 shadow-md disabled:opacity-50 whitespace-nowrap cursor-pointer"
                    title="Reavalia as 15 vagas reais salvas em seen_jobs.json e dispara alertas no Telegram"
                  >
                    {isSimulating && simulationMode === 'audit_history' ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Auditando...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Auditar Vagas</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </header>
          )}

          {/* Global Feedback Banner */}
          {telegramFeedback && (
            <div className="px-4 sm:px-6 pt-3">
              <div
                className={`p-3 rounded-lg border text-xs font-medium flex items-center justify-between gap-3 ${
                  isWin95
                    ? 'win95-box-raised font-sans text-black'
                    : telegramFeedback.type === 'success'
                    ? 'bg-emerald-950/90 border-2 border-emerald-500 text-emerald-200'
                    : 'bg-rose-950/90 border-2 border-rose-500 text-rose-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  {telegramFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                  )}
                  <span>{telegramFeedback.message}</span>
                </div>
                <button
                  onClick={() => setTelegramFeedback(null)}
                  className="text-slate-400 hover:text-white font-bold"
                >
                  ✕
                </button>
              </div>
            </div>
          )}

          {filtersSavedToast && (
            <div className="px-4 sm:px-6 pt-3">
              <div
                className={`p-3 rounded-lg border text-xs font-medium flex items-center gap-2 ${
                  isWin95
                    ? 'win95-box-raised font-sans text-black'
                    : 'bg-blue-950/90 border-2 border-blue-500 text-blue-200'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 text-blue-400" />
                <span>Parâmetros de execução salvos com sucesso e sincronizados para a próxima varredura!</span>
              </div>
            </div>
          )}

          {/* DYNAMIC CONTENT VIEWS */}
          {windowState !== 'minimized' && (
            <main
              className={`p-4 sm:p-6 space-y-6 flex-1 max-w-7xl w-full mx-auto ${
                isWin95 ? 'bg-[#c0c0c0] border-2 border-white text-black m-2 mt-0' : ''
              }`}
            >
              {/* TAB 1: EXECUÇÃO & MONITOR */}
              {activeTab === 'monitor' && (
                <div className="space-y-6">
                  {/* Live Integration Status Badge Bar */}
                  <div
                    className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs ${
                      isWin95
                        ? 'win95-sunken bg-white text-black'
                        : 'bg-slate-900/90 border-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-4 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="font-bold text-white">Telegram:</span>
                        <span className="text-emerald-400 font-mono">@minhasvagastechbot</span>
                        <span className="text-slate-500 font-mono text-[11px]">(Chat: 939664615)</span>
                      </div>
                      <span className="text-slate-600 hidden sm:inline" aria-hidden="true">|</span>
                      <div className="flex items-center gap-1.5">
                        <Cpu className="w-3.5 h-3.5 text-blue-400" />
                        <span className="font-bold text-white">IA Engine:</span>
                        <span className="text-blue-300 font-mono">
                          {systemStatus?.geminiKeyActive ? 'Gemini 3.1 Flash Lite (Online)' : 'Avaliador Heurístico Avançado'}
                        </span>
                      </div>
                      <span className="text-slate-600 hidden sm:inline" aria-hidden="true">|</span>
                      <div className="flex items-center gap-1.5">
                        <HardDrive className="w-3.5 h-3.5 text-amber-400" />
                        <span className="font-bold text-white">Base:</span>
                        <span className="text-amber-300 font-mono">
                          {seenJobs.length} vagas salvas
                          {systemStatus?.dryRunCount ? ` (${systemStatus.dryRunCount} aguardando auditoria)` : ''}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleTestTelegramNotification()}
                        disabled={telegramSending}
                        className={`px-2.5 py-1 text-[11px] font-bold rounded flex items-center gap-1 transition-all cursor-pointer ${
                          isWin95
                            ? 'win95-btn text-black'
                            : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                        }`}
                      >
                        <Send className="w-3 h-3" />
                        <span>{telegramSending ? 'Disparando...' : 'Testar Bot'}</span>
                      </button>
                    </div>
                  </div>

                  {/* KPI Metrics */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div
                      className={`p-4 rounded-xl border ${
                        isWin95
                          ? 'win95-groupbox'
                          : themeMode === 'light'
                          ? 'bg-white border-2 border-slate-300 shadow-sm'
                          : 'bg-[#0b1220] border-2 border-slate-800 shadow-sm'
                      }`}
                    >
                      {isWin95 && <span className="win95-groupbox-legend">VAGAS VISTAS</span>}
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Histórico
                      </div>
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="text-3xl font-black font-mono tabular-nums text-white dark:text-white">
                          {seenJobs.length}
                        </span>
                        <span className="text-xs text-slate-400 font-mono">seen_jobs.json</span>
                      </div>
                    </div>

                    <div
                      className={`p-4 rounded-xl border ${
                        isWin95
                          ? 'win95-groupbox'
                          : themeMode === 'light'
                          ? 'bg-white border-2 border-slate-300 shadow-sm'
                          : 'bg-[#0b1220] border-2 border-slate-800 shadow-sm'
                      }`}
                    >
                      {isWin95 && <span className="win95-groupbox-legend">APROVAÇÕES</span>}
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Aprovadas no Telegram
                      </div>
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="text-3xl font-black font-mono tabular-nums text-emerald-400">
                          {approvedSeenCount}
                        </span>
                        <span className="text-xs text-slate-400 font-mono">Score ≥ {minScore}</span>
                      </div>
                    </div>

                    <div
                      className={`p-4 rounded-xl border ${
                        isWin95
                          ? 'win95-groupbox'
                          : themeMode === 'light'
                          ? 'bg-white border-2 border-slate-300 shadow-sm'
                          : 'bg-[#0b1220] border-2 border-slate-800 shadow-sm'
                      }`}
                    >
                      {isWin95 && <span className="win95-groupbox-legend">OPT-OUT</span>}
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Opt-out em Python
                      </div>
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="text-3xl font-black font-mono tabular-nums text-amber-400">
                          {disqualifyKeywords.length}
                        </span>
                        <span className="text-xs text-slate-400 font-mono">palavras bloqueadas</span>
                      </div>
                    </div>

                    <div
                      className={`p-4 rounded-xl border ${
                        isWin95
                          ? 'win95-groupbox'
                          : themeMode === 'light'
                          ? 'bg-white border-2 border-slate-300 shadow-sm'
                          : 'bg-[#0b1220] border-2 border-slate-800 shadow-sm'
                      }`}
                    >
                      {isWin95 && <span className="win95-groupbox-legend">BUSCAS</span>}
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Termos Ativos
                      </div>
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="text-3xl font-black font-mono tabular-nums text-blue-400">
                          {searchTerms.length}
                        </span>
                        <span className="text-xs text-slate-400 font-mono">LinkedIn &amp; Indeed</span>
                      </div>
                    </div>
                  </div>

                  {/* 2-Column Split: Console Logs & Latest Evaluated Jobs */}
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                    {/* Console Log Terminal */}
                    <div
                      className={`xl:col-span-5 rounded-xl flex flex-col h-[540px] ${
                        isWin95
                          ? 'win95-window'
                          : themeMode === 'light'
                          ? 'bg-slate-900 border-2 border-slate-800 shadow-lg text-slate-100'
                          : 'bg-[#050914] border-2 border-slate-800 shadow-lg text-slate-100'
                      }`}
                    >
                      {isWin95 ? (
                        <div className="win95-titlebar flex items-center justify-between text-xs select-none">
                          <div className="flex items-center gap-1.5 font-bold font-mono">
                            <span>⚡</span>
                            <span>COMMAND_PROMPT.EXE - Live Pipeline Logs</span>
                          </div>
                          <button
                            onClick={() => {
                              setSimulationLogs([]);
                              playWin95Audio('click');
                            }}
                            className="win95-titlebar-btn px-2 text-[10px]"
                          >
                            Limpar
                          </button>
                        </div>
                      ) : (
                        <div className="p-3.5 border-b border-slate-800 flex items-center justify-between bg-[#080d1c]">
                          <div className="flex items-center gap-2">
                            <Terminal className="w-4 h-4 text-emerald-400" />
                            <span className="text-xs font-mono font-bold text-white">Console de Execução</span>
                          </div>
                          <button
                            onClick={() => setSimulationLogs([])}
                            className="text-[11px] text-slate-400 hover:text-white px-2 py-0.5 rounded transition-colors font-medium border border-slate-700 hover:bg-slate-800"
                          >
                            Limpar
                          </button>
                        </div>
                      )}

                      {/* Filter chips for terminal */}
                      <div
                        className={`px-3 py-1.5 flex items-center gap-1.5 text-[11px] ${
                          isWin95
                            ? 'border-b border-[#808080] bg-[#c0c0c0] text-black font-bold'
                            : 'bg-black/60 border-b border-slate-800/80'
                        }`}
                      >
                        <span className={isWin95 ? 'text-black' : 'text-slate-400'}>Filtrar:</span>
                        <button
                          onClick={() => {
                            setLogFilter('all');
                            playWin95Audio('click');
                          }}
                          className={`px-2 py-0.5 rounded ${
                            isWin95
                              ? logFilter === 'all'
                                ? 'win95-btn win95-btn-active bg-[#dfdfdf] text-[#000080]'
                                : 'win95-btn'
                              : logFilter === 'all'
                              ? 'bg-blue-600 text-white font-bold'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Todos ({simulationLogs.length})
                        </button>
                        <button
                          onClick={() => {
                            setLogFilter('approved');
                            playWin95Audio('click');
                          }}
                          className={`px-2 py-0.5 rounded ${
                            isWin95
                              ? logFilter === 'approved'
                                ? 'win95-btn win95-btn-active bg-[#dfdfdf] text-[#000080]'
                                : 'win95-btn'
                              : logFilter === 'approved'
                              ? 'bg-emerald-600 text-white font-bold'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Aprovadas
                        </button>
                        <button
                          onClick={() => {
                            setLogFilter('discarded');
                            playWin95Audio('click');
                          }}
                          className={`px-2 py-0.5 rounded ${
                            isWin95
                              ? logFilter === 'discarded'
                                ? 'win95-btn win95-btn-active bg-[#dfdfdf] text-[#000080]'
                                : 'win95-btn'
                              : logFilter === 'discarded'
                              ? 'bg-amber-600 text-white font-bold'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Descartes
                        </button>
                      </div>

                      {/* Log stream */}
                      <div
                        className={`p-3.5 font-mono text-xs overflow-y-auto space-y-1.5 flex-1 pr-2 ${
                          isWin95 ? 'win95-box-sunken-dark font-mono text-emerald-400 m-1' : 'bg-black/95 text-slate-200'
                        }`}
                      >
                        {filteredLogs.length === 0 ? (
                          <div className="text-slate-500 italic py-12 text-center text-xs">
                            C:\JOBHUNTER&gt; Nenhum log registrado. Clique em <b>"Executar Pipeline"</b> para varrer o LinkedIn/Indeed.
                          </div>
                        ) : (
                          filteredLogs.map((log, idx) => (
                            <div
                              key={idx}
                              className={
                                log.includes('APROVADA') || log.includes('entregue') || log.includes('Disparando')
                                  ? 'text-emerald-400 font-bold'
                                  : log.includes('❌') || log.includes('descartou')
                                  ? 'text-amber-400 font-semibold'
                                  : log.includes('[ERRO]') || log.includes('⚠️')
                                  ? 'text-rose-400 font-bold'
                                  : 'text-slate-300'
                              }
                            >
                              {log}
                            </div>
                          ))
                        )}
                      </div>

                      {/* Terminal Footer info */}
                      <div
                        className={`p-2.5 text-[11px] flex items-center justify-between font-mono ${
                          isWin95
                            ? 'win95-statusbar text-black'
                            : 'bg-[#080d1c] border-t border-slate-800 text-slate-400'
                        }`}
                      >
                        <span>Portais: LinkedIn &amp; Indeed</span>
                        <span>Filtro Ativo: {logFilter}</span>
                      </div>
                    </div>

                    {/* Latest Batch Feed */}
                    <div className="xl:col-span-7 space-y-4">
                      <div className="flex items-center justify-between pb-1">
                        <div>
                          <h3 className={`text-sm font-bold uppercase tracking-wider ${isWin95 ? 'text-black' : 'text-white'}`}>
                            Vagas da Última Execução
                          </h3>
                          <p className={`text-xs ${isWin95 ? 'text-slate-600' : 'text-slate-400'}`}>
                            Resultado da análise estruturada do Gemini 3.1 Flash Lite
                          </p>
                        </div>

                        {simulationResult && (
                          <span
                            className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded ${
                              isWin95
                                ? 'win95-box-sunken bg-white text-emerald-800'
                                : 'text-emerald-400 bg-emerald-950/60 border border-emerald-600'
                            }`}
                          >
                            {simulationResult.summary?.approvedCount || 0} aprovadas
                          </span>
                        )}
                      </div>

                      {!simulationResult ? (
                        <div
                          className={`p-6 rounded-xl text-center space-y-4 ${
                            isWin95
                              ? 'win95-box-raised'
                              : 'border-2 border-dashed border-slate-800 bg-[#080e1c]/60'
                          }`}
                        >
                          <div className="w-10 h-10 rounded-full bg-blue-600 text-white mx-auto flex items-center justify-center shadow-md">
                            <Play className="w-4 h-4 fill-current ml-0.5" />
                          </div>
                          <div>
                            <div className={`text-sm font-bold ${isWin95 ? 'text-black' : 'text-white'}`}>
                              Pronto para Executar no Preview do Google Studio
                            </div>
                            <p className={`text-xs max-w-md mx-auto mt-1 ${isWin95 ? 'text-slate-700' : 'text-slate-400'}`}>
                              O pipeline executa deduplicação contra as {seenJobs.length} vagas de seen_jobs.json, pré-filtro em Python, avaliação com IA e disparo real no Telegram (@minhasvagastechbot).
                            </p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg mx-auto pt-1">
                            <button
                              onClick={() => handleRunSimulation('fresh_scrape')}
                              disabled={isSimulating}
                              className={`p-3 text-left rounded-lg transition-all border cursor-pointer ${
                                isWin95
                                  ? 'win95-btn text-black'
                                  : 'bg-blue-600/20 hover:bg-blue-600/30 border-blue-500/50 text-white'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 font-bold text-xs text-blue-400 mb-1">
                                <Play className="w-3.5 h-3.5 fill-current" />
                                <span>Varredura Fresca (Live)</span>
                              </div>
                              <p className="text-[11px] text-slate-300 leading-tight">
                                Gera novas vagas não registradas, aplica pré-filtro e envia alertas no Telegram.
                              </p>
                            </button>

                            <button
                              onClick={() => handleRunSimulation('audit_history')}
                              disabled={isSimulating}
                              className={`p-3 text-left rounded-lg transition-all border cursor-pointer ${
                                isWin95
                                  ? 'win95-btn text-black'
                                  : 'bg-emerald-600/20 hover:bg-emerald-600/30 border-emerald-500/50 text-white'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 font-bold text-xs text-emerald-400 mb-1">
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>Auditar Vagas Reais</span>
                              </div>
                              <p className="text-[11px] text-slate-300 leading-tight">
                                Reavalia 15 vagas reais de seen_jobs.json, substitui dry-run e notifica no bot.
                              </p>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                          {/* Run Mode Header and Re-run Trigger */}
                          <div
                            className={`p-2.5 rounded-lg border flex items-center justify-between gap-3 text-xs ${
                              isWin95
                                ? 'win95-sunken bg-white text-black'
                                : 'bg-slate-900/90 border-slate-800 text-slate-300'
                            }`}
                          >
                            <span className="text-slate-400">
                              Modo Ativo: <strong className={isWin95 ? 'text-black' : 'text-white'}>{simulationMode === 'audit_history' ? 'Auditoria de Histórico Real' : 'Varredura Live (Vagas Frescas)'}</strong>
                            </span>
                            <div className="flex gap-2">
                              <button
                                onClick={() => handleRunSimulation('fresh_scrape')}
                                disabled={isSimulating}
                                className="px-2.5 py-1 text-[11px] font-bold bg-blue-600 hover:bg-blue-500 text-white rounded flex items-center gap-1 cursor-pointer"
                              >
                                <Play className="w-3 h-3 fill-current" /> Varredura
                              </button>
                              <button
                                onClick={() => handleRunSimulation('audit_history')}
                                disabled={isSimulating}
                                className="px-2.5 py-1 text-[11px] font-bold bg-emerald-700 hover:bg-emerald-600 text-white rounded flex items-center gap-1 cursor-pointer"
                              >
                                <ShieldCheck className="w-3 h-3" /> Auditar Vagas
                              </button>
                            </div>
                          </div>
                          {simulationResult.evaluatedJobs?.map((item: any, idx: number) => {
                            const isApp = item.evaluation.aprovado;
                            return (
                              <div
                                key={idx}
                                className={`p-4 rounded-xl border transition-all ${
                                  isWin95
                                    ? 'win95-box-raised text-black'
                                    : isApp
                                    ? 'bg-[#0a1424] border-2 border-emerald-500 shadow-md text-white'
                                    : 'bg-[#090e1b] border-2 border-slate-800 text-slate-300'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div>
                                    <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
                                      <span className={`font-bold ${isWin95 ? 'text-black' : 'text-slate-200'}`}>{item.job.empresa}</span>
                                      <span aria-hidden="true">·</span>
                                      <span>{item.job.portal || 'Web'}</span>
                                    </div>
                                    <h4 className={`text-sm font-bold ${isWin95 ? 'text-[#000080]' : 'text-white'}`}>
                                      {item.job.titulo}
                                    </h4>
                                  </div>

                                  <div className="text-right shrink-0">
                                    <span
                                      className={`text-xl font-black font-mono tabular-nums ${
                                        isApp ? 'text-emerald-500' : 'text-slate-500'
                                      }`}
                                    >
                                      {item.evaluation.score}/100
                                    </span>
                                    <div className="text-[11px] font-bold text-slate-400">
                                      {isApp ? 'Aprovada' : 'Reprovada'}
                                    </div>
                                  </div>
                                </div>

                                <p className={`mt-2 text-xs leading-relaxed ${isWin95 ? 'text-slate-800' : 'text-slate-300'}`}>
                                  {item.evaluation.resumo_motivo}
                                </p>

                                {item.evaluation.pontos_fortes?.length > 0 && (
                                  <div className="mt-2.5 pt-2.5 border-t border-slate-300 dark:border-slate-800">
                                    <ul className="text-xs text-emerald-600 dark:text-emerald-400 space-y-0.5">
                                      {item.evaluation.pontos_fortes.map((p: string, pIdx: number) => (
                                        <li key={pIdx}>• {p}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}

                                <div className="mt-3 pt-2.5 border-t border-slate-300 dark:border-slate-800 flex items-center justify-between text-xs">
                                  {isApp ? (
                                    <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                                      <Send className="w-3.5 h-3.5" /> Notificada no Telegram
                                    </span>
                                  ) : (
                                    <span className="text-slate-500">Score &lt; {minScore} (Sem alerta)</span>
                                  )}

                                  <a
                                    href={item.job.link}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={`hover:underline flex items-center gap-1 font-mono text-[11px] font-bold ${
                                      isWin95 ? 'text-[#000080]' : 'text-blue-400'
                                    }`}
                                  >
                                    <span>Ver no {item.job.portal || 'LinkedIn'}</span>
                                    <ArrowUpRight className="w-3.5 h-3.5" />
                                  </a>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: VAGAS & HISTÓRICO */}
              {activeTab === 'history' && (
                <div className="space-y-4">
                  <div
                    className={`p-4 rounded-xl border space-y-4 ${
                      isWin95
                        ? 'win95-box-raised'
                        : themeMode === 'light'
                        ? 'bg-white border-2 border-slate-300 shadow-sm'
                        : 'bg-[#0b1220] border-2 border-slate-800 shadow-sm'
                    }`}
                  >
                    {/* Search & Filter Toolbar */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="relative flex-1 max-w-md">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={historySearch}
                          onChange={(e) => setHistorySearch(e.target.value)}
                          placeholder="Buscar por título, empresa ou ID numérico..."
                          className={`w-full pl-9 pr-3 py-2 text-xs rounded font-medium focus:outline-hidden ${
                            isWin95
                              ? 'win95-sunken'
                              : 'border-2 border-slate-700 bg-slate-900 text-white focus:border-blue-500'
                          }`}
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <div
                          className={`flex items-center gap-1 p-1 rounded-lg text-xs ${
                            isWin95 ? 'win95-sunken bg-white p-1' : 'bg-slate-900 border border-slate-800'
                          }`}
                        >
                          <button
                            onClick={() => {
                              setHistoryFilter('all');
                              playWin95Audio('click');
                            }}
                            className={`px-3 py-1 rounded font-bold transition-colors ${
                              historyFilter === 'all'
                                ? isWin95
                                  ? 'win95-btn win95-btn-active bg-[#dfdfdf] text-[#000080]'
                                  : 'bg-blue-600 text-white'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            Todas ({seenJobs.length})
                          </button>
                          <button
                            onClick={() => {
                              setHistoryFilter('approved');
                              playWin95Audio('click');
                            }}
                            className={`px-3 py-1 rounded font-bold transition-colors ${
                              historyFilter === 'approved'
                                ? isWin95
                                  ? 'win95-btn win95-btn-active bg-[#dfdfdf] text-[#000080]'
                                  : 'bg-emerald-600 text-white'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            Aprovadas ({approvedSeenCount})
                          </button>
                          <button
                            onClick={() => {
                              setHistoryFilter('rejected');
                              playWin95Audio('click');
                            }}
                            className={`px-3 py-1 rounded font-bold transition-colors ${
                              historyFilter === 'rejected'
                                ? isWin95
                                  ? 'win95-btn win95-btn-active bg-[#dfdfdf] text-[#000080]'
                                  : 'bg-rose-600 text-white'
                              : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            Descartadas ({rejectedSeenCount})
                          </button>
                        </div>

                        <button
                          onClick={() => {
                            setRecycleModalOpen(true);
                            playWin95Audio('click');
                          }}
                          className={`px-3 py-2 text-xs font-bold flex items-center gap-1.5 transition-colors ${
                            isWin95
                              ? 'win95-btn text-black'
                              : 'bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-800 rounded-lg'
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Zerar Visto</span>
                        </button>
                      </div>
                    </div>

                    {/* Table View */}
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr
                            className={`border-b font-bold uppercase tracking-wider text-[11px] ${
                              isWin95
                                ? 'border-[#808080] text-black bg-[#d4d4d4]'
                                : 'border-slate-800 text-slate-400 bg-slate-900/60'
                            }`}
                          >
                            <th className="py-2.5 px-3">Vaga &amp; Empresa</th>
                            <th className="py-2.5 px-3">Status</th>
                            <th className="py-2.5 px-3 text-right">Score</th>
                            <th className="py-2.5 px-3 text-right">Data</th>
                            <th className="py-2.5 px-3 text-center">Ação</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {seenJobs.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-8 text-center text-slate-400 font-medium">
                                Nenhuma vaga no histórico. Execute o pipeline para popular seen_jobs.json!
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
                                <tr
                                  key={idx}
                                  className={`transition-colors ${
                                    isWin95
                                      ? 'hover:bg-[#000080] hover:text-white'
                                      : 'hover:bg-slate-800/40 text-slate-200'
                                  }`}
                                >
                                  <td className="py-2.5 px-3">
                                    <div className="font-bold">
                                      {job.titulo || 'Sem título'}
                                    </div>
                                    <div className={`text-[11px] mt-0.5 ${isWin95 ? 'opacity-80' : 'text-slate-400'}`}>
                                      {job.empresa || 'Empresa'} · ID: <span className="font-mono">{job.id || 'N/A'}</span>
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    {job.aprovado ? (
                                      <span className="text-emerald-500 font-bold flex items-center gap-1">
                                        <CheckCircle2 className="w-3.5 h-3.5" /> Aprovada
                                      </span>
                                    ) : (
                                      <span className="opacity-70 font-medium">
                                        {job.status || 'Reprovada'}
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono font-black tabular-nums">
                                    {job.score !== undefined ? (
                                      <span className={job.score >= minScore ? 'text-emerald-500 text-sm' : 'opacity-60'}>
                                        {job.score}/100
                                      </span>
                                    ) : (
                                      <span>-</span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono opacity-80 text-[11px] tabular-nums">
                                    {job.data_processado ? job.data_processado.slice(0, 10) : '-'}
                                  </td>
                                  <td className="py-2.5 px-3 text-center">
                                    {job.link ? (
                                      <a
                                        href={job.link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={`inline-flex items-center gap-1 font-mono text-[11px] font-bold ${
                                          isWin95 ? 'underline text-[#000080]' : 'text-blue-400 hover:text-blue-300'
                                        }`}
                                      >
                                        <span>Link</span>
                                        <ArrowUpRight className="w-3.5 h-3.5" />
                                      </a>
                                    ) : (
                                      <span>-</span>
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

              {/* TAB: AUDITORIA, TELEMETRIA & SPEC DE EVOLUÇÃO */}
              {activeTab === 'metrics' && (
                <div className="space-y-6">
                  {/* Header & Sub-Tabs */}
                  <div
                    className={`p-5 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                      isWin95
                        ? 'win95-box-raised font-sans text-black'
                        : themeMode === 'light'
                        ? 'bg-white border-2 border-slate-300 shadow-sm'
                        : 'bg-[#0b1220] border-2 border-slate-800 shadow-sm'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <BarChart3 className={`w-5 h-5 ${isWin95 ? 'text-black' : 'text-blue-400'}`} />
                        <h2 className={`text-lg font-black tracking-tight ${isWin95 ? 'text-black' : 'text-white'}`}>
                          Auditoria de Qualidade &amp; Telemetria do Funil
                        </h2>
                      </div>
                      <p className={`text-xs mt-1 ${isWin95 ? 'text-slate-800' : 'text-slate-400'}`}>
                        Métricas de conversão de ponta a ponta registradas em <code className="font-mono text-blue-400">pipeline_metrics.json</code> e geradas automaticamente no <code className="font-mono text-emerald-400">$GITHUB_STEP_SUMMARY</code>.
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        onClick={fetchPipelineMetrics}
                        disabled={loadingMetrics}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                          isWin95
                            ? 'win95-btn'
                            : themeMode === 'light'
                            ? 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                            : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                        }`}
                        title="Recarregar dados de telemetria"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${loadingMetrics ? 'animate-spin' : ''}`} />
                        <span>Atualizar</span>
                      </button>

                      <button
                        onClick={handleRunSimulation}
                        disabled={isSimulating}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                          isWin95
                            ? 'win95-btn'
                            : 'bg-blue-600 hover:bg-blue-500 text-white'
                        }`}
                        title="Simular execução do funil no navegador"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{isSimulating ? 'Processando...' : 'Simular Rodada'}</span>
                      </button>

                      <button
                        onClick={handleResetMetrics}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                          isWin95
                            ? 'win95-btn'
                            : themeMode === 'light'
                            ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300'
                            : 'bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                        title="Recarregar dados da última auditoria real (141 vagas)"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Restaurar Referência</span>
                      </button>
                    </div>
                  </div>

                  {/* Sub-Tabs Switcher */}
                  <div className="flex items-center gap-2 border-b pb-1 border-slate-800">
                    <button
                      onClick={() => {
                        setSpecSubTab('funnel');
                        playWin95Audio('click');
                      }}
                      className={`px-3.5 py-1.5 text-xs font-bold rounded-lg flex items-center gap-2 transition-all cursor-pointer ${
                        specSubTab === 'funnel'
                          ? isWin95
                            ? 'win95-btn-active bg-[#dfdfdf] text-black'
                            : 'bg-blue-600 text-white'
                          : isWin95
                          ? 'win95-btn'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>1. Funil de Conversão &amp; Saúde</span>
                    </button>

                    <button
                      onClick={() => {
                        setSpecSubTab('runs_history');
                        playWin95Audio('click');
                      }}
                      className={`px-3.5 py-1.5 text-xs font-bold rounded-lg flex items-center gap-2 transition-all cursor-pointer ${
                        specSubTab === 'runs_history'
                          ? isWin95
                            ? 'win95-btn-active bg-[#dfdfdf] text-black'
                            : 'bg-blue-600 text-white'
                          : isWin95
                          ? 'win95-btn'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                      }`}
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>2. Histórico de Execuções ({pipelineMetrics?.runs?.length || 0})</span>
                    </button>

                    <button
                      onClick={() => {
                        setSpecSubTab('spec_doc');
                        playWin95Audio('click');
                      }}
                      className={`px-3.5 py-1.5 text-xs font-bold rounded-lg flex items-center gap-2 transition-all cursor-pointer ${
                        specSubTab === 'spec_doc'
                          ? isWin95
                            ? 'win95-btn-active bg-[#dfdfdf] text-black'
                            : 'bg-blue-600 text-white'
                          : isWin95
                          ? 'win95-btn'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>3. Especificação de Evolução v2.0</span>
                    </button>

                    <button
                      onClick={() => {
                        setSpecSubTab('filter_audit');
                        fetchFilterAudit();
                        playWin95Audio('click');
                      }}
                      className={`px-3.5 py-1.5 text-xs font-bold rounded-lg flex items-center gap-2 transition-all cursor-pointer ${
                        specSubTab === 'filter_audit'
                          ? isWin95
                            ? 'win95-btn-active bg-[#dfdfdf] text-black'
                            : 'bg-blue-600 text-white'
                          : isWin95
                          ? 'win95-btn'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>4. Auditoria de Regras &amp; Falsos Negativos</span>
                    </button>
                  </div>

                  {/* SUB-TAB 1: FUNIL DE CONVERSÃO & SAÚDE */}
                  {specSubTab === 'funnel' && (() => {
                    const latest = pipelineMetrics?.runs?.[0] || {
                      metrics: {
                        raw_scraped: 141,
                        seen_before: 6,
                        unseen: 135,
                        pre_filtered_out: 85,
                        surviving_pre_filter: 50,
                        ai_evaluated: 15,
                        ai_approved: 3,
                        ai_rejected: 12,
                        telegram_alerts_sent: 3,
                      },
                      funnel_rates: {
                        novelty_rate: 95.7,
                        pre_filter_pass_rate: 37.0,
                        ai_approval_rate: 20.0,
                        end_to_end_conversion: 2.1,
                      },
                      by_portal: { indeed: 120, linkedin: 21 },
                      top_filter_reasons: {
                        'presencial / híbrido': 48,
                        'júnior / estágio': 24,
                        'banco de talentos': 13,
                      },
                      execution_time_seconds: 18.5,
                      trigger: 'github_actions',
                      timestamp: '2026-11-09T01:49:48Z',
                    };
                    const m = latest.metrics;
                    const fr = latest.funnel_rates;

                    return (
                      <div className="space-y-6">
                        {/* KPI Highlights Bar */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                          <div
                            className={`p-4 rounded-xl border ${
                              isWin95
                                ? 'win95-groupbox'
                                : themeMode === 'light'
                                ? 'bg-white border-2 border-slate-300'
                                : 'bg-[#0b1220] border-2 border-slate-800'
                            }`}
                          >
                            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                              <span>Raspagem Bruta</span>
                              <span className="text-[10px] text-blue-400 font-mono">100%</span>
                            </div>
                            <div className="mt-1 flex items-baseline gap-2">
                              <span className="text-3xl font-black font-mono tabular-nums text-blue-400">
                                {m.raw_scraped}
                              </span>
                              <span className="text-xs text-slate-400 font-medium">vagas coletadas</span>
                            </div>
                            <div className="mt-1 text-[11px] text-slate-400 flex items-center gap-1">
                              <span>Indeed: <b>{latest.by_portal?.indeed || 120}</b></span>
                              <span>·</span>
                              <span>LinkedIn: <b>{latest.by_portal?.linkedin || 21}</b></span>
                            </div>
                          </div>

                          <div
                            className={`p-4 rounded-xl border ${
                              isWin95
                                ? 'win95-groupbox'
                                : themeMode === 'light'
                                ? 'bg-white border-2 border-slate-300'
                                : 'bg-[#0b1220] border-2 border-slate-800'
                            }`}
                          >
                            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                              <span>Filtro de Ruído</span>
                              <span className="text-[10px] text-rose-400 font-mono">62.9% descartadas</span>
                            </div>
                            <div className="mt-1 flex items-baseline gap-2">
                              <span className="text-3xl font-black font-mono tabular-nums text-rose-400">
                                {m.pre_filtered_out}
                              </span>
                              <span className="text-xs text-slate-400 font-medium">cortadas em Python</span>
                            </div>
                            <div className="mt-1 text-[11px] text-slate-400">
                              Zero custo de tokens em vagas híbridas/júnior
                            </div>
                          </div>

                          <div
                            className={`p-4 rounded-xl border ${
                              isWin95
                                ? 'win95-groupbox'
                                : themeMode === 'light'
                                ? 'bg-white border-2 border-slate-300'
                                : 'bg-[#0b1220] border-2 border-slate-800'
                            }`}
                          >
                            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                              <span>Aprovação IA</span>
                              <span className="text-[10px] text-emerald-400 font-mono">{fr.ai_approval_rate}%</span>
                            </div>
                            <div className="mt-1 flex items-baseline gap-2">
                              <span className="text-3xl font-black font-mono tabular-nums text-emerald-400">
                                {m.ai_approved}
                              </span>
                              <span className="text-xs text-slate-400 font-medium">de {m.ai_evaluated} analisadas</span>
                            </div>
                            <div className="mt-1 text-[11px] text-slate-400">
                              Score de corte rigoroso ≥ {minScore}/100
                            </div>
                          </div>

                          <div
                            className={`p-4 rounded-xl border ${
                              isWin95
                                ? 'win95-groupbox'
                                : themeMode === 'light'
                                ? 'bg-white border-2 border-slate-300'
                                : 'bg-[#0b1220] border-2 border-slate-800'
                            }`}
                          >
                            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                              <span>Velocidade Total</span>
                              <span className="text-[10px] text-amber-400 font-mono">Automático</span>
                            </div>
                            <div className="mt-1 flex items-baseline gap-2">
                              <span className="text-3xl font-black font-mono tabular-nums text-amber-400">
                                {latest.execution_time_seconds || 18.5}s
                              </span>
                              <span className="text-xs text-slate-400 font-medium">tempo total</span>
                            </div>
                            <div className="mt-1 text-[11px] text-slate-400">
                              Economia estimada: ~45 min de leitura manual
                            </div>
                          </div>
                        </div>

                        {/* Visual Funnel Card */}
                        <div
                          className={`p-5 rounded-xl border space-y-5 ${
                            isWin95
                              ? 'win95-box-raised font-sans text-black'
                              : themeMode === 'light'
                              ? 'bg-white border-2 border-slate-300 shadow-sm'
                              : 'bg-[#0b1220] border-2 border-slate-800 shadow-sm'
                          }`}
                        >
                          <div className="flex items-center justify-between border-b pb-3 border-slate-800">
                            <div>
                              <h3 className="font-bold text-sm tracking-tight flex items-center gap-2">
                                <Activity className="w-4 h-4 text-blue-400" />
                                <span>Fluxo Quantitativo do Funil (Execução Real de Referência)</span>
                              </h3>
                              <p className="text-xs text-slate-400 mt-0.5">
                                Como 141 vagas brutas são transformadas em 3 oportunidades de alta precisão no Telegram.
                              </p>
                            </div>
                            <div className="text-right font-mono text-[11px] text-slate-400 hidden sm:block">
                              Conversão Total: <b className="text-emerald-400">{fr.end_to_end_conversion}%</b>
                            </div>
                          </div>

                          {/* 5-Step Funnel Stages */}
                          <div className="space-y-3">
                            {/* Stage 1 */}
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-xs font-semibold">
                                <div className="flex items-center gap-2">
                                  <span className="w-5 h-5 rounded-full bg-blue-600/30 text-blue-400 border border-blue-500/50 flex items-center justify-center font-mono text-[10px]">1</span>
                                  <span>1. Coleta e Raspagem Multicanal (LinkedIn &amp; Indeed)</span>
                                </div>
                                <div className="flex items-center gap-2 font-mono">
                                  <span className="font-bold text-white">{m.raw_scraped} vagas</span>
                                  <span className="text-slate-400 text-[11px]">(100.0%)</span>
                                </div>
                              </div>
                              <div className="h-3 w-full bg-slate-900 rounded-md overflow-hidden border border-slate-800">
                                <div className="h-full bg-blue-600 rounded-md" style={{ width: '100%' }} />
                              </div>
                            </div>

                            {/* Stage 2 */}
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-xs font-semibold">
                                <div className="flex items-center gap-2">
                                  <span className="w-5 h-5 rounded-full bg-sky-600/30 text-sky-400 border border-sky-500/50 flex items-center justify-center font-mono text-[10px]">2</span>
                                  <span>2. Deduplicação com Histórico (<code className="font-mono text-slate-400">seen_jobs.json</code>)</span>
                                </div>
                                <div className="flex items-center gap-2 font-mono">
                                  <span className="font-bold text-white">{m.unseen} vagas inéditas</span>
                                  <span className="text-slate-400 text-[11px]">({fr.novelty_rate}%)</span>
                                </div>
                              </div>
                              <div className="h-3 w-full bg-slate-900 rounded-md overflow-hidden border border-slate-800">
                                <div className="h-full bg-sky-500 rounded-md" style={{ width: `${fr.novelty_rate}%` }} />
                              </div>
                            </div>

                            {/* Stage 3 */}
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-xs font-semibold">
                                <div className="flex items-center gap-2">
                                  <span className="w-5 h-5 rounded-full bg-amber-600/30 text-amber-400 border border-amber-500/50 flex items-center justify-center font-mono text-[10px]">3</span>
                                  <span>3. Pré-Filtro Rápido em Python (Opt-out de Híbrido, Presencial e Júnior)</span>
                                </div>
                                <div className="flex items-center gap-2 font-mono">
                                  <span className="font-bold text-white">{m.surviving_pre_filter} vagas aprovadas</span>
                                  <span className="text-slate-400 text-[11px]">({fr.pre_filter_pass_rate}%)</span>
                                </div>
                              </div>
                              <div className="h-3 w-full bg-slate-900 rounded-md overflow-hidden border border-slate-800">
                                <div className="h-full bg-amber-500 rounded-md" style={{ width: `${(m.surviving_pre_filter / m.raw_scraped) * 100}%` }} />
                              </div>
                            </div>

                            {/* Stage 4 */}
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-xs font-semibold">
                                <div className="flex items-center gap-2">
                                  <span className="w-5 h-5 rounded-full bg-purple-600/30 text-purple-400 border border-purple-500/50 flex items-center justify-center font-mono text-[10px]">4</span>
                                  <span>4. Avaliação com Gemini 3.1 Flash Lite (Cota Controlada de IA)</span>
                                </div>
                                <div className="flex items-center gap-2 font-mono">
                                  <span className="font-bold text-white">{m.ai_evaluated} vagas submetidas</span>
                                  <span className="text-slate-400 text-[11px]">(Limite: 15)</span>
                                </div>
                              </div>
                              <div className="h-3 w-full bg-slate-900 rounded-md overflow-hidden border border-slate-800">
                                <div className="h-full bg-purple-500 rounded-md" style={{ width: `${(m.ai_evaluated / m.raw_scraped) * 100}%` }} />
                              </div>
                            </div>

                            {/* Stage 5 */}
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-xs font-semibold">
                                <div className="flex items-center gap-2">
                                  <span className="w-5 h-5 rounded-full bg-emerald-600/30 text-emerald-400 border border-emerald-500/50 flex items-center justify-center font-mono text-[10px]">5</span>
                                  <span>5. Vagas Aprovadas &amp; Alertas no Telegram (@minhasvagastechbot)</span>
                                </div>
                                <div className="flex items-center gap-2 font-mono">
                                  <span className="font-bold text-emerald-400">{m.ai_approved} vagas entregues</span>
                                  <span className="text-slate-400 text-[11px]">({fr.ai_approval_rate}% da IA)</span>
                                </div>
                              </div>
                              <div className="h-3 w-full bg-slate-900 rounded-md overflow-hidden border border-slate-800">
                                <div className="h-full bg-emerald-500 rounded-md" style={{ width: `${Math.max(4, (m.ai_approved / m.raw_scraped) * 100)}%` }} />
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Detailed Scraper Breakdown & Rejection Reasons */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Platform Health & Scrapers */}
                          <div
                            className={`p-5 rounded-xl border space-y-4 ${
                              isWin95
                                ? 'win95-box-raised font-sans text-black'
                                : themeMode === 'light'
                                ? 'bg-white border-2 border-slate-300 shadow-sm'
                                : 'bg-[#0b1220] border-2 border-slate-800 shadow-sm'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-400 flex items-center gap-2">
                                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                                <span>Saúde dos Scrapers por Plataforma</span>
                              </h4>
                              <span className="text-[10px] text-slate-400 font-mono">Rodada 09/11</span>
                            </div>

                            <div className="space-y-3 text-xs">
                              <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 space-y-1.5">
                                <div className="flex items-center justify-between font-bold">
                                  <span className="text-white">Indeed (Brasil &amp; Remoto)</span>
                                  <span className="text-emerald-400 font-mono font-bold">120 vagas (100% OK)</span>
                                </div>
                                <p className="text-[11px] text-slate-400">
                                  Executado com zero bloqueios ou captchas. Suporta termos combinados e geolocalização remota.
                                </p>
                              </div>

                              <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 space-y-1.5">
                                <div className="flex items-center justify-between font-bold">
                                  <span className="text-white">LinkedIn (Jobs View)</span>
                                  <span className="text-amber-400 font-mono font-bold">21 vagas (429 Rate-Limit)</span>
                                </div>
                                <p className="text-[11px] text-slate-400">
                                  IPs de runners do GitHub Actions (Microsoft Azure) sofrem rate-limit com código HTTP 429. As vagas retornadas são capturadas e normalizadas para IDs canônicos de 10 dígitos.
                                </p>
                              </div>

                              <div className="p-2.5 rounded-lg bg-blue-950/40 border border-blue-800/60 text-[11px] text-blue-300 flex items-start gap-2">
                                <span className="font-bold">💡 Dica da Spec:</span>
                                <span>No Pilar 2 do roadmap, adicionamos suporte a Glassdoor e Google Jobs para garantir mais de 200 vagas por rodada sem depender do IP do LinkedIn.</span>
                              </div>
                            </div>
                          </div>

                          {/* Pre-Filter Rejection Reasons */}
                          <div
                            className={`p-5 rounded-xl border space-y-4 ${
                              isWin95
                                ? 'win95-box-raised font-sans text-black'
                                : themeMode === 'light'
                                ? 'bg-white border-2 border-slate-300 shadow-sm'
                                : 'bg-[#0b1220] border-2 border-slate-800 shadow-sm'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-400 flex items-center gap-2">
                                <PieChart className="w-4 h-4 text-rose-400" />
                                <span>Motivos de Descarte no Pré-Filtro (85 vagas)</span>
                              </h4>
                              <span className="text-[10px] text-slate-400 font-mono">Opt-out Python</span>
                            </div>

                            <div className="space-y-3 text-xs">
                              <div className="space-y-1">
                                <div className="flex items-center justify-between">
                                  <span className="font-semibold text-slate-200">Presencial / Híbrido (100% Remoto estrito)</span>
                                  <span className="font-mono text-rose-400 font-bold">48 vagas (56.5%)</span>
                                </div>
                                <div className="h-2 w-full bg-slate-900 rounded border border-slate-800 overflow-hidden">
                                  <div className="h-full bg-rose-500 rounded" style={{ width: '56.5%' }} />
                                </div>
                              </div>

                              <div className="space-y-1">
                                <div className="flex items-center justify-between">
                                  <span className="font-semibold text-slate-200">Júnior / Estágio (Filtro de Senioridade Pleno/Sênior)</span>
                                  <span className="font-mono text-amber-400 font-bold">24 vagas (28.2%)</span>
                                </div>
                                <div className="h-2 w-full bg-slate-900 rounded border border-slate-800 overflow-hidden">
                                  <div className="h-full bg-amber-500 rounded" style={{ width: '28.2%' }} />
                                </div>
                              </div>

                              <div className="space-y-1">
                                <div className="flex items-center justify-between">
                                  <span className="font-semibold text-slate-200">Banco de Talentos / Vagas Sem Escopo</span>
                                  <span className="font-mono text-purple-400 font-bold">13 vagas (15.3%)</span>
                                </div>
                                <div className="h-2 w-full bg-slate-900 rounded border border-slate-800 overflow-hidden">
                                  <div className="h-full bg-purple-500 rounded" style={{ width: '15.3%' }} />
                                </div>
                              </div>

                              <p className="text-[11px] text-slate-400 pt-1">
                                O pré-filtro opera com expressões regulares compiladas com suporte Unicode e limites de palavra, executando em menos de 10ms para todo o lote.
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* SUB-TAB 2: HISTÓRICO DE EXECUÇÕES */}
                  {specSubTab === 'runs_history' && (
                    <div
                      className={`p-5 rounded-xl border space-y-4 ${
                        isWin95
                          ? 'win95-box-raised font-sans text-black'
                          : themeMode === 'light'
                          ? 'bg-white border-2 border-slate-300 shadow-sm'
                          : 'bg-[#0b1220] border-2 border-slate-800 shadow-sm'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="font-bold text-sm tracking-tight">Histórico de Execuções e Telemetria</h3>
                          <p className="text-xs text-slate-400">
                            Registros persistidos no arquivo <code className="font-mono text-blue-400">pipeline_metrics.json</code> (mantém os últimos 50 disparos).
                          </p>
                        </div>
                        <span className="font-mono text-xs text-slate-400">
                          Total gravado: <b>{pipelineMetrics?.runs?.length || 0}</b> rodadas
                        </span>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr
                              className={`border-b font-bold uppercase tracking-wider text-[11px] ${
                                isWin95
                                  ? 'border-[#808080] text-black bg-[#d4d4d4]'
                                  : 'border-slate-800 text-slate-400 bg-slate-900/60'
                              }`}
                            >
                              <th className="py-2.5 px-3">ID / Trigger</th>
                              <th className="py-2.5 px-3">Data / Duração</th>
                              <th className="py-2.5 px-3 text-right">Brutas</th>
                              <th className="py-2.5 px-3 text-right">Inéditas</th>
                              <th className="py-2.5 px-3 text-right">Descarte</th>
                              <th className="py-2.5 px-3 text-right">Avaliadas</th>
                              <th className="py-2.5 px-3 text-right">Aprovadas</th>
                              <th className="py-2.5 px-3 text-right">Telegram</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/60 font-mono text-xs">
                            {(!pipelineMetrics?.runs || pipelineMetrics.runs.length === 0) ? (
                              <tr>
                                <td colSpan={8} className="py-6 text-center text-slate-400 font-sans">
                                  Nenhuma execução registrada ainda. Execute o pipeline para gerar telemetria.
                                </td>
                              </tr>
                            ) : (
                              pipelineMetrics.runs.map((r: any, idx: number) => {
                                const rm = r.metrics || {};
                                return (
                                  <tr
                                    key={idx}
                                    className={`transition-colors ${
                                      isWin95 ? 'hover:bg-[#000080] hover:text-white' : 'hover:bg-slate-800/40 text-slate-200'
                                    }`}
                                  >
                                    <td className="py-2.5 px-3 font-bold">
                                      <div>{r.run_id}</div>
                                      <div className="text-[10px] text-slate-400 font-sans">{r.trigger}</div>
                                    </td>
                                    <td className="py-2.5 px-3 text-slate-400 font-sans">
                                      <div>{new Date(r.timestamp).toLocaleString()}</div>
                                      <div className="font-mono text-[10px] text-amber-400">{r.execution_time_seconds}s</div>
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-bold text-blue-400">
                                      {rm.raw_scraped || 0}
                                    </td>
                                    <td className="py-2.5 px-3 text-right text-slate-300">
                                      {rm.unseen || 0}
                                    </td>
                                    <td className="py-2.5 px-3 text-right text-rose-400">
                                      {rm.pre_filtered_out || 0}
                                    </td>
                                    <td className="py-2.5 px-3 text-right text-purple-300">
                                      {rm.ai_evaluated || 0}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-bold text-emerald-400">
                                      {rm.ai_approved || 0}
                                    </td>
                                    <td className="py-2.5 px-3 text-right text-emerald-400 font-bold">
                                      {rm.telegram_alerts_sent || 0} 📲
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* SUB-TAB 3: ESPECIFICAÇÃO DE EVOLUÇÃO V2.0 */}
                  {specSubTab === 'spec_doc' && (
                    <div className="space-y-6">
                      {/* Document Toolbar */}
                      <div
                        className={`p-4 rounded-xl border flex items-center justify-between gap-3 ${
                          isWin95
                            ? 'win95-box-raised font-sans text-black'
                            : themeMode === 'light'
                            ? 'bg-white border-2 border-slate-300'
                            : 'bg-[#0b1220] border-2 border-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-blue-400" />
                          <span className="text-xs font-bold text-slate-300">
                            Documento: <code className="font-mono text-blue-400">docs/specs/evolution_spec.md</code>
                          </span>
                        </div>
                        <button
                          onClick={() => {
                            if (evolutionSpec) {
                              navigator.clipboard.writeText(evolutionSpec);
                              setSpecCopied(true);
                              playWin95Audio('click');
                              setTimeout(() => setSpecCopied(false), 2000);
                            }
                          }}
                          className={`px-3 py-1.5 text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer ${
                            isWin95
                              ? 'win95-btn'
                              : 'bg-blue-600 hover:bg-blue-500 text-white'
                          }`}
                        >
                          {specCopied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{specCopied ? 'Copiado!' : 'Copiar Spec Completa'}</span>
                        </button>
                      </div>

                      {/* 5 Evolutionary Pillars Summary Cards */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div
                          className={`p-4 rounded-xl border space-y-2 ${
                            isWin95
                              ? 'win95-groupbox'
                              : themeMode === 'light'
                              ? 'bg-white border-2 border-slate-300'
                              : 'bg-[#0b1220] border-2 border-slate-800'
                          }`}
                        >
                          <div className="text-xs font-bold text-blue-400 uppercase tracking-wider flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-blue-500 inline-block" />
                            <span>Pilar 1: Telemetria &amp; Funil</span>
                          </div>
                          <p className="text-xs text-slate-300">
                            Persistência em <code className="font-mono text-blue-400">pipeline_metrics.json</code> e publicação automática do relatório visual na aba Summary do GitHub Actions via <code className="font-mono text-emerald-400">$GITHUB_STEP_SUMMARY</code>.
                          </p>
                          <span className="inline-block text-[10px] font-bold text-emerald-400 font-mono">Status: Concluído na v2.0</span>
                        </div>

                        <div
                          className={`p-4 rounded-xl border space-y-2 ${
                            isWin95
                              ? 'win95-groupbox'
                              : themeMode === 'light'
                              ? 'bg-white border-2 border-slate-300'
                              : 'bg-[#0b1220] border-2 border-slate-800'
                          }`}
                        >
                          <div className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
                            <span>Pilar 2: Amplitude &amp; Anti-Bloqueio</span>
                          </div>
                          <p className="text-xs text-slate-300">
                            Adição de Glassdoor e Google Jobs no JobSpy e integração de APIs abertas 100% remotas (Remotive API, RemoteOK, Arbeitnow) para isolar bloqueios 429 do LinkedIn.
                          </p>
                          <span className="inline-block text-[10px] font-bold text-amber-400 font-mono">Status: Especificado &amp; Pronto</span>
                        </div>

                        <div
                          className={`p-4 rounded-xl border space-y-2 ${
                            isWin95
                              ? 'win95-groupbox'
                              : themeMode === 'light'
                              ? 'bg-white border-2 border-slate-300'
                              : 'bg-[#0b1220] border-2 border-slate-800'
                          }`}
                        >
                          <div className="text-xs font-bold text-purple-400 uppercase tracking-wider flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-purple-500 inline-block" />
                            <span>Pilar 3: Validação de Empresa</span>
                          </div>
                          <p className="text-xs text-slate-300">
                            Avaliação preliminar estrita de 100% remoto, clareza do modelo de negócio da empresa, estabilidade, regime PJ/CLT e transparência salarial com Gemini 3.1 Flash Lite.
                          </p>
                          <span className="inline-block text-[10px] font-bold text-emerald-400 font-mono">Status: Concluído na v2.0</span>
                        </div>
                      </div>

                      {/* Interactive Markdown Spec Viewer */}
                      <div
                        className={`p-5 rounded-xl border space-y-3 font-mono text-xs leading-relaxed overflow-x-auto ${
                          isWin95
                            ? 'win95-box-sunken bg-white text-black p-4'
                            : 'bg-[#050914] border-2 border-slate-800 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between text-slate-400 border-b border-slate-800 pb-2 mb-2 font-sans font-bold">
                          <span>Pré-visualização do Documento Técnico</span>
                          <span>Markdown Format</span>
                        </div>
                        <pre className="whitespace-pre-wrap font-mono text-xs">
                          {evolutionSpec || 'Carregando especificação técnica...'}
                        </pre>
                      </div>
                    </div>
                  )}

                  {/* SUB-TAB 4: AUDITORIA DE FILTROS & FALSOS NEGATIVOS */}
                  {specSubTab === 'filter_audit' && (
                    <div className="space-y-6">
                      <div
                        className={`p-5 rounded-xl border space-y-4 ${
                          isWin95
                            ? 'win95-box-raised font-sans text-black'
                            : themeMode === 'light'
                            ? 'bg-white border-2 border-slate-300 shadow-sm'
                            : 'bg-[#0b1220] border-2 border-slate-800 shadow-sm'
                        }`}
                      >
                        <div className="flex items-center justify-between pb-3 border-b border-slate-300 dark:border-slate-800">
                          <div>
                            <h3 className="font-bold text-sm tracking-tight flex items-center gap-2">
                              <ShieldCheck className="w-4 h-4 text-emerald-400" />
                              <span>Relatório de Auditoria de Filtros &amp; Detecção de Falsos Negativos</span>
                            </h3>
                            <p className="text-xs text-slate-400 mt-0.5">
                              Análise contínua do histórico <code className="font-mono text-blue-400">seen_jobs.json</code> em busca de colisões de regras e oportunidades de melhoria.
                            </p>
                          </div>
                          <button
                            onClick={fetchFilterAudit}
                            disabled={loadingFilterAudit}
                            className="px-3 py-1.5 text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white rounded-lg flex items-center gap-1.5 cursor-pointer"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${loadingFilterAudit ? 'animate-spin' : ''}`} />
                            <span>Executar Auditoria</span>
                          </button>
                        </div>

                        {!filterAuditData ? (
                          <div className="py-12 text-center text-slate-400 text-xs">
                            Carregando dados de auditoria...
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="p-4 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
                              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Vagas Inspecionadas</div>
                              <div className="text-2xl font-black font-mono text-white tabular-nums">{filterAuditData.totalSeenChecked}</div>
                              <p className="text-[11px] text-slate-400">Total no histórico de persistência</p>
                            </div>

                            <div className="p-4 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
                              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Possíveis Falsos Negativos</div>
                              <div className="text-2xl font-black font-mono text-amber-400 tabular-nums">{filterAuditData.potentialFalseNegativesCount}</div>
                              <p className="text-[11px] text-slate-400">Descartadas com termos de Python/TS</p>
                            </div>

                            <div className="p-4 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
                              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Conflitos de Regras</div>
                              <div className="text-2xl font-black font-mono text-emerald-400 tabular-nums">
                                {(filterAuditData.duplicateKeywords || []).length}
                              </div>
                              <p className="text-[11px] text-slate-400">Termos duplicados detectados</p>
                            </div>
                          </div>
                        )}

                        {filterAuditData?.potentialFalseNegatives?.length > 0 && (
                          <div className="space-y-3 pt-2">
                            <h4 className="font-bold text-xs uppercase tracking-wider text-amber-400">
                              ⚠️ Vagas Descartadas com Requisitos de Core Tech (Possíveis Falsos Negativos):
                            </h4>
                            <div className="space-y-2">
                              {filterAuditData.potentialFalseNegatives.map((job: any, idx: number) => (
                                <div key={idx} className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 text-xs flex items-center justify-between gap-3">
                                  <div>
                                    <div className="font-bold text-white">{job.titulo}</div>
                                    <div className="text-[11px] text-slate-400">{job.empresa} · Status: <span className="text-amber-400">{job.status}</span></div>
                                  </div>
                                  {job.link && (
                                    <a href={job.link} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline font-mono text-[11px] shrink-0 flex items-center gap-1">
                                      <span>Ver Link</span>
                                      <ArrowUpRight className="w-3 h-3" />
                                    </a>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: FILTROS & PARÂMETROS */}
              {activeTab === 'filters' && (
                <div className="max-w-4xl space-y-6">
                  <div
                    className={`p-5 rounded-xl border space-y-6 ${
                      isWin95
                        ? 'win95-box-raised'
                        : themeMode === 'light'
                        ? 'bg-white border-2 border-slate-300 shadow-sm text-slate-900'
                        : 'bg-[#0b1220] border-2 border-slate-800 shadow-sm text-slate-100'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-300 dark:border-slate-800">
                      <div>
                        <h2 className="text-sm font-bold uppercase tracking-wider">
                          Parametrização dos Filtros de Execução
                        </h2>
                        <p className={`text-xs mt-0.5 ${isWin95 ? 'text-slate-600' : 'text-slate-400'}`}>
                          Configure a sensibilidade da IA, as palavras indesejadas e os termos de busca raspados.
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setDisqualifyKeywords(DEFAULT_DISQUALIFY_LIST);
                            setMinScore(85);
                            setSearchTerms(DEFAULT_SEARCH_TERMS_LIST);
                            setCandidateProfile(DEFAULT_CANDIDATE_PROFILE);
                            saveFiltersToStorage();
                          }}
                          className={`px-3 py-1.5 text-xs font-bold transition-all flex items-center gap-1 ${
                            isWin95
                              ? 'win95-btn text-black'
                              : 'border border-slate-700 hover:bg-slate-800 text-slate-300 rounded-lg'
                          }`}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restaurar Padrões</span>
                        </button>

                        <button
                          onClick={saveFiltersToStorage}
                          className={`px-4 py-1.5 text-xs font-bold transition-all ${
                            isWin95
                              ? 'win95-btn text-black'
                              : 'bg-blue-600 hover:bg-blue-500 text-white rounded-lg shadow-md'
                          }`}
                        >
                          Salvar Alterações
                        </button>
                      </div>
                    </div>

                    {/* Section A: Score Mínimo */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold uppercase tracking-wider">
                          1. Score Mínimo para Disparo no Telegram
                        </label>
                        <span
                          className={`font-mono text-sm font-black px-3 py-0.5 rounded ${
                            isWin95
                              ? 'win95-sunken bg-white text-black'
                              : 'text-blue-400 bg-blue-950/80 border-2 border-blue-600'
                          }`}
                        >
                          ≥ {minScore} / 100
                        </span>
                      </div>
                      <p className={`text-xs ${isWin95 ? 'text-slate-600' : 'text-slate-400'}`}>
                        Vagas com pontuação igual ou superior a <b>{minScore}</b> serão disparadas no bot do Telegram (@minhasvagastechbot).
                      </p>
                      <div className="pt-2 flex items-center gap-4">
                        <span className="text-xs font-mono font-bold">50</span>
                        <input
                          type="range"
                          min="50"
                          max="95"
                          step="5"
                          value={minScore}
                          onChange={(e) => setMinScore(Number(e.target.value))}
                          className="flex-1 accent-blue-500 cursor-pointer h-2 bg-slate-700 rounded-lg"
                        />
                        <span className="text-xs font-mono font-bold">95</span>
                      </div>
                    </div>

                    {/* Section B: Termos de Opt-Out */}
                    <div className="space-y-3 pt-4 border-t border-slate-300 dark:border-slate-800">
                      <div>
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold uppercase tracking-wider">
                            2. Palavras de Descarte Rápido (Opt-Out em Python)
                          </label>
                          <span className="text-xs font-mono font-bold">
                            {disqualifyKeywords.length} palavras bloqueadas
                          </span>
                        </div>
                        <p className={`text-xs mt-0.5 ${isWin95 ? 'text-slate-600' : 'text-slate-400'}`}>
                          Vagas contendo estes termos no título ou descrição são descartadas imediatamente, economizando cotas do Gemini.
                        </p>
                      </div>

                      <form onSubmit={handleAddKeyword} className="flex gap-2">
                        <input
                          type="text"
                          value={newKeywordInput}
                          onChange={(e) => setNewKeywordInput(e.target.value)}
                          placeholder="Adicionar termo para bloquear (ex: presencial, híbrido, suporte)..."
                          className={`flex-1 px-3 py-1.5 text-xs font-medium focus:outline-hidden ${
                            isWin95
                              ? 'win95-sunken'
                              : 'border-2 border-slate-700 bg-slate-900 text-white rounded-lg focus:border-blue-500'
                          }`}
                        />
                        <button
                          type="submit"
                          className={`px-3 py-1.5 text-xs font-bold transition-all flex items-center gap-1 shrink-0 ${
                            isWin95
                              ? 'win95-btn text-black'
                              : 'bg-slate-800 hover:bg-slate-700 text-white rounded-lg'
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Adicionar</span>
                        </button>
                      </form>

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {disqualifyKeywords.map((kw) => (
                          <span
                            key={kw}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded ${
                              isWin95
                                ? 'win95-btn text-black'
                                : 'bg-amber-950/80 text-amber-300 border border-amber-700'
                            }`}
                          >
                            <span>{kw}</span>
                            <button
                              onClick={() => handleRemoveKeyword(kw)}
                              className="hover:text-rose-500 font-bold"
                              title={`Remover "${kw}"`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Section C: Termos de Busca */}
                    <div className="space-y-3 pt-4 border-t border-slate-300 dark:border-slate-800">
                      <div>
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold uppercase tracking-wider">
                            3. Termos de Busca para Raspagem (LinkedIn &amp; Indeed)
                          </label>
                          <span className="text-xs font-mono font-bold">
                            {searchTerms.length} termos ativos
                          </span>
                        </div>
                        <p className={`text-xs mt-0.5 ${isWin95 ? 'text-slate-600' : 'text-slate-400'}`}>
                          Palavras-chave pesquisadas nos portais na localidade Remoto / Brasil.
                        </p>
                      </div>

                      <form onSubmit={handleAddSearchTerm} className="flex gap-2">
                        <input
                          type="text"
                          value={newSearchTermInput}
                          onChange={(e) => setNewSearchTermInput(e.target.value)}
                          placeholder="Adicionar cargo ou termo (ex: Tech Lead, LLM Engineer)..."
                          className={`flex-1 px-3 py-1.5 text-xs font-medium focus:outline-hidden ${
                            isWin95
                              ? 'win95-sunken'
                              : 'border-2 border-slate-700 bg-slate-900 text-white rounded-lg focus:border-blue-500'
                          }`}
                        />
                        <button
                          type="submit"
                          className={`px-3 py-1.5 text-xs font-bold transition-all flex items-center gap-1 shrink-0 ${
                            isWin95
                              ? 'win95-btn text-black'
                              : 'bg-slate-800 hover:bg-slate-700 text-white rounded-lg'
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Adicionar</span>
                        </button>
                      </form>

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {searchTerms.map((term) => (
                          <span
                            key={term}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded ${
                              isWin95
                                ? 'win95-btn text-black'
                                : 'bg-blue-950/80 text-blue-300 border border-blue-700'
                            }`}
                          >
                            <span>{term}</span>
                            <button
                              onClick={() => handleRemoveSearchTerm(term)}
                              className="hover:text-rose-500 font-bold"
                              title={`Remover "${term}"`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Section D: Perfil do Candidato */}
                    <div className="space-y-2 pt-4 border-t border-slate-300 dark:border-slate-800">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold uppercase tracking-wider">
                          4. Perfil Alvo Avaliado pelo Gemini 3.1 Flash Lite
                        </label>
                        <button
                          onClick={() => setCandidateProfile(DEFAULT_CANDIDATE_PROFILE)}
                          className="text-xs text-blue-500 font-bold hover:underline"
                        >
                          Restaurar Padrão
                        </button>
                      </div>
                      <p className={`text-xs ${isWin95 ? 'text-slate-600' : 'text-slate-400'}`}>
                        Diretrizes inseridas no System Instruction do Gemini para comparar os requisitos com suas habilidades.
                      </p>
                      <textarea
                        rows={5}
                        value={candidateProfile}
                        onChange={(e) => setCandidateProfile(e.target.value)}
                        className={`w-full px-3 py-2 text-xs font-mono leading-relaxed focus:outline-hidden ${
                          isWin95
                            ? 'win95-sunken'
                            : 'border-2 border-slate-700 bg-slate-900 text-white rounded-lg focus:border-blue-500'
                        }`}
                      />
                    </div>

                    {/* Section E: Modelo de IA & Gestão de Cotas Gratuitas */}
                    <div className="space-y-3 pt-4 border-t border-slate-300 dark:border-slate-800">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                          <span>5. Modelo de IA &amp; Gestão de Cotas Gratuitas</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-600">
                            Cota 100% Gratuita
                          </span>
                        </label>
                      </div>
                      <p className={`text-xs ${isWin95 ? 'text-slate-600' : 'text-slate-400'}`}>
                        O Google AI Studio oferece <b>1.500 requisições diárias gratuitas (RPD)</b> e <b>15 RPM</b> sem custo no Free Tier. Como o pré-filtro em Python já descarta a maioria das vagas antes de acionar a IA, uma varredura típica gasta menos de <b>1% da cota diária</b>.
                      </p>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                        <div
                          onClick={() => {
                            setSelectedAiModel('gemini-3.1-flash-lite');
                            playWin95Audio('click');
                          }}
                          className={`p-3 rounded-lg border-2 cursor-pointer transition-all ${
                            selectedAiModel === 'gemini-3.1-flash-lite'
                              ? isWin95
                                ? 'win95-box-sunken bg-white text-black'
                                : 'border-blue-500 bg-blue-950/40 text-white'
                              : isWin95
                              ? 'win95-box-raised bg-[#c0c0c0] text-black'
                              : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-bold text-xs">Gemini 3.1 Flash Lite</span>
                            <span className="text-[10px] font-mono font-bold text-emerald-400">Recomendado</span>
                          </div>
                          <p className="text-[11px] leading-relaxed opacity-80 mb-2">
                            Alta eficiência e menor consumo de cota gratuita com validação estrita via JSON Schema.
                          </p>
                          <div className="text-[10px] font-mono text-blue-400 font-bold">
                            Free Tier · Economia Máxima
                          </div>
                        </div>

                        <div
                          onClick={() => {
                            setSelectedAiModel('gemini-4-hydrogen');
                            playWin95Audio('click');
                          }}
                          className={`p-3 rounded-lg border-2 cursor-pointer transition-all ${
                            selectedAiModel === 'gemini-4-hydrogen'
                              ? isWin95
                                ? 'win95-box-sunken bg-white text-black'
                                : 'border-blue-500 bg-blue-950/40 text-white'
                              : isWin95
                              ? 'win95-box-raised bg-[#c0c0c0] text-black'
                              : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-bold text-xs">Gemini 4 Hydrogen</span>
                            <span className="text-[10px] font-mono font-bold text-purple-400">Raciocínio Padrão</span>
                          </div>
                          <p className="text-[11px] leading-relaxed opacity-80 mb-2">
                            Geração mais recente para análise semântica profunda e aderência arquitetural.
                          </p>
                          <div className="text-[10px] font-mono text-purple-400 font-bold">
                            Free Tier no AI Studio
                          </div>
                        </div>

                        <div
                          className={`p-3 rounded-lg border-2 transition-all ${
                            isWin95
                              ? 'win95-box-raised bg-[#c0c0c0] text-black'
                              : 'border-slate-800 bg-slate-900/60 text-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-bold text-xs">Groq (Llama 3.3 70B)</span>
                            <span className="text-[10px] font-mono font-bold text-amber-400">Alternativa Free</span>
                          </div>
                          <p className="text-[11px] leading-relaxed opacity-80 mb-2">
                            Inferência ultra rápida em hardware LPU (&gt;250 tok/s) com chave gratuita em console.groq.com.
                          </p>
                          <div className="text-[10px] font-mono text-amber-400 font-bold">
                            Free: 30 RPM
                          </div>
                        </div>
                      </div>

                      {/* Alternatives Info Box */}
                      <div className={`p-3 rounded-lg text-xs leading-relaxed ${
                        isWin95 ? 'win95-sunken bg-white text-black' : 'bg-slate-900 border border-slate-800 text-slate-300'
                      }`}>
                        <div className={`font-bold flex items-center gap-1.5 mb-1 ${isWin95 ? 'text-black' : 'text-slate-100'}`}>
                          <span>💡</span>
                          <span>Alternativas com Custo Zero Adicionais:</span>
                        </div>
                        <ul className="list-disc list-inside space-y-1 opacity-90 text-[11px]">
                          <li>
                            <b>Groq Cloud (Llama 3.3 70B Versatile):</b> Oferece plano gratuito com inferência ultra rápida via LPUs (&gt;250 tokens/s) em <code>console.groq.com</code>.
                          </li>
                          <li>
                            <b>Ollama Local:</b> Permite rodar modelos open-source (como <code>qwen2.5:7b</code> ou <code>llama3.2</code>) diretamente no seu computador sem depender de nenhuma chave de API na nuvem e com custo $0 perpétuo.
                          </li>
                        </ul>
                      </div>
                    </div>

                    {/* Save Button */}
                    <div className="pt-3 flex justify-end">
                      <button
                        onClick={saveFiltersToStorage}
                        className={`px-5 py-2 text-xs font-bold transition-all shadow-md ${
                          isWin95
                            ? 'win95-btn text-black'
                            : 'bg-blue-600 hover:bg-blue-500 text-white rounded-lg'
                        }`}
                      >
                        Salvar Parâmetros
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: SANDBOX GEMINI */}
              {activeTab === 'sandbox' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Form Input */}
                  <div
                    className={`lg:col-span-7 p-5 rounded-xl border space-y-4 ${
                      isWin95
                        ? 'win95-box-raised'
                        : themeMode === 'light'
                        ? 'bg-white border-2 border-slate-300 shadow-sm text-slate-900'
                        : 'bg-[#0b1220] border-2 border-slate-800 shadow-sm text-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between pb-3 border-b border-slate-300 dark:border-slate-800">
                      <div>
                        <h2 className="text-sm font-bold uppercase tracking-wider">
                          Testar Avaliação Avulsa de Vaga
                        </h2>
                        <p className={`text-xs mt-0.5 ${isWin95 ? 'text-slate-600' : 'text-slate-400'}`}>
                          Submeta qualquer vaga real para verificar a nota e justificativa com o Gemini 3.1 Flash Lite.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={selectedAiModel}
                          onChange={(e) => {
                            setSelectedAiModel(e.target.value);
                            localStorage.setItem('ai_job_model', e.target.value);
                            playWin95Audio('click');
                          }}
                          className={`text-xs font-mono font-bold px-2 py-1 rounded cursor-pointer ${
                            isWin95
                              ? 'win95-sunken bg-white text-black'
                              : 'bg-blue-950/90 text-blue-300 border-2 border-blue-700'
                          }`}
                        >
                          <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite (Padrão · Economia de Cota)</option>
                          <option value="gemini-4-hydrogen">gemini-4-hydrogen (Raciocínio Padrão · Free Tier)</option>
                        </select>
                      </div>
                    </div>

                    {/* Real Job Quick Loader */}
                    <div className="p-3 rounded-lg border border-blue-500/30 bg-blue-950/20">
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-bold text-blue-400 flex items-center gap-1.5">
                          <Briefcase className="w-3.5 h-3.5" />
                          <span>Carregar Vaga do Histórico Real ({seenJobs.length} vagas salvas)</span>
                        </label>
                        <span className="text-[11px] text-slate-400 font-mono">1 clique para testar</span>
                      </div>
                      <select
                        onChange={(e) => {
                          const selectedId = e.target.value;
                          if (!selectedId) return;
                          const found = seenJobs.find((j) => j.id === selectedId);
                          if (found) {
                            setSandboxJob({
                              titulo: found.titulo,
                              empresa: found.empresa,
                              portal: found.portal || (found.link?.includes('indeed') ? 'Indeed' : 'LinkedIn'),
                              link: found.link,
                              descricao: found.descricao || `Vaga para ${found.titulo} na empresa ${found.empresa}.
Requisitos observados: Atuação em desenvolvimento de software Full Stack e Inteligência Artificial, desenvolvimento em Python 3.11+, TypeScript, Node.js e orquestração de microsserviços.
Modelo: 100% Remoto no Brasil (contratação PJ / CLT).`,
                            });
                            setSandboxEvaluation(null);
                            playWin95Audio('click');
                          }
                        }}
                        className={`w-full px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                          isWin95
                            ? 'win95-sunken bg-white text-black'
                            : 'bg-slate-900 border-2 border-slate-700 text-slate-200 rounded-lg focus:border-blue-500'
                        }`}
                        defaultValue=""
                      >
                        <option value="" disabled>-- Selecione uma vaga real de seen_jobs.json --</option>
                        {seenJobs.map((j, idx) => (
                          <option key={j.id || idx} value={j.id}>
                            {j.empresa || 'Empresa'} · {j.titulo} ({j.aprovado ? `Aprovada ${j.score || 88}pts` : 'Filtrada/Reprovada'})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold mb-1">
                          Título da Vaga
                        </label>
                        <input
                          type="text"
                          value={sandboxJob.titulo}
                          onChange={(e) => setSandboxJob({ ...sandboxJob, titulo: e.target.value })}
                          className={`w-full px-3 py-2 text-xs font-medium focus:outline-hidden ${
                            isWin95
                              ? 'win95-sunken'
                              : 'border-2 border-slate-700 bg-slate-900 text-white rounded-lg focus:border-blue-500'
                          }`}
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold mb-1">
                          Empresa &amp; Portal
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={sandboxJob.empresa}
                            onChange={(e) => setSandboxJob({ ...sandboxJob, empresa: e.target.value })}
                            className={`w-2/3 px-3 py-2 text-xs font-medium focus:outline-hidden ${
                              isWin95
                                ? 'win95-sunken'
                                : 'border-2 border-slate-700 bg-slate-900 text-white rounded-lg focus:border-blue-500'
                            }`}
                          />
                          <select
                            value={sandboxJob.portal}
                            onChange={(e) => setSandboxJob({ ...sandboxJob, portal: e.target.value })}
                            className={`w-1/3 px-2 py-2 text-xs font-bold ${
                              isWin95
                                ? 'win95-btn'
                                : 'border-2 border-slate-700 bg-slate-900 text-white rounded-lg'
                            }`}
                          >
                            <option value="LinkedIn">LinkedIn</option>
                            <option value="Indeed">Indeed</option>
                            <option value="Outro">Outro</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-bold">
                          Link da Vaga (URL Canônica)
                        </label>
                        <span className="text-[11px] opacity-70 font-mono font-bold">10 dígitos</span>
                      </div>
                      <input
                        type="text"
                        value={sandboxJob.link}
                        onChange={(e) => setSandboxJob({ ...sandboxJob, link: e.target.value })}
                        className={`w-full px-3 py-2 text-xs font-mono focus:outline-hidden ${
                          isWin95
                            ? 'win95-sunken'
                            : 'border-2 border-slate-700 bg-slate-900 text-white rounded-lg focus:border-blue-500'
                        }`}
                        placeholder="https://www.linkedin.com/jobs/view/4482541880/"
                      />
                      <p className={`text-[11px] mt-1 ${isWin95 ? 'text-slate-600' : 'text-slate-400'}`}>
                        💡 Padrão oficial: <code className="font-bold text-blue-500">https://www.linkedin.com/jobs/view/4482541880/</code>
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-bold mb-1">
                        Descrição da Vaga
                      </label>
                      <textarea
                        rows={7}
                        value={sandboxJob.descricao}
                        onChange={(e) => setSandboxJob({ ...sandboxJob, descricao: e.target.value })}
                        className={`w-full px-3 py-2 text-xs font-mono leading-relaxed focus:outline-hidden ${
                          isWin95
                            ? 'win95-sunken'
                            : 'border-2 border-slate-700 bg-slate-900 text-white rounded-lg focus:border-blue-500'
                        }`}
                      />
                    </div>

                    <button
                      onClick={handleEvaluateSandbox}
                      disabled={evaluatingSandbox}
                      className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold transition-all shadow-md disabled:opacity-50 ${
                        isWin95
                          ? 'win95-btn text-black'
                          : 'bg-blue-600 hover:bg-blue-500 text-white rounded-lg'
                      }`}
                    >
                      {evaluatingSandbox ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Consultando Gemini 3.1 Flash Lite...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Avaliar Vaga com Gemini</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Evaluation Result View */}
                  <div
                    className={`lg:col-span-5 p-5 rounded-xl border space-y-4 ${
                      isWin95
                        ? 'win95-box-raised'
                        : themeMode === 'light'
                        ? 'bg-white border-2 border-slate-300 shadow-sm text-slate-900'
                        : 'bg-[#0b1220] border-2 border-slate-800 shadow-sm text-slate-100'
                    }`}
                  >
                    <h3 className="text-sm font-bold uppercase tracking-wider pb-3 border-b border-slate-300 dark:border-slate-800">
                      Resultado da Análise
                    </h3>

                    {sandboxError && (
                      <div className="p-3 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-400 text-xs font-medium flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{sandboxError}</span>
                      </div>
                    )}

                    {!sandboxEvaluation ? (
                      <div className="py-12 text-center text-slate-400 text-xs font-medium">
                        Preencha os dados e clique em "Avaliar Vaga com Gemini" para inspecionar a resposta da IA.
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div
                          className={`flex items-center justify-between p-3 rounded-lg border ${
                            isWin95
                              ? 'win95-sunken bg-white text-black'
                              : 'bg-slate-900/90 border-2 border-slate-700'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-bold opacity-70">Decisão da IA</div>
                            <div className="text-sm font-black mt-0.5">
                              {sandboxEvaluation.aprovado ? (
                                <span className="text-emerald-500 flex items-center gap-1">
                                  <CheckCircle2 className="w-4 h-4" /> Aprovada para Envio
                                </span>
                              ) : (
                                <span className="text-rose-500 flex items-center gap-1">
                                  <XCircle className="w-4 h-4" /> Reprovada (&lt; {minScore})
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="text-right">
                            <div className="text-xs font-bold opacity-70">Score</div>
                            <div className="text-2xl font-black font-mono text-emerald-500 tabular-nums">
                              {sandboxEvaluation.score} / 100
                            </div>
                          </div>
                        </div>

                        <div>
                          <div className="text-xs font-bold mb-1 opacity-90">
                            Resumo Técnico:
                          </div>
                          <p
                            className={`text-xs leading-relaxed p-3 rounded-lg border ${
                              isWin95
                                ? 'win95-sunken bg-white text-black'
                                : 'bg-slate-900 border-2 border-slate-800 text-slate-200'
                            }`}
                          >
                            {sandboxEvaluation.resumo_motivo}
                          </p>
                        </div>

                        {sandboxEvaluation.pontos_fortes?.length > 0 && (
                          <div>
                            <div className="text-xs font-bold text-emerald-500 mb-1">
                              Pontos Fortes:
                            </div>
                            <ul className="text-xs text-emerald-600 dark:text-emerald-400 space-y-1 font-medium">
                              {sandboxEvaluation.pontos_fortes.map((p, i) => (
                                <li key={i}>• {p}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {sandboxEvaluation.pontos_atencao?.length > 0 && (
                          <div>
                            <div className="text-xs font-bold text-amber-500 mb-1">
                              Pontos de Atenção:
                            </div>
                            <ul className="text-xs text-amber-600 dark:text-amber-300 space-y-1 font-medium">
                              {sandboxEvaluation.pontos_atencao.map((p, i) => (
                                <li key={i}>• {p}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Telegram Direct Test for Evaluated Job */}
                        <div className="pt-3.5 mt-3.5 border-t border-slate-700/60 flex items-center justify-between gap-3">
                          <div className="text-[11px] text-slate-400">
                            Disparar alerta oficial no Telegram para validação
                          </div>
                          <button
                            onClick={() => handleTestTelegramNotification(sandboxJob, sandboxEvaluation)}
                            disabled={telegramSending}
                            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 shadow-md cursor-pointer ${
                              isWin95
                                ? 'win95-btn text-black'
                                : 'bg-emerald-600 hover:bg-emerald-500 text-white active:scale-98'
                            }`}
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>{telegramSending ? 'Enviando...' : 'Enviar para o Telegram'}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 5: TELEGRAM BOT */}
              {activeTab === 'telegram' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div
                    className={`lg:col-span-6 p-5 rounded-xl border space-y-4 ${
                      isWin95
                        ? 'win95-box-raised'
                        : themeMode === 'light'
                        ? 'bg-white border-2 border-slate-300 shadow-sm text-slate-900'
                        : 'bg-[#0b1220] border-2 border-slate-800 shadow-sm text-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2 pb-3 border-b border-slate-300 dark:border-slate-800">
                      <MessageSquare className="w-4 h-4 text-blue-500" />
                      <h3 className="text-sm font-bold uppercase tracking-wider">
                        Credenciais do Bot do Telegram
                      </h3>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold mb-1">
                          Token do Bot (HTTP API)
                        </label>
                        <input
                          type="text"
                          value={telegramToken}
                          onChange={(e) => setTelegramToken(e.target.value)}
                          className={`w-full px-3 py-2 text-xs font-mono focus:outline-hidden ${
                            isWin95
                              ? 'win95-sunken'
                              : 'border-2 border-slate-700 bg-slate-900 text-white rounded-lg focus:border-blue-500'
                          }`}
                        />
                        <span className="text-[11px] opacity-70 font-bold">Bot: @minhasvagastechbot</span>
                      </div>

                      <div>
                        <label className="block text-xs font-bold mb-1">
                          Chat ID do Destinatário
                        </label>
                        <input
                          type="text"
                          value={telegramChatId}
                          onChange={(e) => setTelegramChatId(e.target.value)}
                          className={`w-full px-3 py-2 text-xs font-mono focus:outline-hidden ${
                            isWin95
                              ? 'win95-sunken'
                              : 'border-2 border-slate-700 bg-slate-900 text-white rounded-lg focus:border-blue-500'
                          }`}
                        />
                        <span className="text-[11px] opacity-70 font-bold">Seu Chat ID: 939664615</span>
                      </div>

                      <div className="pt-2">
                        <button
                          onClick={handleTestTelegramNotification}
                          disabled={telegramSending}
                          className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold transition-all shadow-md disabled:opacity-50 ${
                            isWin95
                              ? 'win95-btn text-black'
                              : 'bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg'
                          }`}
                        >
                          <Send className={`w-3.5 h-3.5 ${telegramSending ? 'animate-bounce' : ''}`} />
                          <span>{telegramSending ? 'Disparando mensagem...' : 'Enviar Alerta de Teste Agora no Telegram'}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Telegram Preview */}
                  <div
                    className={`lg:col-span-6 p-5 rounded-xl border space-y-3 ${
                      isWin95
                        ? 'win95-box-raised'
                        : themeMode === 'light'
                        ? 'bg-slate-100 border-2 border-slate-300 shadow-sm text-slate-900'
                        : 'bg-[#090e1b] border-2 border-slate-800 shadow-sm text-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2 pb-2 border-b border-slate-300 dark:border-slate-800 text-xs font-bold">
                      <BellRing className="w-3.5 h-3.5 text-blue-500" />
                      <span>Pré-visualização do Formato de Notificação</span>
                    </div>

                    <div
                      className={`p-4 rounded-xl text-xs space-y-2 border ${
                        isWin95
                          ? 'win95-sunken bg-white text-black'
                          : 'bg-slate-900/90 border-2 border-slate-700 text-slate-100'
                      }`}
                    >
                      <div className="font-bold text-blue-500">
                        🚀 EXCELENTE | NOVA OPORTUNIDADE
                      </div>
                      <div>
                        💼 <b>Senior Full Stack &amp; AI Engineer (Python / LlamaIndex / React)</b>
                      </div>
                      <div className="opacity-70">
                        🏢 <b>Empresa:</b> NeuralFlow Labs (<i>LinkedIn</i>)
                      </div>
                      <div>
                        ⭐ <b>Score IA:</b>{' '}
                        <span className="bg-emerald-950 text-emerald-400 border border-emerald-600 px-2 py-0.5 rounded font-mono font-bold">
                          95/100
                        </span>
                      </div>

                      <div className="pt-2 text-[11px] leading-relaxed border-t border-slate-300 dark:border-slate-800">
                        <b>Resumo da Avaliação:</b>
                        <p className="mt-0.5">
                          Excelente alinhamento com o perfil de Full Stack e Engenheiro de IA (Python, Docker, RAG). 100% Remota.
                        </p>
                      </div>

                      <div className="pt-1 text-[11px] text-emerald-500">
                        <b>Pontos Fortes:</b>
                        <div>• Domínio em Python e Docker</div>
                        <div>• LlamaIndex, RAG e Vector DBs</div>
                        <div>• Atuação 100% Remota</div>
                      </div>

                      <div className="pt-2 text-blue-500 font-medium text-[11px] space-y-1">
                        <div className="underline font-bold flex items-center gap-1">
                          🔗 Clique aqui para ver a vaga e se candidatar
                        </div>
                        <div className="font-mono text-[10px] opacity-70 break-all">
                          https://www.linkedin.com/jobs/view/4482541880/
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 6: SCRIPTS & CI/CD */}
              {activeTab === 'code' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* File List */}
                  <div
                    className={`lg:col-span-4 p-4 rounded-xl border space-y-3 ${
                      isWin95
                        ? 'win95-box-raised'
                        : themeMode === 'light'
                        ? 'bg-white border-2 border-slate-300 shadow-sm text-slate-900'
                        : 'bg-[#0b1220] border-2 border-slate-800 shadow-sm text-slate-100'
                    }`}
                  >
                    <h3 className="text-xs font-bold uppercase tracking-wider pb-2 border-b border-slate-300 dark:border-slate-800">
                      Arquivos do Sistema
                    </h3>

                    <div className="space-y-1">
                      {Object.keys(pythonFiles).length === 0 ? (
                        <div className="text-xs opacity-60 py-4 font-mono">Carregando arquivos...</div>
                      ) : (
                        Object.keys(pythonFiles).map((filename) => (
                          <button
                            key={filename}
                            onClick={() => {
                              setSelectedFile(filename);
                              playWin95Audio('click');
                            }}
                            className={`w-full text-left px-3 py-2 text-xs rounded transition-colors flex items-center justify-between font-mono ${
                              selectedFile === filename
                                ? isWin95
                                  ? 'win95-btn win95-btn-active bg-[#dfdfdf] text-[#000080] font-bold'
                                  : 'bg-blue-600 text-white font-bold'
                                : isWin95
                                ? 'win95-btn text-black'
                                : 'text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            <span className="truncate">{filename}</span>
                            {selectedFile === filename && <ChevronRight className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Code Viewer */}
                  <div
                    className={`lg:col-span-8 p-4 rounded-xl border flex flex-col h-[600px] ${
                      isWin95
                        ? 'win95-box-raised'
                        : 'bg-[#050914] border-2 border-slate-800 shadow-lg text-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
                      <div className="flex items-center gap-2">
                        <Code2 className="w-4 h-4 text-blue-400" />
                        <span className="font-mono text-xs font-bold">
                          {selectedFile}
                        </span>
                      </div>

                      <button
                        onClick={() => copyToClipboard(pythonFiles[selectedFile] || '')}
                        className={`px-3 py-1 text-xs font-bold transition-all flex items-center gap-1.5 ${
                          isWin95
                            ? 'win95-btn text-black'
                            : 'bg-slate-800 hover:bg-slate-700 text-white rounded'
                        }`}
                      >
                        {copiedFile ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span className="text-emerald-400">Copiado!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copiar Código</span>
                          </>
                        )}
                      </button>
                    </div>

                    <pre
                      className={`font-mono text-xs overflow-y-auto flex-1 leading-relaxed p-3 rounded ${
                        isWin95
                          ? 'win95-sunken bg-white text-black'
                          : 'bg-black/95 text-slate-200 border border-slate-800'
                      }`}
                    >
                      <code>{pythonFiles[selectedFile] || '// Selecione um arquivo para visualizar'}</code>
                    </pre>
                  </div>
                </div>
              )}
            </main>
          )}
        </div>
      </div>

      {/* WINDOWS 95 RETRO TASKBAR AT BOTTOM */}
      {isWin95 && (
        <footer className="fixed bottom-0 left-0 right-0 h-10 win95-box-raised flex items-center justify-between px-1.5 z-50 select-none text-xs border-t-2 border-white">
          {/* Start Button & Active Tasks */}
          <div className="relative flex items-center gap-2">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setStartMenuOpen(!startMenuOpen);
                playWin95Audio('click');
              }}
              className={`win95-btn px-2.5 py-1 flex items-center gap-1.5 font-black text-xs ${
                startMenuOpen ? 'win95-btn-active bg-[#dfdfdf]' : ''
              }`}
            >
              <span className="text-base leading-none">🪟</span>
              <span>Iniciar</span>
            </button>

            {/* Taskbar Button for Active Window */}
            <button
              onClick={() => {
                setWindowState(windowState === 'minimized' ? 'normal' : 'minimized');
                playWin95Audio('click');
              }}
              className={`win95-btn px-3 py-1 flex items-center gap-1.5 font-bold text-xs max-w-[220px] truncate ${
                windowState !== 'minimized' ? 'win95-btn-active bg-[#dfdfdf] text-[#000080]' : 'opacity-80'
              }`}
            >
              <span>⚡</span>
              <span className="truncate">{tabTitles[activeTab]}</span>
            </button>
          </div>

          {/* Authentic Win95 Start Menu Flyout */}
          {startMenuOpen && (
            <>
              {/* Invisible click-outside catcher - zero visual disturbance */}
              <div
                className="fixed inset-0 z-40 bg-transparent"
                onClick={() => setStartMenuOpen(false)}
              />
              <div
                className="absolute bottom-10 left-1 w-64 win95-window flex shadow-2xl z-50 p-1"
                onClick={() => setStartMenuOpen(false)}
              >
              {/* Left Vertical Blue Banner */}
              <div className="w-8 bg-gradient-to-t from-[#000080] via-[#1084d0] to-[#000080] text-white flex items-end justify-center py-3 font-bold select-none">
                <span className="-rotate-90 text-sm tracking-widest whitespace-nowrap font-mono">
                  JOB HUNTER 95
                </span>
              </div>

              {/* Start Menu List */}
              <div className="flex-1 py-1 px-1 space-y-0.5 text-xs font-sans">
                <button
                  onClick={() => {
                    handleRunSimulation();
                    setWindowState('normal');
                  }}
                  className="w-full text-left px-2.5 py-1.5 hover:bg-[#000080] hover:text-white flex items-center gap-2 font-bold"
                >
                  <span>▶</span>
                  <span>Executar Pipeline</span>
                </button>

                <div className="border-t border-[#808080] my-1" />

                <button
                  onClick={() => {
                    setActiveTab('monitor');
                    setWindowState('normal');
                    playWin95Audio('click');
                  }}
                  className="w-full text-left px-2.5 py-1 hover:bg-[#000080] hover:text-white flex items-center gap-2"
                >
                  <span>⚡</span>
                  <span>Execução &amp; Monitor</span>
                </button>
                <button
                  onClick={() => {
                    setActiveTab('history');
                    setWindowState('normal');
                    playWin95Audio('click');
                  }}
                  className="w-full text-left px-2.5 py-1 hover:bg-[#000080] hover:text-white flex items-center gap-2"
                >
                  <span>📋</span>
                  <span>Vagas ({seenJobs.length})</span>
                </button>
                <button
                  onClick={() => {
                    setActiveTab('metrics');
                    setWindowState('normal');
                    playWin95Audio('click');
                  }}
                  className="w-full text-left px-2.5 py-1 hover:bg-[#000080] hover:text-white flex items-center gap-2"
                >
                  <span>📊</span>
                  <span>Auditoria &amp; Funil</span>
                </button>
                <button
                  onClick={() => {
                    setActiveTab('filters');
                    setWindowState('normal');
                    playWin95Audio('click');
                  }}
                  className="w-full text-left px-2.5 py-1 hover:bg-[#000080] hover:text-white flex items-center gap-2"
                >
                  <span>🎯</span>
                  <span>Filtros &amp; Critérios</span>
                </button>
                <button
                  onClick={() => {
                    setActiveTab('sandbox');
                    setWindowState('normal');
                    playWin95Audio('click');
                  }}
                  className="w-full text-left px-2.5 py-1 hover:bg-[#000080] hover:text-white flex items-center gap-2"
                >
                  <span>🧪</span>
                  <span>Sandbox Gemini</span>
                </button>
                <button
                  onClick={() => {
                    setActiveTab('telegram');
                    setWindowState('normal');
                    playWin95Audio('click');
                  }}
                  className="w-full text-left px-2.5 py-1 hover:bg-[#000080] hover:text-white flex items-center gap-2"
                >
                  <span>✈️</span>
                  <span>Telegram Bot</span>
                </button>
                <button
                  onClick={() => {
                    setActiveTab('code');
                    setWindowState('normal');
                    playWin95Audio('click');
                  }}
                  className="w-full text-left px-2.5 py-1 hover:bg-[#000080] hover:text-white flex items-center gap-2"
                >
                  <span>📦</span>
                  <span>Scripts Python</span>
                </button>

                <div className="border-t border-[#808080] my-1" />

                <div className="px-2 py-0.5 text-[10px] text-slate-600 font-bold uppercase">
                  Temas
                </div>
                <button
                  onClick={() => setThemeMode('dark')}
                  className="w-full text-left px-2.5 py-1 hover:bg-[#000080] hover:text-white flex items-center gap-2"
                >
                  <span>🌙</span>
                  <span>Modo Escuro (Alto Contraste)</span>
                </button>
                <button
                  onClick={() => setThemeMode('light')}
                  className="w-full text-left px-2.5 py-1 hover:bg-[#000080] hover:text-white flex items-center gap-2"
                >
                  <span>☀️</span>
                  <span>Modo Claro (Alto Contraste)</span>
                </button>

                <div className="border-t border-[#808080] my-1" />

                <button
                  onClick={() => {
                    setAboutModalOpen(true);
                    playWin95Audio('chord');
                  }}
                  className="w-full text-left px-2.5 py-1 hover:bg-[#000080] hover:text-white flex items-center gap-2 font-bold"
                >
                  <span>🪟</span>
                  <span>Sobre o Windows 95...</span>
                </button>

                <button
                  onClick={() => {
                    setRecycleModalOpen(true);
                    playWin95Audio('recycle');
                  }}
                  className="w-full text-left px-2.5 py-1 hover:bg-[#000080] hover:text-white flex items-center gap-2 text-rose-700 font-bold"
                >
                  <span>🗑️</span>
                  <span>Esvaziar Lixeira...</span>
                </button>
              </div>
            </div>
          </>
        )}

          {/* System Tray (Bandeja do Sistema) */}
          <div className="win95-sunken px-2 py-1 flex items-center gap-2.5 text-xs font-mono font-bold bg-[#c0c0c0]">
            <button
              onClick={() => {
                setSoundEnabled(!soundEnabled);
                playWin95Audio('click');
              }}
              className="hover:scale-110 cursor-pointer"
              title={soundEnabled ? 'Som Ativo (Clique para silenciar)' : 'Som Mudo (Clique para ativar)'}
            >
              {soundEnabled ? '🔊' : '🔇'}
            </button>
            <button
              onClick={() => {
                setCrtEnabled(!crtEnabled);
                playWin95Audio('click');
              }}
              className="hover:scale-110 cursor-pointer text-sm"
              title="Alternar Scanlines CRT"
            >
              📺
            </button>
            <span title="Bot Telegram Online">🤖</span>
            <div className="border-l border-[#808080] h-3 mx-0.5" />
            <Clock className="w-3 h-3 text-slate-700" />
            <span>{systemTime}</span>
          </div>
        </footer>
      )}

      {/* CLASSIC WINDOWS 95 ABOUT MODAL */}
      {isWin95 && aboutModalOpen && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="win95-window w-full max-w-md p-1 shadow-2xl">
            <div className="win95-titlebar flex items-center justify-between text-xs select-none">
              <span className="font-bold">Sobre o AI Job Hunter 95</span>
              <button
                onClick={() => setAboutModalOpen(false)}
                className="win95-titlebar-btn w-4 h-4 text-[10px]"
              >
                ✕
              </button>
            </div>

            <div className="p-4 space-y-4 text-xs font-sans text-black">
              <div className="flex items-start gap-4">
                <div className="text-4xl">🪟</div>
                <div>
                  <h4 className="font-bold text-sm">Microsoft Windows 95</h4>
                  <div className="text-[11px] text-slate-700 mt-0.5">
                    AI Job Hunter Pro Edition (Build 950 - Gemini 3.1 Flash Lite)
                  </div>
                  <div className="text-[11px] text-slate-600 mt-1">
                    Copyright © 1995-2026 AI Automation Corporation
                  </div>
                </div>
              </div>

              <div className="win95-sunken p-2.5 bg-white space-y-1 font-mono text-[11px]">
                <div><b>Candidato:</b> Felipe Teixeira</div>
                <div><b>Telegram:</b> @minhasvagastechbot</div>
                <div><b>Chat ID:</b> {telegramChatId}</div>
                <div><b>Model:</b> Google Gemini 3.1 Flash Lite API</div>
                <div><b>Memória Convencional:</b> 640 KB Livre</div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={() => {
                    setAboutModalOpen(false);
                    playWin95Audio('click');
                  }}
                  className="win95-btn px-6 py-1 font-bold text-xs"
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM RECYCLE / CLEAR HISTORY MODAL (All Themes) */}
      {recycleModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          {isWin95 ? (
            <div className="win95-window w-full max-w-sm p-1 shadow-2xl">
              <div className="win95-titlebar flex items-center justify-between text-xs select-none">
                <span className="font-bold">Confirmar Exclusão de Histórico</span>
                <button
                  onClick={() => setRecycleModalOpen(false)}
                  className="win95-titlebar-btn w-4 h-4 text-[10px]"
                >
                  ✕
                </button>
              </div>

              <div className="p-4 space-y-4 text-xs font-sans text-black">
                <div className="flex items-start gap-3">
                  <div className="text-3xl">🗑️</div>
                  <div>
                    <p className="font-bold">
                      Tem certeza de que deseja esvaziar o histórico de vagas vistas (seen_jobs.json)?
                    </p>
                    <p className="text-[11px] text-slate-600 mt-1">
                      Todas as {seenJobs.length} vagas registradas serão apagadas e o robô voltará a reconhecê-las como inéditas.
                    </p>
                  </div>
                </div>

                {historyError && (
                  <div className="p-2 bg-rose-100 border border-rose-400 text-rose-800 text-[11px] font-medium">
                    {historyError}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    onClick={handleClearHistory}
                    className="win95-btn px-4 py-1 font-bold text-xs"
                  >
                    Sim
                  </button>
                  <button
                    onClick={() => {
                      setRecycleModalOpen(false);
                      playWin95Audio('click');
                    }}
                    className="win95-btn px-4 py-1 font-bold text-xs"
                  >
                    Não
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div
              className={`w-full max-w-md rounded-xl border-2 p-5 shadow-2xl space-y-4 ${
                themeMode === 'light'
                  ? 'bg-white border-slate-300 text-slate-900'
                  : 'bg-[#0b1220] border-slate-700 text-slate-100'
              }`}
            >
              <div className="flex items-center justify-between border-b pb-3 border-slate-700/40">
                <div className="flex items-center gap-2 text-sm font-bold text-rose-400">
                  <Trash2 className="w-4 h-4" />
                  <span>Confirmar Exclusão de Histórico</span>
                </div>
                <button
                  onClick={() => setRecycleModalOpen(false)}
                  className="p-1 rounded-lg hover:bg-slate-800/40 text-slate-400 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-1.5 text-xs">
                <p className="font-semibold">
                  Tem certeza de que deseja esvaziar o histórico de vagas vistas (seen_jobs.json)?
                </p>
                <p className="text-slate-400">
                  Todas as {seenJobs.length} vagas registradas serão apagadas e o robô voltará a reconhecê-las como inéditas.
                </p>
              </div>
              {historyError && (
                <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-400 text-xs">
                  {historyError}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setRecycleModalOpen(false)}
                  className="px-4 py-1.5 text-xs font-bold rounded-lg border border-slate-600/50 hover:bg-slate-800/40 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleClearHistory}
                  className="px-4 py-1.5 text-xs font-bold rounded-lg bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
                >
                  Esvaziar Histórico
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* CONFIRM RESET METRICS MODAL (All Themes) */}
      {resetMetricsModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div
            className={`w-full max-w-md p-5 space-y-4 shadow-2xl ${
              isWin95
                ? 'win95-window text-black font-sans'
                : themeMode === 'light'
                ? 'bg-white border-2 border-slate-300 rounded-xl text-slate-900'
                : 'bg-[#0b1220] border-2 border-slate-700 rounded-xl text-slate-100'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-blue-400" />
                Restaurar Métricas de Referência
              </span>
              <button
                onClick={() => setResetMetricsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs opacity-85">
              Deseja recarregar as métricas com o registro de referência de 141 vagas?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setResetMetricsModalOpen(false)}
                className={isWin95 ? 'win95-btn px-4 py-1 text-xs font-bold' : 'px-4 py-1.5 text-xs font-bold rounded-lg border border-slate-600/50 hover:bg-slate-800/40 cursor-pointer'}
              >
                Cancelar
              </button>
              <button
                onClick={executeResetMetrics}
                className={isWin95 ? 'win95-btn px-4 py-1 text-xs font-bold' : 'px-4 py-1.5 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-500 text-white cursor-pointer'}
              >
                Restaurar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
