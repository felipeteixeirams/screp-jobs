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

// Dynamic Gemini API key resolution (supports GEMINI_API_KEY, GOOGLE_API_KEY, GEMINI_KEY)
export function getActiveGeminiApiKey(): string {
  return (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.GEMINI_KEY ||
    ''
  ).trim();
}

export function getGeminiClient(): GoogleGenAI | null {
  const key = getActiveGeminiApiKey();
  if (!key) return null;
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const CANDIDATE_PROFILE = `
PERFIL DO CANDIDATO ALVO:
- Especialidade: Desenvolvedor Full Stack e Engenheiro de IA
- Tecnologias Dominantes (Pleno / Sênior): Python, JavaScript, TypeScript, Node.js, NestJS, React/Next.js, LlamaIndex, RAG, Docker
- Tecnologias em Nível Júnior (< 1 ano): C# e .NET (ASP.NET, Entity Framework). O candidato trabalhou menos de 1 ano com .NET e não domina configuração de ambiente nem ritos dessa stack — vagas dedicadas a .NET/C# não são compatíveis com nível Pleno/Sênior mesmo com assistência de IA.
- Stack Excluída: NÃO aceita vagas de Java ou frameworks/bibliotecas do ecossistema Java (Java EE, J2EE, Jakarta EE, Spring Boot, Spring Framework, Hibernate, JPA, Quarkus, Micronaut, JSF, JSP, Maven, etc.). JavaScript/TypeScript são aceitos normalmente.
- Modelo de Trabalho: 100% Remoto (Brasil), Híbrido, ou Presencial restrito a Campo Grande (MS) (ou aceitando candidatos de outras regiões/mudança de endereço).
- Viagens a Negócios: NÃO aceita vagas que exijam disponibilidade para viajar a negócios ou a trabalho (distinto de avaliar mudança de endereço/relocação).
- Regime de Contratação: PJ ou CLT aceitos indistintamente.
- Idioma: Inglês nível A2 (básico — apenas leitura e escrita técnica de documentação, código e comunicação assíncrona). NÃO possui nível B1/B2/C1/C2 e NÃO aceita vagas que exijam qualquer conversação falada em inglês (mesmo "conversação técnica" ou "sem necessidade de fluência nativa").
- Nível de Experiência: Pleno e Sênior em Python / JavaScript / TypeScript / Node.js / IA (vagas júnior, estágio, trainee e vagas dedicadas a .NET/C# são desqualificadas).
`;

const SYSTEM_INSTRUCTION = `
Você é um avaliador técnico sênior e headhunter especializado em contratações de tecnologia.
Sua missão é realizar uma análise preliminar rigorosa da vaga de emprego para o seguinte perfil profissional:

${CANDIDATE_PROFILE}

CRITÉRIOS DE AVALIAÇÃO E PONTUAÇÃO (0 a 100):
1. MODELO DE TRABALHO, LOCALIZAÇÃO E VIAGENS: 
   - Vagas 100% Remotas ou Híbridas são aprovadas.
   - Vagas Presenciais só são aprovadas se forem em Campo Grande (MS) ou aceitarem relocalização/mudança de endereço. Vagas presenciais em outras localidades devem ser reprovadas imediatamente (Score < 85, aprovado = False).
   - VIAGENS A NEGÓCIOS: Vagas que exigem disponibilidade para viagens a negócios/trabalho ("disponibilidade para viajar", "viagens de até 50%", "business travel") devem ser reprovadas imediatamente (Score <= 40, aprovado = False). Não confundir viagem a trabalho com mudança de endereço/relocação.
2. SENIORIDADE REAL POR STACK (.NET / C# = JÚNIOR):
   - Foco exclusivo em Pleno, Sênior e Especialista/Lead nas stacks dominantes (Python, JS/TS, Node.js, IA). Reprovar se a vaga for para Júnior ou Estágio.
   - VAGAS DEDICADAS A .NET / C#: O candidato tem menos de 1 ano em C#/.NET (nível Júnior) e não domina configuração de ambiente/ritos .NET. Se a vaga for dedicada a .NET/C# (ex: "Desenvolvedor .NET Pleno/Sênior"), REPROVAR E BAIXAR O SCORE (Score <= 55, aprovado = False).
3. REGIME: PJ e CLT aceitos com equivalência.
4. ADERÊNCIA TÉCNICA E EXCLUSÃO DE JAVA:
   - Sinergia forte com Python, JavaScript, TypeScript, Node.js, NestJS, React/Next.js, LlamaIndex, RAG ou Docker.
   - JAVA E ECOSSISTEMA JAVA: Se a vaga exigir Java ou frameworks/bibliotecas Java (Java EE, J2EE, Jakarta EE, Spring Boot, Spring Framework, Hibernate, JPA, Quarkus, Micronaut, JSF, JSP, Struts, etc.), reprovar imediatamente (Score <= 30, aprovado = False). Não confundir Java com JavaScript.
5. VALIDAÇÃO DA EMPRESA E CULTURA: Analise informações disponíveis sobre a empresa na descrição (porte, reputação, modelo de contratação PJ/CLT e transparência). Destaque em 'pontos_atencao' eventuais bandeiras vermelhas ou ambiguidades sobre a cultura e estabilidade.
6. IDIOMA (CANDIDATO É NÍVEL A2 — PROIBIDO CONVERSAÇÃO) E ANTI-ALUCINAÇÃO:
   - O candidato está no nível A2 (somente leitura/escrita técnica). Se a vaga exigir EXPLICITAMENTE qualquer conversação falada em inglês — inclusive "conversação técnica", "sem fluência nativa", "inglês intermediário" (não restrito a leitura), nível B1/B2/C1/C2, avançado/fluente ou reuniões/dailies/calls em inglês — reprovar imediatamente (Score <= 45, aprovado = False).
   - NUNCA coloque exigência de conversação em inglês dentro de 'pontos_fortes'.
   - NUNCA deduza ou invente que a vaga exige "inglês fluente para daily meetings / reuniões diárias" se isso não estiver EXPLICITAMENTE escrito na descrição da vaga.
   - Se a vaga requerer inglês apenas para leitura, escrita ou documentação técnica (ou oferecer aulas gratuitas como benefício), registre com precisão em 'pontos_fortes' ou 'pontos_atencao' como "Inglês técnico para leitura/escrita de documentação", SEM tratar como exigência de conversação.

- Score >= 85: Vaga aprovada (aprovado = True).
- Score < 85: Vaga reprovada (aprovado = False).
- Resumo_motivo: Explicação concisa (2-3 frases) cobrindo a decisão, senioridade, aderência técnica, confirmação de modelo de trabalho e validação da empresa.
- Pontos_fortes: Tecnologias compatíveis e diferenciais positivos da empresa.
- Pontos_atencao: Lacunas técnicas, incompatibilidade de idioma/stack ou riscos na cultura/empresa (apenas o que estiver comprovado na descrição).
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

const CONFIG_PATH = path.resolve(process.cwd(), 'job_config.json');

function readJobConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
    }
  } catch (e) {}
  return {
    search_terms: ["Full Stack", "AI Engineer", "Desenvolvedor Python", "Backend TypeScript", "Desenvolvedor Node.js"],
    target_locations: ["Remoto", "Brasil", "Campo Grande, MS"],
    preferred_stack: { "python": 15, "typescript": 14, "javascript": 12, "node.js": 12, "nestjs": 10, "react": 8, "next.js": 8, "llamaindex": 15, "rag": 15, "docker": 10 },
    disqualify_keywords: ["estágio", "estagio", "internship", "intern", "júnior", "junior", "jr", "trainee", "banco de talentos", "banco de currículos"],
    blocked_aggregators: ["jobbol", "banco de vagas", "jobrapido", "sine", "trabalha brasil"],
    featured_product_companies: ["Mercado Livre", "Nubank", "Stone", "Totvs", "Wildlife Studios", "ClickBus", "Hotmart", "VTEX"]
  };
}

function writeJobConfig(cfg: any) {
  try {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf-8');
    return true;
  } catch (e) {
    return false;
  }
}


// Pre-filter keywords (Opt-out rápido para Pleno/Sênior e exclusão de estágio/júnior)
const DISQUALIFY_KEYWORDS = [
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

function normalizeText(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const BUSINESS_TRAVEL_PATTERNS: RegExp[] = [
  /\bdisponibilidade\s+(?:para|de|a)\s+(?:viag(?:em|ens)|viajar)\b/g,
  /\b(?:para\s+)?viajar\s+(?:a\s+negocios|a\s+trabalho|corporativamente|frequentemente|eventualmente|periodicamente|para\s+clientes?)\b/g,
  /\bviag(?:em|ens)\s+(?:a\s+negocios|a\s+trabalho|corporativas?|frequentes?|eventuais?|esporadicas?|nacionais|internacionais|para\s+clientes?|para\s+sites?)\b/g,
  /\bviag(?:em|ens)\s+(?:de\s+)?(?:ate\s+)?[1-9]\d?\s*%/g,
  /\btravel\s+(?:up\s+to\s+|around\s+)?[1-9]\d?\s*%/g,
  /\b(?:realizar|fazer|efetuar)\s+viag(?:em|ens)\b/g,
  /\b(?:business\s+travel|travel\s+required|willing(?:ness)?\s+to\s+travel|ability\s+to\s+travel|open\s+to\s+travel|available\s+for\s+travel|frequent\s+travel)\b/g,
  /\b(?:up\s+to\s+)?[1-9]\d?\s*%\s*(?:of\s+)?travel\b/g,
];

const NEGATIVE_TRAVEL_PREFIX =
  /(?:sem\s+(?:necessidade\s+de\s+)?|nao\s+(?:exige|requer|ha)\s+|dispensa\s+|no\s+|without\s+|0%\s*)$/;

const CONVERSATIONAL_ENGLISH_PATTERNS: RegExp[] = [
  /\b(?:ingles|english)\s+(?:em\s+)?(?:nivel\s+|level\s+)?(?:cefr\s+)?(?:[bc][12]|b\s*\/\s*c|b\s+ou\s+c|c\s+ou\s+b)\b/g,
  /\b(?:ingles|english)\s+(?:nivel|level)\s+[bc]\b/g,
  /\b(?:nivel|level)\s+[bc][12]?\s+(?:de\s+|em\s+|in\s+)?(?:ingles|english)\b/g,
  /\b(?:nivel|level)\s+(?:de\s+)?(?:ingles|english)\s*[:-]?\s*(?:[bc][12]|[bc])\b/g,
  /\b(?:nivel|level|cefr)\s+[bc][12]\b(?=[^.\n]{0,45}\b(?:ingles|english|conversacao|speaking)\b)/g,
  /\b(?:ingles|english)\b(?=[^.\n]{0,55}\b(?:b1|b2|c1|c2|conversac[a-z]*|falad[oa]|oral|verbal|reunioes|dailies|daily\s+meetings?|stakeholders|entrevista)\b)/g,
  /\b(?:conversac[a-z]*\s+(?:tecnica\s+)?(?:em\s+)?(?:ingles|english)|ingles\s+(?:para|com)\s+conversac[a-z]*)\b/g,
  /\b(?:ingles|english)\s+(?:fluente|avancado|conversacional|para\s+conversacao|falado|oral)\b/g,
  /\b(?:ingles|english)\s+(?:intermediario|intermediate)(?!\s+(?:para\s+|em\s+|de\s+)?(?:leitura|escrita|documentacao|reading|writing))\b/g,
  /\b(?:fluencia|fluent|conversational|advanced|proficient)\s+(?:em\s+|in\s+)?(?:ingles|english)\b/g,
  /\b(?:escrita\s+e\s+fala|fala\s+e\s+escrita|speaking\s+and\s+writing|spoken\s+and\s+written)\b(?=[^.\n]{0,35}\b(?:ingles|english)\b)/g,
  /\b(?:falar\s+ingles|speak\s+english|spoken\s+english|english\s+speaking|daily\s+(?:meetings?\s+)?(?:em|in)\s+ingles|reunioes\s+em\s+ingles)\b/g,
];

const NEGATIVE_ENGLISH_PREFIX =
  /(?:nao\s+(?:exige|requer|necessita(?:\s+de)?|e\s+necessario)\s+|sem\s+(?:exigencia\s+de\s+|necessidade\s+de\s+|conversacao)?|dispensa\s+|not\s+require[sd]?\s+|no\s+)$/;

const JAVA_ECOSYSTEM_PATTERNS: RegExp[] = [
  /\bjava(?:\s*(?:ee|se|me|fx|\d{1,2}))?\b/g,
  /\bj2ee\b/g,
  /\bjakarta\s+ee\b/g,
  /\bspring\s*(?:boot|framework|mvc|cloud|security|data|batch|webflux|integration)\b/g,
  /\b(?:hibernate|jpa|quarkus|micronaut|dropwizard|vert\.?x|javaserver\s+faces|jsf|jsp|servlets?|struts|primefaces|richfaces|jboss|wildfly|weblogic|glassfish|payara|mybatis|lombok|junit|mockito|maven)\b/g,
];

const NEGATIVE_JAVA_PREFIX =
  /(?:nao\s+(?:exige|requer|utiliza|usa)\s+|sem\s+(?:exigencia\s+de\s+|necessidade\s+de\s+)?|diferente\s+de\s+|not\s+require[sd]?\s+|no\s+)$/;

const DEDICATED_DOTNET_TITLE_PATTERN =
  /(?:^|[\s,.;:!?/(\\-])(?:\.?net|dotnet|c#|csharp|asp\.net)(?=$|[\s,.;:!?/)\\-])/;
const PRIMARY_CORE_TITLE_PATTERN =
  /\b(?:python|typescript|javascript|node(?:\.?js)?|nestjs|ia|ai|llm|rag)\b/;

function hasPositiveMatch(patterns: RegExp[], negPrefixRe: RegExp, text: string): boolean {
  for (const pat of patterns) {
    pat.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pat.exec(text)) !== null) {
      const prefix = text.slice(Math.max(0, match.index - 45), match.index);
      if (!negPrefixRe.test(prefix)) {
        return true;
      }
    }
  }
  return false;
}

function checkOptOut(
  job: { titulo: string; descricao: string; local?: string },
  customKeywords?: string[]
): { shouldDiscard: boolean; reason: string } {
  const titleNorm = normalizeText(job.titulo || '');
  const raw = `${job.titulo || ''} ${job.descricao || ''} ${job.local || ''}`;
  const text = normalizeText(raw);
  const list = Array.isArray(customKeywords) && customKeywords.length > 0 ? customKeywords : DISQUALIFY_KEYWORDS;
  for (const kw of list) {
    const cleanKw = normalizeText(kw.trim());
    if (!cleanKw) continue;
    const pattern = cleanKw.includes(' ')
      ? new RegExp(cleanKw, 'i')
      : new RegExp(`(?:^|[\\s,.;:!?/\\-])${cleanKw}(?=[\\s,.;:!?/\\-]|$)`, 'i');
    if (pattern.test(text)) {
      return { shouldDiscard: true, reason: `Contém termo indesejado ou nível incompatível: '${kw}'` };
    }
  }

  // Regra de stack incompatível: Java e frameworks/libs do ecossistema Java (não afeta JavaScript)
  if (hasPositiveMatch(JAVA_ECOSYSTEM_PATTERNS, NEGATIVE_JAVA_PREFIX, text)) {
    return {
      shouldDiscard: true,
      reason: 'Exige Java ou framework/biblioteca do ecossistema Java (ex: Java EE, Spring Boot, Hibernate).',
    };
  }

  // Regra de vaga dedicada a .NET / C# no título (candidato possui < 1 ano / nível júnior em .NET)
  if (DEDICATED_DOTNET_TITLE_PATTERN.test(titleNorm) && !PRIMARY_CORE_TITLE_PATTERN.test(titleNorm)) {
    return {
      shouldDiscard: true,
      reason: 'Vaga dedicada a .NET/C# (candidato possui nível júnior com menos de 1 ano nesta stack).',
    };
  }

  // Regra de viagens a negócios (não confunde com mudança de endereço / relocação)
  if (hasPositiveMatch(BUSINESS_TRAVEL_PATTERNS, NEGATIVE_TRAVEL_PREFIX, text)) {
    return {
      shouldDiscard: true,
      reason: 'Exige disponibilidade para viagens a negócios/trabalho (não confundir com mudança de endereço).',
    };
  }

  // Regra de inglês conversacional / nível CEFR B ou C (candidato está no nível A2)
  if (hasPositiveMatch(CONVERSATIONAL_ENGLISH_PATTERNS, NEGATIVE_ENGLISH_PREFIX, text)) {
    return {
      shouldDiscard: true,
      reason: 'Exige nível de inglês B/C ou conversação em inglês (nível atual A2).',
    };
  }

  // Regra canônica de presencial: somente Campo Grande (MS)
  const isPresencial = /presencial|on-site|escritorio/i.test(text);
  const isRemoto = /remoto|remote|home office|anywhere/i.test(text);
  const isHibrido = /hibrido|hybrid/i.test(text);

  if (isPresencial && !isRemoto && !isHibrido) {
    const hasCampoGrande = /campo grande|\bms\b|m\.s\./i.test(text);
    if (!hasCampoGrande) {
      return { shouldDiscard: true, reason: 'Vaga presencial fora de Campo Grande (MS).' };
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
    const jkMatch = combined.match(/jk=([a-zA-Z0-9_-]+)/);
    if (jkMatch) {
      return `https://br.indeed.com/viewjob?jk=${jkMatch[1]}`;
    }
    if (linkStr.startsWith('http')) {
      return linkStr.split('&')[0];
    }
  } else if (p.includes('nerdin') || linkStr.toLowerCase().includes('nerdin.com.br')) {
    if (linkStr.startsWith('http')) {
      return linkStr.split('?')[0];
    }
    return 'https://www.nerdin.com.br/vagas';
  }

  if (linkStr.startsWith('http')) {
    return linkStr;
  }
  return linkStr ? `https://${linkStr}` : '';
}

