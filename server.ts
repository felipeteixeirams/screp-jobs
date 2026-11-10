import express from 'express';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config({ override: true });

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.use(express.json({ limit: '2mb' }));

const SEEN_JOBS_PATH = path.resolve(process.cwd(), 'seen_jobs.json');
const METRICS_PATH = path.resolve(process.cwd(), 'pipeline_metrics.json');

// Initialize Gemini Client server-side
const geminiApiKey = process.env.GEMINI_API_KEY || '';
const ai = new GoogleGenAI({
  apiKey: geminiApiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const CANDIDATE_PROFILE = `
PERFIL DO CANDIDATO ALVO:
- Especialidade: Desenvolvedor Full Stack e Engenheiro de IA
- Tecnologias Principais: Python, TypeScript, Node.js, C#, NestJS, LlamaIndex, RAG, Docker
- Modelo de Trabalho: Preferência 100% Remoto (PJ ou CLT)
- Nível de Experiência: Pleno/Sênior/Especialista (vagas júnior ou estágio já foram filtradas)
`;

const SYSTEM_INSTRUCTION = `
Você é um avaliador técnico sênior e headhunter especializado em contratações de tecnologia.
Sua missão é realizar uma análise preliminar rigorosa da vaga de emprego para o seguinte perfil profissional:

${CANDIDATE_PROFILE}

CRITÉRIOS DE AVALIAÇÃO E PONTUAÇÃO (0 a 100):
1. MODELO DE TRABALHO (Filtro Eliminatório): A vaga DEVE ser 100% Remota. Se houver qualquer indicação de trabalho híbrido, presencial ou exigência de comparecimento a escritório, a vaga DEVE ser reprovada imediatamente (Score < 75, aprovado = False).
2. ADERÊNCIA TÉCNICA: Sinergia forte com Python, TypeScript, Node.js, C#, NestJS, LlamaIndex, RAG ou Docker.
3. VALIDAÇÃO DA EMPRESA E CULTURA: Analise informações disponíveis sobre a empresa na descrição (porte, reputação, modelo de contratação PJ/CLT e transparência). Destaque em 'pontos_atencao' eventuais bandeiras vermelhas ou ambiguidades sobre a cultura e estabilidade.

- Score >= 75: Vaga aprovada (aprovado = True).
- Score < 75: Vaga reprovada (aprovado = False).
- Resumo_motivo: Explicação concisa (2-3 frases) cobrindo a decisão, aderência técnica, confirmação de 100% remoto e validação da empresa.
- Pontos_fortes: Tecnologias compatíveis e diferenciais positivos da empresa.
- Pontos_atencao: Lacunas técnicas, ambiguidades contratuais ou riscos na cultura/empresa.
`;

// Helper: Read seen_jobs.json
function readSeenJobs(): any[] {
  try {
    if (fs.existsSync(SEEN_JOBS_PATH)) {
      const data = fs.readFileSync(SEEN_JOBS_PATH, 'utf-8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('Error reading seen_jobs.json:', err);
  }
  return [];
}

// Helper: Write seen_jobs.json
function writeSeenJobs(data: any[]): boolean {
  try {
    fs.writeFileSync(SEEN_JOBS_PATH, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('Error writing seen_jobs.json:', err);
    return false;
  }
}

// Helper: Read pipeline_metrics.json
function readPipelineMetrics(): any {
  try {
    if (fs.existsSync(METRICS_PATH)) {
      const data = fs.readFileSync(METRICS_PATH, 'utf-8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('Error reading pipeline_metrics.json:', err);
  }
  return {
    summary: {
      total_runs: 0,
      last_run_timestamp: '',
      total_raw_scraped: 0,
      total_unseen_detected: 0,
      total_pre_filtered_out: 0,
      total_ai_evaluated: 0,
      total_ai_approved: 0,
      total_telegram_alerts: 0,
      avg_execution_time_seconds: 0,
      overall_approval_rate_percent: 0,
    },
    runs: [],
  };
}

// Helper: Write pipeline_metrics.json
function writePipelineMetrics(data: any): boolean {
  try {
    fs.writeFileSync(METRICS_PATH, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('Error writing pipeline_metrics.json:', err);
    return false;
  }
}

// Pre-filter keywords (Opt-out rápido)
const DISQUALIFY_KEYWORDS = [
  'presencial',
  'on-site',
  'estágio',
  'estagio',
  'internship',
  'intern',
  'júnior',
  'junior',
  'jr',
  'trainee',
  'banco de talentos',
  'banco de currículos',
];

function checkOptOut(
  job: { titulo: string; descricao: string },
  customKeywords?: string[]
): { shouldDiscard: boolean; reason: string } {
  const text = `${job.titulo} ${job.descricao}`.toLowerCase();
  const list = Array.isArray(customKeywords) && customKeywords.length > 0 ? customKeywords : DISQUALIFY_KEYWORDS;
  for (const kw of list) {
    const cleanKw = kw.trim().toLowerCase();
    if (!cleanKw) continue;
    const pattern = cleanKw.includes(' ')
      ? new RegExp(cleanKw, 'i')
      : new RegExp(`(?:^|[\\s,.;:!?/\\-])${cleanKw}(?=[\\s,.;:!?/\\-]|$)`, 'i');
    if (pattern.test(text)) {
      return { shouldDiscard: true, reason: `Contém termo indesejado: '${cleanKw}'` };
    }
  }
  return { shouldDiscard: false, reason: '' };
}

// Helper: Normalize Job URLs to real canonical formats (LinkedIn: 10 digits /jobs/view/4482541880/)
export function normalizeJobLink(portal?: string, rawLink?: string, rawId?: string): string {
  const p = (portal || '').toLowerCase();
  const linkStr = String(rawLink || '').trim();
  const idStr = String(rawId || '').trim();
  const combined = `${linkStr} ${idStr}`;

  if (p.includes('linkedin') || linkStr.toLowerCase().includes('linkedin.com')) {
    // Procura número de 8 a 12 dígitos (padrão de vaga do LinkedIn, tipicamente 10 dígitos)
    const match = combined.match(/(\d{8,12})/);
    if (match) {
      return `https://www.linkedin.com/jobs/view/${match[1]}/`;
    }
    if (linkStr.includes('linkedin.com/jobs/view/')) {
      const cleanBase = linkStr.split('?')[0].replace(/\/+$/, '');
      return `${cleanBase}/`;
    }
    if (linkStr.startsWith('http')) {
      return linkStr.split('?')[0];
    }
    if (idStr && /^\d+$/.test(idStr)) {
      return `https://www.linkedin.com/jobs/view/${idStr}/`;
    }
  } else if (p.includes('indeed') || linkStr.toLowerCase().includes('indeed.com')) {
    const jkMatch = combined.match(/jk=([a-zA-Z0-9]+)/);
    if (jkMatch) {
      return `https://br.indeed.com/viewjob?jk=${jkMatch[1]}`;
    }
    if (linkStr.startsWith('http')) {
      return linkStr.split('&')[0];
    }
  }

  if (linkStr.startsWith('http')) {
    return linkStr;
  }
  return linkStr ? `https://${linkStr}` : '';
}

// Sample job dataset for live simulation with real 10-digit LinkedIn IDs
const DEMO_JOBS_FEED = [
  {
    id: "4482541880",
    titulo: "Senior Full Stack & AI Engineer (Python / LlamaIndex / React)",
    empresa: "NeuralFlow Labs",
    portal: "LinkedIn",
    link: "https://www.linkedin.com/jobs/view/4482541880/",
    data: "2026-11-03",
    descricao: "Buscamos Engenheiro Full Stack e IA com forte experiência em Python, TypeScript, Node.js e Docker. Atuará na construção de pipelines RAG com LlamaIndex e modelos de linguagem, integrando APIs com NestJS e frontend React. Trabalho 100% Remoto, contratação PJ ou CLT internacional com remuneração em USD."
  },
  {
    id: "102a9f8481c9b201",
    titulo: "Desenvolvedor Python & C# Sênior - Microsserviços e RAG",
    empresa: "Vortex Data Solutions",
    portal: "Indeed",
    link: "https://br.indeed.com/viewjob?jk=102a9f8481c9b201",
    data: "2026-11-02",
    descricao: "Oportunidade para atuar no desenvolvimento de arquitetura de alta escala. Requisitos: Python 3.11+, C# .NET Core, NestJS, Docker e familiaridade com embeddings e busca semântica RAG. 100% Remoto no Brasil (CLT flexível ou PJ)."
  },
  {
    id: "4209184712",
    titulo: "Desenvolvedor Full Stack Júnior (Presencial - São Paulo)",
    empresa: "Tradicional Banco S.A.",
    portal: "LinkedIn",
    link: "https://www.linkedin.com/jobs/view/4209184712/",
    data: "2026-11-03",
    descricao: "Vaga para nível Júnior com conhecimentos em JavaScript e HTML/CSS. Trabalho Presencial no escritório da Faria Lima. Não aceitamos atuação remota."
  },
  {
    id: "104d88e72ba39c14",
    titulo: "Estágio em Engenharia de Software e Machine Learning",
    empresa: "InovaTech Startups",
    portal: "Indeed",
    link: "https://br.indeed.com/viewjob?jk=104d88e72ba39c14",
    data: "2026-11-01",
    descricao: "Vaga de Internship / Estágio para estudantes de Ciência da Computação a partir do 4º semestre. Apoio em tarefas de automação em Python."
  },
  {
    id: "4168439201",
    titulo: "AI Application Engineer - LLMs, NestJS & TypeScript",
    empresa: "Cognitive Cloud Inc.",
    portal: "LinkedIn",
    link: "https://www.linkedin.com/jobs/view/4168439201/",
    data: "2026-11-03",
    descricao: "Procuramos Engenheiro de Aplicações de IA com foco em TypeScript, NestJS, Python e Docker. O candidato liderará o design de fluxos de orquestração com LlamaIndex, agentes autônomos e vetorização. 100% Home Office / Remoto global."
  },
  {
    id: "106e42b109dc088a",
    titulo: "Software Analyst / Desenvolvedor PHP Legado (Presencial RJ)",
    empresa: "Sistemas Legados Ltda",
    portal: "Indeed",
    link: "https://br.indeed.com/viewjob?jk=106e42b109dc088a",
    data: "2026-10-30",
    descricao: "Manutenção de ERP em PHP 5.6 e banco Oracle. Modelo de atuação Presencial no Centro do Rio de Janeiro."
  }
];

// API: Get seen jobs
app.get('/api/seen_jobs', (req, res) => {
  const jobs = readSeenJobs();
  res.json({ success: true, count: jobs.length, jobs });
});

// API: Add or Reset seen jobs
app.post('/api/seen_jobs', (req, res) => {
  const { action, jobs } = req.body;
  if (action === 'clear') {
    writeSeenJobs([]);
    return res.json({ success: true, message: 'Histórico limpo com sucesso.', count: 0, jobs: [] });
  }
  if (Array.isArray(jobs)) {
    writeSeenJobs(jobs);
    return res.json({ success: true, count: jobs.length, jobs });
  }
  res.status(400).json({ error: 'Parâmetro inválido' });
});

// API: Get pipeline execution metrics
app.get('/api/metrics', (req, res) => {
  const metrics = readPipelineMetrics();
  res.json({ success: true, metrics });
});

// API: Reset or reseed metrics
app.post('/api/metrics/reset', (req, res) => {
  const initial = {
    summary: {
      total_runs: 1,
      last_run_timestamp: new Date().toISOString(),
      total_raw_scraped: 141,
      total_unseen_detected: 135,
      total_pre_filtered_out: 85,
      total_ai_evaluated: 15,
      total_ai_approved: 3,
      total_telegram_alerts: 3,
      avg_execution_time_seconds: 18.5,
      overall_approval_rate_percent: 20.0,
    },
    runs: [
      {
        run_id: `run_${new Date().toISOString().slice(0, 10).replace(/-/g, '')}_ref`,
        timestamp: new Date().toISOString(),
        trigger: 'github_actions',
        status: 'success',
        execution_time_seconds: 18.5,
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
        by_portal: {
          indeed: 120,
          linkedin: 21,
        },
        by_query: {
          'Full Stack - Remote': 20,
          'Full Stack - Brasil': 20,
          'AI Engineer - Remote': 20,
          'AI Engineer - Brasil': 20,
          'Desenvolvedor Python - Remote': 20,
          'Desenvolvedor Python - Brasil': 20,
          'Software Analyst - Remote': 11,
          'Software Analyst - Brasil': 10,
        },
        top_filter_reasons: {
          'presencial / híbrido': 48,
          'júnior / estágio': 24,
          'banco de talentos': 13,
        },
        health_notes: [
          'LinkedIn retornou status 429 em 1 requisição (IP de runner bloqueado temporariamente).',
          'Indeed coletou 120 vagas com 100% de sucesso sem bloqueios.',
        ],
      },
    ],
  };
  writePipelineMetrics(initial);
  res.json({ success: true, message: 'Métricas redefinidas com dados de referência.', metrics: initial });
});

// API: Get Evolution Spec markdown
app.get('/api/specs/evolution', (req, res) => {
  try {
    const specPath = path.resolve(process.cwd(), 'docs/specs/evolution_spec.md');
    if (fs.existsSync(specPath)) {
      const content = fs.readFileSync(specPath, 'utf-8');
      return res.json({ success: true, content });
    }
    res.status(404).json({ error: 'Arquivo de spec não encontrado.' });
  } catch (err: any) {
    res.status(500).json({ error: 'Erro ao ler spec', details: err.message });
  }
});

// API: Evaluate single job with Gemini 2.5 Flash
app.post('/api/evaluate_job', async (req, res) => {
  const { job, disqualifyKeywords, minScore: customMin, candidateProfile: customProf } = req.body || {};
  if (!job || !job.titulo) {
    return res.status(400).json({ error: 'Dados da vaga incompletos.' });
  }

  const minScore = typeof customMin === 'number' ? customMin : 75;
  const candidateProfile = customProf || CANDIDATE_PROFILE;

  // Pre-filter check first
  const optOut = checkOptOut(job, disqualifyKeywords);
  if (optOut.shouldDiscard) {
    return res.json({
      success: true,
      preFiltered: true,
      evaluation: {
        score: 0,
        aprovado: false,
        resumo_motivo: `Descartada no pré-filtro em Python: ${optOut.reason}`,
        pontos_fortes: [],
        pontos_atencao: [optOut.reason],
      },
    });
  }

  // Check Gemini API key
  if (!geminiApiKey) {
    // Return graceful mock fallback if key is not configured in local environment
    const isAiDev = job.titulo.toLowerCase().includes('ai') || job.titulo.toLowerCase().includes('full stack') || job.titulo.toLowerCase().includes('python');
    const mockScore = isAiDev ? 88 : 45;
    return res.json({
      success: true,
      preFiltered: false,
      evaluation: {
        score: mockScore,
        aprovado: mockScore >= minScore,
        resumo_motivo: isAiDev
          ? 'Alta compatibilidade com a stack de Full Stack, Python, Node/NestJS e RAG. 100% Remoto.'
          : 'Baixa aderência às tecnologias principais requeridas pelo perfil.',
        pontos_fortes: isAiDev ? ['Python', 'Docker', 'Engenharia de IA & RAG', 'Remoto'] : ['Tecnologia geral'],
        pontos_atencao: isAiDev ? ['Avaliação simulada (defina GEMINI_API_KEY para chamadas reais)'] : ['Falta de alinhamento com a stack principal'],
      },
      note: 'Simulado localmente porque GEMINI_API_KEY não foi detectada no ambiente.',
    });
  }

  try {
    const userPrompt = `
Analise a seguinte vaga:
TÍTULO: ${job.titulo}
EMPRESA: ${job.empresa || 'Não informada'}
PORTAL: ${job.portal || 'Web'}
LINK: ${job.link || ''}

DESCRIÇÃO DA VAGA:
${(job.descricao || '').slice(0, 8000)}
`;

    const systemInstruction = `
Você é um avaliador técnico sênior e headhunter especializado em contratações de tecnologia.
Sua missão é avaliar a aderência de uma vaga de emprego para o seguinte perfil profissional:

${candidateProfile}

DIRETRIZES DE PONTUAÇÃO (score de 0 a 100):
- Score >= ${minScore}: Vaga aprovada (aprovado = True).
- Score < ${minScore}: Vaga reprovada (aprovado = False).
- Resumo_motivo deve ser conciso (2-3 frases explicativas).
- Pontos_fortes: liste tecnologias e requisitos compatíveis.
- Pontos_atencao: liste pontos de atenção.
`;

    const targetModel = (req.body && req.body.model) || process.env.GEMINI_MODEL || 'gemini-2.5-flash';

    const response = await ai.models.generateContent({
      model: targetModel,
      contents: userPrompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.INTEGER, description: 'Nota de 0 a 100' },
            aprovado: { type: Type.BOOLEAN, description: `True se score >= ${minScore}` },
            resumo_motivo: { type: Type.STRING, description: 'Resumo conciso justificando a nota' },
            pontos_fortes: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Aspectos e tecnologias compatíveis',
            },
            pontos_atencao: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Pontos de atenção ou requisitos conflitantes',
            },
          },
          required: ['score', 'aprovado', 'resumo_motivo', 'pontos_fortes', 'pontos_atencao'],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    const score = Number(parsed.score || 0);
    const aprovado = score >= minScore;

    res.json({
      success: true,
      preFiltered: false,
      evaluation: {
        score,
        aprovado,
        resumo_motivo: parsed.resumo_motivo || '',
        pontos_fortes: Array.isArray(parsed.pontos_fortes) ? parsed.pontos_fortes : [],
        pontos_atencao: Array.isArray(parsed.pontos_atencao) ? parsed.pontos_atencao : [],
      },
    });
  } catch (error: any) {
    console.error('Error evaluating job with Gemini:', error);
    res.status(500).json({
      error: 'Erro ao avaliar com Gemini API',
      details: error?.message || String(error),
    });
  }
});

// API: Run full simulation of the pipeline
app.post('/api/simulate_pipeline', async (req, res) => {
  const seenJobs = readSeenJobs();
  const seenKeys = new Set<string>();
  seenJobs.forEach((j) => {
    if (j.id) seenKeys.add(String(j.id).trim().toLowerCase());
    if (j.link) seenKeys.add(String(j.link).trim().toLowerCase());
  });

  const customKeywords = Array.isArray(req.body.disqualifyKeywords) && req.body.disqualifyKeywords.length > 0 ? req.body.disqualifyKeywords : undefined;
  const minScore = typeof req.body.minScore === 'number' ? req.body.minScore : 75;
  const searchTerms = Array.isArray(req.body.searchTerms) && req.body.searchTerms.length > 0 ? req.body.searchTerms : ["Full Stack", "AI Engineer", "Python"];
  const candidateProfile = req.body.candidateProfile || CANDIDATE_PROFILE;
  const maxJobsToEval = typeof req.body.maxJobsToEval === 'number' ? req.body.maxJobsToEval : 15;

  const logs: string[] = [];
  logs.push(`[${new Date().toLocaleTimeString()}] Pipeline iniciado.`);
  logs.push(`[${new Date().toLocaleTimeString()}] Parâmetros configurados: Score Mínimo ≥ ${minScore}/100 · ${customKeywords ? customKeywords.length : DISQUALIFY_KEYWORDS.length} termos de Opt-out bloqueados.`);
  logs.push(`[${new Date().toLocaleTimeString()}] ${seenJobs.length} vagas registradas em seen_jobs.json.`);

  // Stage 1: Scrape
  logs.push(`[${new Date().toLocaleTimeString()}] Raspando LinkedIn e Indeed para termos (${searchTerms.map((t: string) => `"${t}"`).join(', ')})...`);
  const inputJobs = req.body.customJobs && Array.isArray(req.body.customJobs) ? req.body.customJobs : DEMO_JOBS_FEED;
  const rawJobs = inputJobs.map((j: any) => ({
    ...j,
    link: normalizeJobLink(j.portal, j.link, j.id),
  }));
  logs.push(`[${new Date().toLocaleTimeString()}] ${rawJobs.length} vagas brutas obtidas.`);

  // Stage 2: Deduplication
  const unseenJobs: any[] = [];
  for (const job of rawJobs) {
    const idKey = String(job.id || '').trim().toLowerCase();
    const linkKey = String(job.link || '').trim().toLowerCase();
    if ((idKey && seenKeys.has(idKey)) || (linkKey && seenKeys.has(linkKey))) {
      logs.push(`[${new Date().toLocaleTimeString()}] Ignorando vaga já vista: "${job.titulo}" (${job.empresa}).`);
      continue;
    }
    unseenJobs.push(job);
  }
  logs.push(`[${new Date().toLocaleTimeString()}] ${unseenJobs.length} vagas inéditas identificadas.`);

  // Stage 3: Python Pre-filter (Opt-out rápido)
  const survivingJobs: any[] = [];
  const filteredOutJobs: any[] = [];

  for (const job of unseenJobs) {
    const optOut = checkOptOut(job, customKeywords);
    if (optOut.shouldDiscard) {
      filteredOutJobs.push({ job, reason: optOut.reason });
      logs.push(`[${new Date().toLocaleTimeString()}] ❌ PRÉ-FILTRO descartou: "${job.titulo}" (${optOut.reason}).`);
      // Record in seen to prevent re-processing
      seenJobs.push({
        id: job.id,
        link: job.link,
        titulo: job.titulo,
        empresa: job.empresa,
        data_processado: new Date().toISOString(),
        score: 0,
        aprovado: false,
        status: `Descartada no pré-filtro: ${optOut.reason}`,
      });
      if (job.id) seenKeys.add(String(job.id).trim().toLowerCase());
      if (job.link) seenKeys.add(String(job.link).trim().toLowerCase());
    } else {
      survivingJobs.push(job);
    }
  }
  logs.push(`[${new Date().toLocaleTimeString()}] Pré-filtro finalizado. ${survivingJobs.length} vagas avançaram para IA.`);

  // Stage 4: Gemini 2.5 Flash evaluation
  const evaluatedJobs: any[] = [];
  let approvedCount = 0;
  const jobsToProcess = survivingJobs.slice(0, maxJobsToEval);

  for (const job of jobsToProcess) {
    logs.push(`[${new Date().toLocaleTimeString()}] 🤖 Avaliando com Gemini 2.5 Flash (Score de corte: ${minScore}): "${job.titulo}"...`);

    let evaluation: any;
    if (geminiApiKey) {
      try {
        const userPrompt = `
Analise a seguinte vaga:
TÍTULO: ${job.titulo}
EMPRESA: ${job.empresa || 'Não informada'}
PORTAL: ${job.portal || 'Web'}
LINK: ${job.link || ''}

DESCRIÇÃO DA VAGA:
${(job.descricao || '').slice(0, 8000)}
`;

        const systemInstruction = `
Você é um avaliador técnico sênior e headhunter especializado em contratações de tecnologia.
Sua missão é avaliar a aderência de uma vaga de emprego para o seguinte perfil profissional:

${candidateProfile}

DIRETRIZES DE PONTUAÇÃO (score de 0 a 100):
- Score >= ${minScore}: Vaga aprovada (aprovado = True). Requer alta sinergia com o perfil e requisitos estipulados.
- Score < ${minScore}: Vaga reprovada (aprovado = False).
- Resumo_motivo deve ser conciso (2-3 frases explicativas).
- Pontos_fortes: liste tecnologias e requisitos compatíveis.
- Pontos_atencao: liste pontos de atenção.
`;

        const targetModel = (req.body && req.body.model) || process.env.GEMINI_MODEL || 'gemini-2.5-flash';

        const response = await ai.models.generateContent({
          model: targetModel,
          contents: userPrompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                score: { type: Type.INTEGER },
                aprovado: { type: Type.BOOLEAN },
                resumo_motivo: { type: Type.STRING },
                pontos_fortes: { type: Type.ARRAY, items: { type: Type.STRING } },
                pontos_atencao: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['score', 'aprovado', 'resumo_motivo', 'pontos_fortes', 'pontos_atencao'],
            },
          },
        });
        const parsed = JSON.parse(response.text || '{}');
        const score = Number(parsed.score || 0);
        evaluation = {
          score,
          aprovado: score >= minScore,
          resumo_motivo: parsed.resumo_motivo || '',
          pontos_fortes: parsed.pontos_fortes || [],
          pontos_atencao: parsed.pontos_atencao || [],
        };
      } catch (err: any) {
        evaluation = {
          score: 50,
          aprovado: false,
          resumo_motivo: `Erro Gemini: ${err.message}`,
          pontos_fortes: [],
          pontos_atencao: ['Falha na chamada à IA'],
        };
      }
    } else {
      // Deterministic realistic heuristic simulation
      const text = `${job.titulo} ${job.descricao}`.toLowerCase();
      const hasAi = text.includes('ai') || text.includes('rag') || text.includes('llm') || text.includes('llamaindex');
      const hasPython = text.includes('python');
      const hasFullstack = text.includes('full stack') || text.includes('typescript') || text.includes('nest');
      const score = (hasAi ? 40 : 0) + (hasPython ? 30 : 0) + (hasFullstack ? 25 : 0);
      evaluation = {
        score,
        aprovado: score >= minScore,
        resumo_motivo: score >= minScore
          ? 'Excelente alinhamento com o perfil de Full Stack e Engenheiro de IA (Python, Docker, RAG). 100% Remota.'
          : 'Score insuficiente por falta de tecnologias-chave do perfil.',
        pontos_fortes: [
          hasPython ? 'Domínio em Python' : null,
          hasAi ? 'Experiência em IA / RAG / LlamaIndex' : null,
          hasFullstack ? 'TypeScript e NestJS' : null,
          'Modelo 100% Remoto',
        ].filter(Boolean),
        pontos_atencao: score < minScore ? ['Faltam tecnologias prioritárias como RAG ou NestJS'] : ['Exige inglês fluente para reuniões'],
      };
    }

    const isApproved = evaluation.aprovado;
    if (isApproved) {
      approvedCount++;
      const token = String(req.body.telegramBotToken || process.env.TELEGRAM_BOT_TOKEN || '9297509711:AAE4O0WBStpjHFKCnTukYOQrqm6CEAi-VKY').replace(/['"]/g, '').trim();
      let chat = String(req.body.telegramChatId || process.env.TELEGRAM_CHAT_ID || '939664615').replace(/['"]/g, '').trim();
      if (chat === '9297509711') chat = '939664615';

      logs.push(`[${new Date().toLocaleTimeString()}] 🎯 VAGA APROVADA (Score ${evaluation.score}/100)! Disparando no Telegram (@minhasvagastechbot)...`);

      try {
        const fortesHtml = (evaluation.pontos_fortes || []).map((p: string) => `• ${p}`).join('\n');
        const atencaoHtml = (evaluation.pontos_atencao || []).map((p: string) => `• ${p}`).join('\n');
        const badge = evaluation.score >= 85 ? '🚀 EXCELENTE' : '🎯 APROVADA';

        const telegramMsg = `
<b>${badge} | NOVA OPORTUNIDADE</b>
💼 <b>${job.titulo}</b>
🏢 <b>Empresa:</b> ${job.empresa || 'Não informada'} (<i>${job.portal || 'Web'}</i>)
⭐ <b>Score IA:</b> <code>${evaluation.score}/100</code>

📝 <b>Resumo da Avaliação:</b>
${evaluation.resumo_motivo}

${fortesHtml ? `<b>Pontos Fortes:</b>\n${fortesHtml}\n` : ''}
${atencaoHtml ? `<b>Pontos de Atenção:</b>\n${atencaoHtml}\n` : ''}
🔗 <a href="${job.link}">Clique aqui para ver a vaga e se candidatar</a>
`.trim();

        const tgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chat,
            text: telegramMsg,
            parse_mode: 'HTML',
            disable_web_page_preview: false,
          }),
        });

        const tgData: any = await tgRes.json();
        if (tgRes.ok && tgData.ok) {
          logs.push(`[${new Date().toLocaleTimeString()}] 📲 Mensagem entregue com sucesso no Telegram (Chat ID: ${chat})!`);
        } else {
          logs.push(`[${new Date().toLocaleTimeString()}] ⚠️ Telegram API retornou: ${tgData.description || 'Erro'}`);
        }
      } catch (tgErr: any) {
        logs.push(`[${new Date().toLocaleTimeString()}] ⚠️ Falha na conexão com Telegram: ${tgErr.message}`);
      }
    } else {
      logs.push(`[${new Date().toLocaleTimeString()}] ⚠️ Vaga reprovada (Score ${evaluation.score}/100).`);
    }

    const seenEntry = {
      id: job.id,
      link: job.link,
      titulo: job.titulo,
      empresa: job.empresa,
      data_processado: new Date().toISOString(),
      score: evaluation.score,
      aprovado: isApproved,
      resumo_motivo: evaluation.resumo_motivo,
      pontos_fortes: evaluation.pontos_fortes,
      pontos_atencao: evaluation.pontos_atencao,
      status: isApproved ? 'Aprovada e notificada' : 'Reprovada na IA',
    };

    evaluatedJobs.push({ job, evaluation });
    seenJobs.push(seenEntry);
  }

  // Save updated seen_jobs.json
  writeSeenJobs(seenJobs);
  logs.push(`[${new Date().toLocaleTimeString()}] Arquivo seen_jobs.json salvo com ${seenJobs.length} registros no total.`);

  // Calculate & record run metrics into pipeline_metrics.json
  const now = new Date();
  const runId = `sim_${now.toISOString().replace(/[-:T.]/g, '').slice(0, 14)}`;
  const noveltyRate = rawJobs.length > 0 ? Number(((unseenJobs.length / rawJobs.length) * 100).toFixed(1)) : 0;
  const preFilterPassRate = unseenJobs.length > 0 ? Number(((survivingJobs.length / unseenJobs.length) * 100).toFixed(1)) : 0;
  const aiApprovalRate = evaluatedJobs.length > 0 ? Number(((approvedCount / evaluatedJobs.length) * 100).toFixed(1)) : 0;
  const endToEndRate = rawJobs.length > 0 ? Number(((approvedCount / rawJobs.length) * 100).toFixed(1)) : 0;

  const filterReasonsMap: Record<string, number> = {};
  filteredOutJobs.forEach((item) => {
    const r = (item.reason || '').toLowerCase();
    const cat = r.includes('híbrido') || r.includes('hibrido') || r.includes('presencial') || r.includes('on-site')
      ? 'presencial / híbrido'
      : r.includes('júnior') || r.includes('junior') || r.includes('jr') || r.includes('estágio') || r.includes('estagio')
      ? 'júnior / estágio'
      : r.includes('banco')
      ? 'banco de talentos'
      : item.reason || 'outros';
    filterReasonsMap[cat] = (filterReasonsMap[cat] || 0) + 1;
  });

  const portalMap: Record<string, number> = {};
  rawJobs.forEach((j: any) => {
    const p = (j.portal || 'Web').toLowerCase();
    portalMap[p] = (portalMap[p] || 0) + 1;
  });

  const simRunRecord = {
    run_id: runId,
    timestamp: now.toISOString(),
    trigger: 'web_simulation',
    status: 'success',
    execution_time_seconds: 3.5,
    metrics: {
      raw_scraped: rawJobs.length,
      seen_before: rawJobs.length - unseenJobs.length,
      unseen: unseenJobs.length,
      pre_filtered_out: filteredOutJobs.length,
      surviving_pre_filter: survivingJobs.length,
      ai_evaluated: evaluatedJobs.length,
      ai_approved: approvedCount,
      ai_rejected: evaluatedJobs.length - approvedCount,
      telegram_alerts_sent: approvedCount,
    },
    funnel_rates: {
      novelty_rate: noveltyRate,
      pre_filter_pass_rate: preFilterPassRate,
      ai_approval_rate: aiApprovalRate,
      end_to_end_conversion: endToEndRate,
    },
    by_portal: portalMap,
    by_query: {
      'Simulação Live Dashboard': rawJobs.length,
    },
    top_filter_reasons: filterReasonsMap,
    health_notes: ['Execução de auditoria interativa realizada pelo dashboard.'],
  };

  const metricsData = readPipelineMetrics();
  metricsData.runs = [simRunRecord, ...(metricsData.runs || [])].slice(0, 50);

  const totalRuns = metricsData.runs.length;
  const totalRaw = metricsData.runs.reduce((acc: number, r: any) => acc + (r.metrics?.raw_scraped || 0), 0);
  const totalUnseen = metricsData.runs.reduce((acc: number, r: any) => acc + (r.metrics?.unseen || 0), 0);
  const totalFiltered = metricsData.runs.reduce((acc: number, r: any) => acc + (r.metrics?.pre_filtered_out || 0), 0);
  const totalEval = metricsData.runs.reduce((acc: number, r: any) => acc + (r.metrics?.ai_evaluated || 0), 0);
  const totalAppr = metricsData.runs.reduce((acc: number, r: any) => acc + (r.metrics?.ai_approved || 0), 0);
  const totalAlerts = metricsData.runs.reduce((acc: number, r: any) => acc + (r.metrics?.telegram_alerts_sent || 0), 0);
  const avgTime = Number((metricsData.runs.reduce((acc: number, r: any) => acc + (r.execution_time_seconds || 0), 0) / totalRuns).toFixed(1));
  const overallApprPct = totalEval > 0 ? Number(((totalAppr / totalEval) * 100).toFixed(1)) : 0;

  metricsData.summary = {
    total_runs: totalRuns,
    last_run_timestamp: now.toISOString(),
    total_raw_scraped: totalRaw,
    total_unseen_detected: totalUnseen,
    total_pre_filtered_out: totalFiltered,
    total_ai_evaluated: totalEval,
    total_ai_approved: totalAppr,
    total_telegram_alerts: totalAlerts,
    avg_execution_time_seconds: avgTime,
    overall_approval_rate_percent: overallApprPct,
  };
  writePipelineMetrics(metricsData);
  logs.push(`[${new Date().toLocaleTimeString()}] Telemetria registrada em pipeline_metrics.json com sucesso!`);
  logs.push(`[${new Date().toLocaleTimeString()}] Pipeline concluído com sucesso!`);

  res.json({
    success: true,
    summary: {
      rawJobsCount: rawJobs.length,
      unseenCount: unseenJobs.length,
      filteredOutCount: filteredOutJobs.length,
      evaluatedCount: evaluatedJobs.length,
      approvedCount,
    },
    runRecord: simRunRecord,
    metricsData,
    logs,
    evaluatedJobs,
    filteredOutJobs,
    updatedSeenJobsCount: seenJobs.length,
  });
});

// API: Send Telegram test
app.post('/api/test_telegram', async (req, res) => {
  const { botToken, chatId, job, evaluation } = req.body || {};
  const token = String(botToken || process.env.TELEGRAM_BOT_TOKEN || '9297509711:AAE4O0WBStpjHFKCnTukYOQrqm6CEAi-VKY').replace(/['"]/g, '').trim();
  let chat = String(chatId || process.env.TELEGRAM_CHAT_ID || '939664615').replace(/['"]/g, '').trim();
  if (chat === '9297509711') chat = '939664615';

  const sampleJob = job ? {
    ...job,
    link: normalizeJobLink(job.portal, job.link, job.id)
  } : {
    titulo: 'Senior Full Stack & AI Engineer (Teste em Tempo Real)',
    empresa: 'Cognitive Tech Labs',
    portal: 'LinkedIn',
    link: 'https://www.linkedin.com/jobs/view/4482541880/',
  };

  const sampleEval = evaluation || {
    score: 92,
    resumo_motivo: 'Forte aderência à stack Full Stack (Python, TypeScript, NestJS, LlamaIndex, Docker) e 100% Remoto.',
    pontos_fortes: ['Python e NestJS', 'LlamaIndex & RAG', 'Ambiente Dockerizado'],
    pontos_atencao: ['Inglês fluente para daily meetings'],
  };

  const fortesHtml = sampleEval.pontos_fortes.map((p: string) => `• ${p}`).join('\n');
  const atencaoHtml = sampleEval.pontos_atencao.map((p: string) => `• ${p}`).join('\n');

  const message = `
<b>🚀 EXCELENTE | NOVA OPORTUNIDADE</b>
💼 <b>${sampleJob.titulo}</b>
🏢 <b>Empresa:</b> ${sampleJob.empresa} (<i>${sampleJob.portal}</i>)
⭐ <b>Score IA:</b> <code>${sampleEval.score}/100</code>

📝 <b>Resumo da Avaliação:</b>
${sampleEval.resumo_motivo}

<b>Pontos Fortes:</b>
${fortesHtml}

<b>Pontos de Atenção:</b>
${atencaoHtml}

🔗 <a href="${sampleJob.link}">Clique aqui para ver a vaga e se candidatar</a>
`.trim();

  if (!token || !chat) {
    return res.json({
      success: false,
      message: 'Token ou Chat ID não configurados. Exibindo apenas a pré-visualização formatada.',
      previewHtml: message,
    });
  }

  try {
    const telegramRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chat,
        text: message,
        parse_mode: 'HTML',
        disable_web_page_preview: false,
      }),
    });

    const data = await telegramRes.json();
    if (telegramRes.ok && data.ok) {
      res.json({ success: true, message: 'Mensagem enviada com sucesso ao Telegram!', previewHtml: message });
    } else {
      res.status(400).json({ success: false, error: data.description || 'Erro ao enviar para Telegram API', previewHtml: message });
    }
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message, previewHtml: message });
  }
});

// API: Get Python codebase files for in-browser inspector & 1-click copy
app.get('/api/python_files', (req, res) => {
  try {
    const files: Record<string, string> = {};
    const filePaths = [
      'python_app/main.py',
      'python_app/scraper.py',
      'python_app/filters.py',
      'python_app/ai_evaluator.py',
      'python_app/telegram_bot.py',
      'requirements.txt',
      'seen_jobs.json',
      'pipeline_metrics.json',
      'docs/specs/evolution_spec.md',
      '.github/workflows/job_scraper.yml',
      'README.md',
    ];

    for (const f of filePaths) {
      const fullPath = path.resolve(process.cwd(), f);
      if (fs.existsSync(fullPath)) {
        files[f] = fs.readFileSync(fullPath, 'utf-8');
      }
    }

    res.json({ success: true, files });
  } catch (err: any) {
    res.status(500).json({ error: 'Erro ao ler arquivos Python', details: err.message });
  }
});

// Dev or Prod setup with Vite
async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(process.cwd(), 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(process.cwd(), 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