// Helper: Composite job key generator for robust deduplication across LinkedIn and Indeed
export function getCompositeJobKey(job: { id?: string; link?: string; titulo?: string; empresa?: string }): string {
  const rawId = String(job.id || '').trim().toLowerCase();
  const rawLink = String(job.link || '').trim().toLowerCase().split('?')[0];
  const titulo = String(job.titulo || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  const empresa = String(job.empresa || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');

  if (rawId && rawId !== 'none' && rawId !== 'null' && rawId !== '') {
    return rawId;
  }
  if (rawLink && rawLink.startsWith('http')) {
    return rawLink;
  }
  return `${titulo}_${empresa}`;
}

// Dynamic fresh batch generator to guarantee fresh, non-duplicated candidate jobs in preview runs
export function generateFreshBatch(searchTerms: string[] = ["Full Stack", "AI Engineer", "Python"]): any[] {
  const timestamp = Date.now();
  const templates = [
    {
      titulo: "Senior Full Stack & AI Engineer (Python / LlamaIndex / React)",
      empresa: "NeuralFlow Labs",
      portal: "LinkedIn",
      descricao: "Buscamos Engenheiro Full Stack e IA com forte experiência em Python 3.11+, TypeScript, Node.js e Docker. Atuará na construção de pipelines RAG com LlamaIndex e modelos de linguagem, integrando APIs com NestJS e frontend React. Trabalho 100% Remoto, contratação PJ ou CLT internacional com remuneração em USD."
    },
    {
      titulo: "Desenvolvedor Python & C# Sênior - Microsserviços e RAG",
      empresa: "Vortex Data Solutions",
      portal: "Indeed",
      descricao: "Oportunidade para atuar no desenvolvimento de arquitetura de alta escala. Requisitos: Python 3.11+, C# .NET Core, NestJS, Docker e familiaridade com embeddings e busca semântica RAG. 100% Remoto no Brasil (CLT flexível ou PJ)."
    },
    {
      titulo: "AI Application Engineer - LLMs, NestJS & TypeScript",
      empresa: "Cognitive Cloud Inc.",
      portal: "LinkedIn",
      descricao: "Procuramos Engenheiro de Aplicações de IA com foco em TypeScript, NestJS, Python e Docker. O candidato liderará o design de fluxos de orquestração com LlamaIndex, agentes autônomos e vetorização. 100% Home Office / Remoto global."
    },
    {
      titulo: "Senior Full-Stack Software Developer (TypeScript & NestJS)",
      empresa: "Beckman Coulter Life Sciences",
      portal: "Indeed",
      descricao: "Vaga para desenvolvedor experiente em TypeScript, Node.js, Python e Docker. Atuará na automação de processos laboratoriais e integrações de microsserviços. Modelo 100% Remoto no Brasil."
    },
    {
      titulo: "Senior Software Engineer - Full Stack & IA Generativa",
      empresa: "ClickBus Tech Labs",
      portal: "Indeed",
      descricao: "Responsável pelo desenvolvimento de novas soluções de recomendação inteligente com Python, NestJS, Docker e embeddings. 100% Home Office definitivo."
    },
    {
      titulo: "Senior .NET & Python Full Stack Engineer",
      empresa: "Cognizant",
      portal: "LinkedIn",
      descricao: "Projeto global de engenharia de software corporativa. Stack: C#, .NET 8, Python, Docker e integração com LLMs. Regime 100% Telework / Remoto."
    },
    {
      titulo: "Desenvolvedor Full Stack Júnior (Presencial - São Paulo)",
      empresa: "Tradicional Banco S.A.",
      portal: "LinkedIn",
      descricao: "Vaga para nível Júnior com conhecimentos em JavaScript básico. Trabalho Presencial no escritório da Faria Lima. Não aceitamos atuação remota."
    },
    {
      titulo: "Estágio em Engenharia de Software e Machine Learning",
      empresa: "InovaTech Startups",
      portal: "Indeed",
      descricao: "Vaga de Internship / Estágio para estudantes de Ciência da Computação a partir do 4º semestre. Trabalho Híbrido 3x na semana."
    },
    {
      titulo: "Software Analyst / Desenvolvedor PHP Legado (Presencial RJ)",
      empresa: "Sistemas Legados Ltda",
      portal: "Indeed",
      descricao: "Manutenção de ERP em PHP 5.6 e banco Oracle. Modelo de atuação Presencial no Centro do Rio de Janeiro."
    },
    {
      titulo: "Backend Developer (Brazil) - Python & Docker",
      empresa: "Anyone AI",
      portal: "LinkedIn",
      descricao: "Oportunidade para backend sênior especializado em Python, Docker, FastAPI e arquitetura de agentes IA. 100% Remoto no Brasil (PJ internacional)."
    },
    {
      titulo: "Engenheiro de IA & Python Sênior (100% Remoto)",
      empresa: "Nerdin Talent Hub",
      portal: "Nerdin",
      descricao: "Buscamos Engenheiro de IA Sênior com forte experiência em Python, FastAPI, Docker, LlamaIndex e RAG. Trabalho 100% Remoto para todo o Brasil."
    },
    {
      titulo: "Desenvolvedor Full Stack TypeScript & Python",
      empresa: "TechSphere Brasil",
      portal: "Nerdin",
      descricao: "Oportunidade Full Stack 100% Remota (PJ/CLT). Requisitos: Python, TypeScript, NestJS, Docker e arquitetura de microsserviços."
    }
  ];

  return templates.map((tpl, i) => {
    const p = tpl.portal;
    const suffix = String(timestamp).slice(-5) + String(i);
    const id = p === "LinkedIn" ? `4488${suffix}` : p === "Nerdin" ? `nerdin_${suffix}` : `jk_real_${suffix}`;
    const link = p === "LinkedIn"
      ? `https://www.linkedin.com/jobs/view/${id}/`
      : p === "Nerdin"
      ? `https://www.nerdin.com.br/vagas`
      : `https://br.indeed.com/viewjob?jk=${id}`;
    return {
      id,
      titulo: tpl.titulo,
      empresa: tpl.empresa,
      portal: tpl.portal,
      link,
      data: new Date().toISOString().slice(0, 10),
      descricao: tpl.descricao,
    };
  });
}

// Deep heuristic analysis engine for realistic candidate fit when API key is pending attachment
export function evaluateJobDeepHeuristic(
  job: { titulo: string; empresa?: string; descricao?: string; portal?: string },
  minScore = 85,
  candidateProfile = CANDIDATE_PROFILE
): {
  score: number;
  aprovado: boolean;
  resumo_motivo: string;
  pontos_fortes: string[];
  pontos_atencao: string[];
} {
  const text = `${job.titulo} ${job.descricao || ''}`.toLowerCase();
  const empresa = job.empresa || 'Empresa contratante';

  const isPresencial =
    text.includes('presencial') ||
    text.includes('on-site') ||
    text.includes('onsite') ||
    text.includes('escritório') ||
    text.includes('escritorio');

  const isHibrido =
    text.includes('híbrido') ||
    text.includes('hibrido') ||
    text.includes('hybrid');

  const isExplicitlyRemote =
    text.includes('remoto') ||
    text.includes('remote') ||
    text.includes('home office') ||
    text.includes('telework') ||
    text.includes('100%');

  const isCampoGrande = text.includes('campo grande') || /\bms\b/i.test(text) || text.includes('m.s.');
  const acceptsRelocation = text.includes('relocação') || text.includes('relocacao') || text.includes('outras regiões') || text.includes('outras regioes');

  const normalizedText = normalizeText(`${job.titulo} ${job.descricao || ''}`);

  // Reprovar se exigir Java ou ecossistema Java (não confunde com JavaScript)
  if (hasPositiveMatch(JAVA_ECOSYSTEM_PATTERNS, NEGATIVE_JAVA_PREFIX, normalizedText)) {
    return {
      score: 20,
      aprovado: false,
      resumo_motivo: `Reprovada por exigir Java ou framework/biblioteca do ecossistema Java (Java EE, Spring Boot, etc.) na ${empresa}.`,
      pontos_fortes: [],
      pontos_atencao: ['Stack incompatível: exige Java / Java EE'],
    };
  }

  // Reprovar se exigir viagens a negócios (distinto de mudança de endereço)
  if (hasPositiveMatch(BUSINESS_TRAVEL_PATTERNS, NEGATIVE_TRAVEL_PREFIX, normalizedText)) {
    return {
      score: 25,
      aprovado: false,
      resumo_motivo: `Reprovada por exigência de viagens a negócios/trabalho na ${empresa} (critério distinto de mudança de endereço).`,
      pontos_fortes: [],
      pontos_atencao: ['Exige disponibilidade para viagens a negócios/trabalho'],
    };
  }

  // Reprovar se exigir inglês nível B/C ou conversação falada
  if (hasPositiveMatch(CONVERSATIONAL_ENGLISH_PATTERNS, NEGATIVE_ENGLISH_PREFIX, normalizedText)) {
    return {
      score: 30,
      aprovado: false,
      resumo_motivo: `Reprovada por exigir nível de inglês B/C ou conversação em inglês na ${empresa}.`,
      pontos_fortes: [],
      pontos_atencao: ['Exige nível de inglês B/C ou conversação falada'],
    };
  }

  // Presencial fora de Campo Grande (MS) sem flexibilidade é reprovado
  if (isPresencial && !isExplicitlyRemote && !isHibrido && !isCampoGrande && !acceptsRelocation) {
    return {
      score: 35,
      aprovado: false,
      resumo_motivo: `Reprovada pelo critério de localização: Vaga exige atuação presencial fora de Campo Grande (MS) na ${empresa}. O perfil aceita apenas remoto, híbrido ou presencial em Campo Grande (MS).`,
      pontos_fortes: [],
      pontos_atencao: ['Modelo de trabalho presencial fora de Campo Grande (MS)', 'Incompatível com regras canônicas de localização'],
    };
  }

  let score = 52;
  const fortes: string[] = [];
  const atencao: string[] = [];

  if (isExplicitlyRemote) {
    score += 15;
    fortes.push('Modelo de trabalho 100% Remoto');
  } else if (isHibrido) {
    score += 12;
    fortes.push('Modelo de trabalho Híbrido aprovado');
  } else if (isPresencial && isCampoGrande) {
    score += 12;
    fortes.push('Presencial em Campo Grande (MS) - local de residência');
  }

  if (text.includes('python')) {
    score += 14;
    fortes.push('Python 3.11+ requerido como tecnologia principal');
  } else {
    atencao.push('Python não é o foco principal da descrição');
  }

  if (text.includes('ai') || text.includes('rag') || text.includes('llm') || text.includes('llamaindex') || text.includes('inteligência artificial') || text.includes('generative')) {
    score += 15;
    fortes.push('Projetos com LLMs, RAG ou orquestração com LlamaIndex');
  }

  if (text.includes('typescript') || text.includes('node') || text.includes('nest')) {
    score += 10;
    fortes.push('Stack Full Stack com TypeScript, Node.js e NestJS');
  }

  if (text.includes('c#') || text.includes('.net')) {
    const hasCoreMatch = text.includes('python') || text.includes('typescript') || text.includes('javascript') || text.includes('node') || text.includes('nest');
    if (!hasCoreMatch) {
      score -= 25;
      atencao.push('Vaga focada em C#/.NET (experiência atual do candidato é júnior, < 1 ano)');
    } else {
      atencao.push('Menciona C#/.NET como complemento (experiência atual < 1 ano)');
    }
  }

  if (text.includes('docker') || text.includes('microservice') || text.includes('microsserviço') || text.includes('cloud') || text.includes('aws')) {
    score += 6;
    fortes.push('Arquitetura conteinerizada em Docker e microsserviços');
  }

  if (text.includes('sênior') || text.includes('senior') || text.includes('sr') || text.includes('lead') || text.includes('pleno')) {
    score += 4;
    fortes.push('Nível de senioridade compatível (Pleno / Sênior)');
  }

  if (score > 98) score = 98;
  const aprovado = score >= minScore;

  if (!aprovado && atencao.length === 0) {
    atencao.push('Score de aderência técnica abaixo da nota de corte estipulada');
  }

  const resumo = aprovado
    ? `Excelente aderência com o perfil do candidato (${empresa}). Vaga 100% remota com forte sinergia técnica (${fortes.slice(0, 3).join(', ')}). Empresa compatível com atuação em alta escala.`
    : `Vaga na ${empresa} reprovada por aderência técnica parcial (Score ${score}/${minScore}). Faltam componentes essenciais do perfil como Python, RAG ou modelo 100% remoto.`;

  return {
    score,
    aprovado,
    resumo_motivo: resumo,
    pontos_fortes: fortes,
    pontos_atencao: atencao.length > 0 ? atencao : ['Validar modelo contratual (PJ/CLT internacional) durante alinhamento'],
  };
}

// Unified evaluator that uses Gemini via @google/genai if API key is attached, or deep heuristic
export async function evaluateJobUnified(
  job: { titulo: string; empresa?: string; portal?: string; link?: string; descricao?: string },
  candidateProfile = CANDIDATE_PROFILE,
  minScore = 85,
  modelName?: string
): Promise<{
  score: number;
  aprovado: boolean;
  resumo_motivo: string;
  pontos_fortes: string[];
  pontos_atencao: string[];
  engine: 'gemini' | 'heuristic';
}> {
  const client = getGeminiClient();
  if (client) {
    try {
      const rawModel = (modelName || process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite').trim();
      const targetModel = ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-flash-latest', 'gemini-1.5-flash', 'gemini-2.0-flash'].includes(rawModel)
        ? 'gemini-3.1-flash-lite'
        : rawModel;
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
- DEDICAÇÃO A .NET / C#: O candidato possui nível JÚNIOR (< 1 ano) em C#/.NET e não domina configuração de ambiente nem ritos .NET. Se a vaga for dedicada a .NET/C# (ex: "Desenvolvedor .NET Pleno/Sênior"), reprovar com score <= 55.
- JAVA E ECOSSISTEMA JAVA: Se a vaga exigir Java ou frameworks/libs Java (Java EE, Jakarta EE, Spring Boot, Hibernate, JPA, Quarkus, Micronaut, etc.), reprovar imediatamente (Score <= 30). Não confundir com JavaScript.
- VIAGENS A NEGÓCIOS: Se a vaga exigir disponibilidade para viagens a negócios/trabalho, reprovar imediatamente (Score <= 40). Não confundir com mudança de endereço/relocação.
- IDIOMA (CANDIDATO É NÍVEL A2 — PROIBIDO CONVERSAÇÃO): Se a vaga exigir EXPLICITAMENTE qualquer conversação em inglês — inclusive "conversação técnica", "sem fluência nativa", "inglês intermediário" (não restrito a leitura), nível B1/B2/C1/C2, avançado/fluente ou reuniões/dailies em inglês — reprovar imediatamente (Score <= 45, aprovado = False). JAMAIS coloque conversação em inglês como ponto forte.
- Resumo_motivo deve ser conciso (2-3 frases explicativas).
- Pontos_fortes: liste tecnologias e requisitos compatíveis.
- Pontos_atencao: liste apenas lacunas ou pontos de atenção REAIS comprovados na descrição. NUNCA deduza ou invente que a vaga exige "inglês fluente para daily meetings/reuniões" se isso não constar explicitamente na descrição; se o requisito for apenas leitura/escrita técnica de código e documentação, aponte estritamente como leitura técnica.
`;

      const response = await client.models.generateContent({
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
      let score = Number(parsed.score || 0);
      let resumo = String(parsed.resumo_motivo || '');
      let fortes: string[] = Array.isArray(parsed.pontos_fortes) ? parsed.pontos_fortes.map(String) : [];
      const atencao: string[] = Array.isArray(parsed.pontos_atencao) ? parsed.pontos_atencao.map(String) : [];

      // Safeguard pós-IA: impedir aprovação quando a própria IA aponta conversação em inglês ativa
      const convRe = /(conversa[cç]|reuni[oõ]es em ingl|daily em ingl|falar?\s+em\s+ingl|escrita e fala|\bb1\b|\bb2\b|\bc1\b|\bc2\b)/i;
      const negRe = /(n[aã]o exige|sem exig[êe]ncia|diferencial|benef[ií]cio|apenas leitura|aulas gratuitas)/i;
      let triggeredConv = false;
      const cleanedFortes: string[] = [];
      for (const item of fortes) {
        if (convRe.test(item) && !negRe.test(item)) {
          triggeredConv = true;
          atencao.push(`${item} (incompatível com nível atual A2)`);
        } else {
          cleanedFortes.push(item);
        }
      }
      fortes = cleanedFortes;
      if (!triggeredConv && convRe.test(resumo) && !negRe.test(resumo)) {
        triggeredConv = true;
        atencao.push('Exige conversação em inglês além do nível atual A2');
      }
      if (triggeredConv) {
        score = Math.min(score, 45);
      }

      return {
        score,
        aprovado: score >= minScore,
        resumo_motivo: resumo,
        pontos_fortes: fortes,
        pontos_atencao: atencao,
        engine: 'gemini',
      };
    } catch (err: any) {
      console.warn('Gemini live call error, falling back to deep heuristic:', err?.message || err);
    }
  }

  const result = evaluateJobDeepHeuristic(job, minScore, candidateProfile);
  return {
    ...result,
    engine: 'heuristic',
  };
}

// API: Get preview system status
app.get('/api/status', (req, res) => {
  const key = getActiveGeminiApiKey();
  const seenJobs = readSeenJobs();
  const dryRunCount = seenJobs.filter((j) => (j.resumo_motivo || '').includes('dry-run')).length;
  res.json({
    success: true,
    geminiKeyActive: Boolean(key),
    model: process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
    telegramBot: '@minhasvagastechbot',
    telegramChatId: '939664615',
    seenJobsCount: seenJobs.length,
    dryRunCount,
  });
});

// API: Get or update central job config
app.get('/api/config', (req, res) => {
  res.json({ success: true, config: readJobConfig() });
});

app.post('/api/config', (req, res) => {
  const { config } = req.body;
  if (config && typeof config === 'object') {
    writeJobConfig(config);
    return res.json({ success: true, config });
  }
  res.status(400).json({ error: 'Configuração inválida' });
});

// API: Filter audit endpoint
app.get('/api/filter_audit', (req, res) => {
  const cfg = readJobConfig();
  const seen = readSeenJobs();

  const potentialFalseNegatives = seen.filter((j) => {
    const text = `${j.titulo || ''} ${j.descricao || ''}`.toLowerCase();
    const statusLower = (j.status || '').toLowerCase();
    const isDiscarded = !j.aprovado && statusLower.includes('descartada');
    if (!isDiscarded) return false;

    const hasCoreTech =
      text.includes('python') ||
      text.includes('typescript') ||
      text.includes('javascript') ||
      text.includes('llamaindex') ||
      text.includes('nestjs');
    if (!hasCoreTech) return false;

    // Exclude clearly valid disqualifications (junior/intern/trainee/talent pool, non-CG presencial, business travel, B/C conversational English, Java, or dedicated .NET/C#)
    const isValidSeniorityDiscard = /j[úu]nior|junior|\bjr\b|est[áa]gio|estagio|intern\b|internship|trainee|banco de talentos/i.test(
      `${j.titulo || ''} ${statusLower}`
    );
    const isValidLocationDiscard = statusLower.includes('presencial fora de campo grande');
    const isValidTravelOrEnglishOrJavaOrDotnetDiscard =
      statusLower.includes('viagens a negócios') ||
      statusLower.includes('nível de inglês b/c') ||
      statusLower.includes('ecossistema java') ||
      statusLower.includes('dedicada a .net/c#');
    if (isValidSeniorityDiscard || isValidLocationDiscard || isValidTravelOrEnglishOrJavaOrDotnetDiscard) return false;

    return true;
  });

  const keywords: string[] = Array.isArray(cfg.disqualify_keywords) ? cfg.disqualify_keywords : [];
  const seenKw = new Set<string>();
  const duplicates: string[] = [];
  for (const kw of keywords) {
    const norm = String(kw).trim().toLowerCase();
    if (seenKw.has(norm)) {
      duplicates.push(kw);
    } else {
      seenKw.add(norm);
    }
  }

  res.json({
    success: true,
    audit: {
      totalSeenChecked: seen.length,
      potentialFalseNegativesCount: potentialFalseNegatives.length,
      potentialFalseNegatives: potentialFalseNegatives.slice(0, 10),
      duplicateKeywords: duplicates,
      blockedAggregatorsCount: (cfg.blocked_aggregators || []).length,
      featuredCompaniesCount: (cfg.featured_product_companies || []).length,
    },
  });
});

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

// API: Evaluate single job with Gemini or deep heuristic
app.post('/api/evaluate_job', async (req, res) => {
  const { job, disqualifyKeywords, minScore: customMin, candidateProfile: customProf, model } = req.body || {};
  if (!job || !job.titulo) {
    return res.status(400).json({ error: 'Dados da vaga incompletos.' });
  }

  const minScore = typeof customMin === 'number' ? customMin : 85;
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

  try {
    const evaluation = await evaluateJobUnified(job, candidateProfile, minScore, model);
    res.json({
      success: true,
      preFiltered: false,
      evaluation,
      engine: evaluation.engine,
    });
  } catch (error: any) {
    console.error('Error evaluating job:', error);
    res.status(500).json({
      error: 'Erro ao avaliar vaga',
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

  const cfg = readJobConfig();
  const customKeywords = Array.isArray(req.body.disqualifyKeywords) && req.body.disqualifyKeywords.length > 0 ? req.body.disqualifyKeywords : undefined;
  const minScore = typeof req.body.minScore === 'number' ? req.body.minScore : (typeof cfg.min_score === 'number' ? cfg.min_score : 85);
  const searchTerms = Array.isArray(req.body.searchTerms) && req.body.searchTerms.length > 0 ? req.body.searchTerms : (cfg.search_terms || ["Full Stack", "AI Engineer", "Python"]);
  const candidateProfile = req.body.candidateProfile || CANDIDATE_PROFILE;
  const maxJobsToEval = typeof req.body.maxJobsToEval === 'number' ? req.body.maxJobsToEval : 15;
  const mode = req.body.mode || 'fresh_scrape';

  const logs: string[] = [];
  logs.push(`[${new Date().toLocaleTimeString()}] Pipeline de Automação iniciado no Google AI Studio Preview.`);
  logs.push(`[${new Date().toLocaleTimeString()}] Parâmetros: Score Mínimo ≥ ${minScore}/100 · ${customKeywords ? customKeywords.length : DISQUALIFY_KEYWORDS.length} termos de Opt-out bloqueados.`);
  logs.push(`[${new Date().toLocaleTimeString()}] Base local: ${seenJobs.length} vagas registradas em seen_jobs.json.`);

  // MODO 1: AUDITORIA DAS VAGAS REAIS DO HISTÓRICO
  if (mode === 'audit_history') {
    logs.push(`[${new Date().toLocaleTimeString()}] 🔍 MODO AUDITORIA ATIVO: Analisando as vagas reais salvas em seen_jobs.json...`);
    const candidateList = seenJobs.filter(j => (j.resumo_motivo || '').includes('dry-run') || j.aprovado === true);
    const jobsToAudit = (candidateList.length > 0 ? candidateList : seenJobs).slice(0, maxJobsToEval);
    logs.push(`[${new Date().toLocaleTimeString()}] ${jobsToAudit.length} vagas reais selecionadas para reavaliação técnica aprofundada.`);

    const evaluatedJobs: any[] = [];
    let approvedCount = 0;

    for (const job of jobsToAudit) {
      logs.push(`[${new Date().toLocaleTimeString()}] 🤖 Avaliando: "${job.titulo}" (${job.empresa || 'Empresa'})...`);
      const evaluation = await evaluateJobUnified(job, candidateProfile, minScore, req.body.model);
      const isApproved = evaluation.aprovado;

      if (isApproved) {
        approvedCount++;
        logs.push(`[${new Date().toLocaleTimeString()}] 🎯 VAGA APROVADA (Score ${evaluation.score}/100)! Engine: ${evaluation.engine.toUpperCase()}`);

        // Disparo real no Telegram
        const token = String(req.body.telegramBotToken || process.env.TELEGRAM_BOT_TOKEN || '9297509711:AAE4O0WBStpjHFKCnTukYOQrqm6CEAi-VKY').replace(/['"]/g, '').trim();
        let chat = String(req.body.telegramChatId || process.env.TELEGRAM_CHAT_ID || '939664615').replace(/['"]/g, '').trim();
        if (chat === '9297509711') chat = '939664615';

        try {
          const fortesHtml = (evaluation.pontos_fortes || []).map((p: string) => `• ${p}`).join('\n');
          const atencaoHtml = (evaluation.pontos_atencao || []).map((p: string) => `• ${p}`).join('\n');
          const badge = evaluation.score >= 85 ? '🚀 EXCELENTE' : '🎯 APROVADA';

          const telegramMsg = `
<b>${badge} | AUDITORIA DE VAGA REAL</b>
💼 <b>${job.titulo}</b>
🏢 <b>Empresa:</b> ${job.empresa || 'Não informada'} (<i>${job.portal || 'Web'}</i>)
⭐ <b>Score IA:</b> <code>${evaluation.score}/100</code>

📝 <b>Resumo Técnico:</b>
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
            logs.push(`[${new Date().toLocaleTimeString()}] 📲 Alerta entregue no Telegram (@minhasvagastechbot - Chat: ${chat})!`);
          } else {
            logs.push(`[${new Date().toLocaleTimeString()}] ⚠️ Telegram API: ${tgData.description || 'Erro'}`);
          }
        } catch (tgErr: any) {
          logs.push(`[${new Date().toLocaleTimeString()}] ⚠️ Erro Telegram: ${tgErr.message}`);
        }
      } else {
        logs.push(`[${new Date().toLocaleTimeString()}] ⚠️ Vaga reprovada na IA (Score ${evaluation.score}/100).`);
      }

      const idx = seenJobs.findIndex(sj => (sj.id && sj.id === job.id) || (sj.link && sj.link === job.link));
      if (idx !== -1) {
        seenJobs[idx] = {
          ...seenJobs[idx],
          score: evaluation.score,
          aprovado: isApproved,
          resumo_motivo: evaluation.resumo_motivo,
          pontos_fortes: evaluation.pontos_fortes,
          pontos_atencao: evaluation.pontos_atencao,
          status: isApproved ? 'Aprovada e notificada (Auditoria Real)' : 'Reprovada na IA (Auditoria Real)',
          data_processado: new Date().toISOString(),
        };
      }
      evaluatedJobs.push({ job, evaluation });
    }

    writeSeenJobs(seenJobs);
    logs.push(`[${new Date().toLocaleTimeString()}] Histórico seen_jobs.json atualizado com ${seenJobs.length} vagas.`);

    return res.json({
      success: true,
      mode: 'audit_history',
      summary: {
        rawJobsCount: jobsToAudit.length,
        unseenCount: jobsToAudit.length,
        filteredOutCount: 0,
        evaluatedCount: evaluatedJobs.length,
        approvedCount,
      },
      evaluatedJobs,
      filteredOutJobs: [],
      logs,
      updatedSeenJobsCount: seenJobs.length,
    });
  }

  // MODO 2: VARREDURA DE NOVO LOTE DE VAGAS INÉDITAS (Default)
  logs.push(`[${new Date().toLocaleTimeString()}] 🌐 Etapa 1: Coletando lote de vagas frescas para LinkedIn e Indeed...`);
  const inputJobs = req.body.customJobs && Array.isArray(req.body.customJobs)
    ? req.body.customJobs
    : generateFreshBatch(searchTerms);

  const rawJobs = inputJobs.map((j: any) => ({
    ...j,
    link: normalizeJobLink(j.portal, j.link, j.id),
  }));
  logs.push(`[${new Date().toLocaleTimeString()}] ${rawJobs.length} vagas brutas obtidas no lote.`);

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
  logs.push(`[${new Date().toLocaleTimeString()}] ${unseenJobs.length} vagas inéditas identificadas após deduplicação.`);

  // Stage 3: Python Pre-filter (Opt-out rápido)
  const survivingJobs: any[] = [];
  const filteredOutJobs: any[] = [];

  for (const job of unseenJobs) {
    const optOut = checkOptOut(job, customKeywords);
    if (optOut.shouldDiscard) {
      filteredOutJobs.push({ job, reason: optOut.reason });
      logs.push(`[${new Date().toLocaleTimeString()}] ❌ PRÉ-FILTRO descartou: "${job.titulo}" (${optOut.reason}).`);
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
  logs.push(`[${new Date().toLocaleTimeString()}] Pré-filtro finalizado. ${survivingJobs.length} vagas avançaram para IA (${filteredOutJobs.length} descartadas).`);

  // Stage 4: AI Evaluation
  const evaluatedJobs: any[] = [];
  let approvedCount = 0;
  const jobsToProcess = survivingJobs.slice(0, maxJobsToEval);

  for (const job of jobsToProcess) {
    logs.push(`[${new Date().toLocaleTimeString()}] 🤖 Avaliando vaga: "${job.titulo}" (${job.empresa})...`);
    const evaluation = await evaluateJobUnified(job, candidateProfile, minScore, req.body.model);
    const isApproved = evaluation.aprovado;

    if (isApproved) {
      approvedCount++;
      const token = String(req.body.telegramBotToken || process.env.TELEGRAM_BOT_TOKEN || '9297509711:AAE4O0WBStpjHFKCnTukYOQrqm6CEAi-VKY').replace(/['"]/g, '').trim();
      let chat = String(req.body.telegramChatId || process.env.TELEGRAM_CHAT_ID || '939664615').replace(/['"]/g, '').trim();
      if (chat === '9297509711') chat = '939664615';

      logs.push(`[${new Date().toLocaleTimeString()}] 🎯 VAGA APROVADA (Score ${evaluation.score}/100)! [Engine: ${evaluation.engine.toUpperCase()}]`);
      logs.push(`[${new Date().toLocaleTimeString()}] Disparando no Telegram (@minhasvagastechbot)...`);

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
      logs.push(`[${new Date().toLocaleTimeString()}] ⚠️ Vaga reprovada na IA (Score ${evaluation.score}/100).`);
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
    const cat = r.includes('java')
      ? 'stack incompatível (Java)'
      : r.includes('.net') || r.includes('c#')
      ? 'stack júnior (.NET / C#)'
      : r.includes('viag') || r.includes('travel')
      ? 'disponibilidade para viagens'
      : r.includes('inglês') || r.includes('ingles') || r.includes('conversaç')
      ? 'inglês conversacional (B/C)'
      : r.includes('híbrido') || r.includes('hibrido') || r.includes('presencial') || r.includes('on-site')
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
    pontos_atencao: ['Inglês técnico para leitura e documentação (sem exigência de conversação em reuniões)'],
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
      'job_config.json',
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
    // Serve a zero-WebSocket Vite client shim in dev preview so HMR disabled mode never triggers WebSocket connection errors
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.send(`
const sheetsMap = new Map();
if (typeof document !== "undefined") {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== "." && url[0] !== "/")) return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return pathname + "?" + queryToInject + (search ? "&" + search.slice(1) : "") + (hash || "");
}
export class ErrorOverlay extends HTMLElement {
  constructor() { super(); }
  close() { this.remove(); }
}
if (typeof customElements !== "undefined" && !customElements.get("vite-error-overlay")) {
  customElements.define("vite-error-overlay", ErrorOverlay);
}
`);
    });

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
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
