import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;

// Shared lazy-loaded Gemini client
let genAIClient: any = null;

function getGenAI() {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === "YOUR_GEMINI_API_KEY" || key === "MY_GEMINI_API_KEY" || key.trim() === "") {
    return null; // Return null so we can degrade gracefully into robust simulated responses
  }
  if (!genAIClient) {
    genAIClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return genAIClient;
}

// In-memory Database / State Storage representing Brazilian Patients + Consultations
let consultations = [
  {
    id: "c1",
    patient_name: "Ana Maria de Souza",
    patient_cpf: "123.456.789-00",
    patient_dob: "1988-05-14",
    patient_gender: "Feminino",
    status: "TRANSCRIBED",
    transcript: `[MÉDICO]: Bom dia, Ana Maria. Em que posso ajudar você hoje?
[PACIENTE]: Bom dia, doutor. Estou com uma dor de cabeça horrível há uns 3 dias já, e também sinto bastante enjoo.
[MÉDICO]: Lamento por isso. Essa dor de cabeça piora com a luz forte ou com barulhos altos?
[PACIENTE]: Sim, muito! Eu preciso ficar no quarto escuro. Especialmente a luz do dia me incomoda muito.
[MÉDICO]: Entendo. Tem histórico desse tipo de dor de cabeça forte na sua família? Algum parente?
[PACIENTE]: Minha mãe sofre bastante disso. Eu tomei dipirona ontem e hoje, mas alivou bem pouco, quase nada.
[MÉDICO]: Certo. Fizemos a sua medição de pressão arterial aqui, deu 120 por 80 mmHg. Seu exame neurológico básico físico está totalmente normal, sem alterações. Esse quadro clínico é muito compatível com enxaqueca (migrânea) com aura. De imediato, vou prescrever um medicamento específico chamado sumatriptano para as suas crises.
[PACIENTE]: Entendi, doutor. Preciso fazer algum exame agora?
[MÉDICO]: Não vejo indicação cirúrgica ou de urgência por ora. Vamos iniciar o tratamento e você retorna em 30 dias se as crises persistirem ou se não melhorar. Se surgirem novidades, procure o pronto atendimento.`,
    soap_status: "pending", // pending | generated | confirmed | rejected
    soap: null as any
  },
  {
    id: "c2",
    patient_name: "Carlos Eduardo Santos",
    patient_cpf: "987.654.321-11",
    patient_dob: "1975-10-22",
    patient_gender: "Masculino",
    status: "PROCESSING",
    transcript: "",
    soap_status: "pending",
    soap: null
  },
  {
    id: "c3",
    patient_name: "Beatriz Oliveira",
    patient_cpf: "456.789.123-22",
    patient_dob: "1994-01-30",
    patient_gender: "Feminino",
    status: "TRANSCRIBED",
    transcript: `[MÉDICO]: Olá, Beatriz. Como tem passado desde que ajustamos a medicação da sua pressão?
[PACIENTE]: Doutor, eu me senti bem melhor daquela pressão alta de cabeça, mas comecei a sentir umas tonturas estranhas de manhã quando me levanto.
[MÉDICO]: Entendo. Vamos verificar a sua pressão aqui no consultório. Está marcando 135 por 85 mmHg. Um valor aceitável, mas as tonturas merecem atenção. Vamos continuar com o seu anti-hipertensivo na mesma dose, porém é de suma importância colhermos exames de sangue para monitorar as taxas de eletrólitos (potássio, sódio) e como está a sua função renal.
[PACIENTE]: Combinado, doutor. Tenho tomado o remédio certinho, sem faltar nenhum dia.`,
    soap_status: "pending",
    soap: null
  }
];

// In-memory table for exam suggestions
// Category: 'laboratorial' | 'imagem' | 'funcional' | 'outro'
// Priority: 'alta' | 'media' | 'baixa'
// Status: 'sugerido' | 'aceito' | 'rejeitado' | 'editado'
let examSuggestions: Array<{
  id: string;
  consultation_id: string;
  exam_name: string;
  category: "laboratorial" | "imagem" | "funcional" | "outro";
  justification: string;
  hypothesis_ref: string;
  priority: "alta" | "media" | "baixa";
  status: "sugerido" | "aceito" | "rejeitado" | "editado";
  is_manual: boolean;
  created_at: string;
}> = [];

// ==========================================
// API REST ENDPOINTS
// ==========================================

// Simple audit log helper for human validation
const logAudit = (action: string, metadata: any) => {
  console.log(`[AUDIT LOG] [${new Date().toISOString()}] Action: ${action} | Details:`, JSON.stringify(metadata));
};

// 1. Get user details
app.get("/api/users/me", (req, res) => {
  res.json({
    id: "u1",
    name: "Dr. Eduardo Silva",
    crm: "123456-SP",
    specialty: "Medicina de Família e Comunidade",
    ehr_provider: "InterHealth EHR",
    email: "eduardo.silva@interhealth.com.br"
  });
});

// 2. Get all consultations
app.get("/api/consultations", (req, res) => {
  res.json(consultations.map(c => ({
    id: c.id,
    patient_name: c.patient_name,
    patient_cpf: c.patient_cpf,
    patient_dob: c.patient_dob,
    patient_gender: c.patient_gender,
    status: c.status,
    soap_status: c.soap_status,
    has_soap: !!c.soap
  })));
});

// 3. Get single consultation
app.get("/api/consultations/:id", (req, res) => {
  const item = consultations.find(c => c.id === req.params.id);
  if (!item) {
    return res.status(404).json({ error: "Consulta não encontrada" });
  }
  res.json(item);
});

// 4. Generate SOAP Prontuário Note using Gemini (POST /api/consultations/:id/soap/generate)
app.post("/api/consultations/:id/soap/generate", async (req, res) => {
  const consultation_id = req.params.id;
  const item = consultations.find(c => c.id === consultation_id);

  if (!item) {
    return res.status(404).json({ error: "Consulta não encontrada" });
  }

  if (item.status !== "TRANSCRIBED" || !item.transcript) {
    return res.status(409).json({ error: "Transcrição não disponível para esta consulta." });
  }

  logAudit("GENERATE_SOAP_REQUESTED", { consultation_id, patient_name: item.patient_name });

  const systemPrompt = `Você é um assistente médico especializado em documentação clínica brasileira.
Gere um prontuário eletrônico no formato SOAP estruturado com base na transcrição da consulta que lhe for fornecida.
Você deve retornar estritamente um objeto JSON válido, sem qualquer texto extra, preâmbulo, explicações ou blocos markdown.
Você deve seguir as normas brasileiras do CFM Resolução CFM 1.638/2002.

Campos que você deve preencher:
- subjetivo: Resumo do relato do paciente, queixa principal, história clínica relevante, intensidade e fatores agravantes ou atenuantes.
- objetivo: Dados aferidos, sinais vitais, achados de exame físico, ou exames trazidos.
- avaliacao: Diagnósticos aventados, raciocínio clínico para hipóteses sugeridas e justificativa médica.
- plano: Conduta médica prescrita, remédios (incluindo nome farmacológico, via de administração, dosagem e frequência se mencionados), recomendações de cuidados, encaminhamentos e critérios de retorno.
- cid: O código CID-10 primário mais aplicável ao diagnóstico final ou hipótese mais provável (Ex: "G43" ou "G43.9" para enxaqueca, "I10" para hipertensão essencial, "R51" para cefaleia).
- hipoteses_diagnosticas: Uma lista (máximo de 3 itens) com as hipóteses de diagnóstico formuladas na consulta (Ex: ["Enxaqueca com aura", "Cefaleia tensional"]).

Exemplo Few-Shot de Saída Esperada:
{
  "subjetivo": "Paciente relata dor de cabeça de forte intensidade há 3 dias, recorrente, associada a episódios de náusea e moderada fotofobia e fonofobia. Relata que a mãe também apresenta histórico de fortes cefaleias recorrentes.",
  "objetivo": "Pressão Arterial (PA) de 120/80 mmHg. Exame físico geral e exame neurológico detalhado sem alterações focais ou de alerta.",
  "avaliacao": "Hipótese de Migrânea (Enxaqueca) sem ou com aura, dado o caráter familiar, associação à fotofobia e náusea, e exame físico geral excelente.",
  "plano": "Prescrição direcionada de Sumatriptano 50mg, via oral, para episódios agudos de dor. Orientado repouso em ambiente escuro e silencioso. Retorno em 30 dias se ausência de controle ou agravamento.",
  "cid": "G43",
  "hipoteses_diagnosticas": ["Enxaqueca", "Cefaleia tensional"]
}`;

  const promptMessage = `Abaixo está a transcrição da consulta médica:
---------------------
${item.transcript}
---------------------

Gere o JSON do prontuário SOAP seguindo exatamente a especificação.`;

  try {
    const ai = getGenAI();

    if (ai) {
      // Direct call to Gemini 3.5 Flash using the @google/genai SDK
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: promptMessage,
        config: {
          systemInstruction: systemPrompt,
          temperature: 0.2,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subjetivo: { type: Type.STRING },
              objetivo: { type: Type.STRING },
              avaliacao: { type: Type.STRING },
              plano: { type: Type.STRING },
              cid: { type: Type.STRING },
              hipoteses_diagnosticas: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              }
            },
            required: ["subjetivo", "objetivo", "avaliacao", "plano", "cid", "hipoteses_diagnosticas"]
          }
        }
      });

      const responseText = response.text || "";
      let soapData;
      try {
        soapData = JSON.parse(responseText.trim());
      } catch (err) {
        // Fallback cleanup if JSON is wrapped in some markdown despite the schema
        const cleaned = responseText.replace(/```json/gi, "").replace(/```/g, "").trim();
        soapData = JSON.parse(cleaned);
      }

      item.soap = soapData;
      item.soap_status = "generated";

      logAudit("SOAP_GENERATED_SUCCESS", { consultation_id, soap: soapData });
      return res.status(202).json({
        consultation_id,
        soap: item.soap,
        soap_status: item.soap_status
      });

    } else {
      // ======================================================
      // SANDBOX FALLBACK SIMULATION (For offline / missing API key)
      // ======================================================
      console.warn("GEMINI_API_KEY is not defined. Falling back to sandbox clinical simulator.");

      // Delay to simulate AI thinking
      await new Promise(resolve => setTimeout(resolve, 1500));

      let simulatedSoap;
      if (consultation_id === "c1") {
        simulatedSoap = {
          subjetivo: "Paciente relata cefaleia de forte intensidade (escala de dor não informada) com evolução há cerca de 3 dias, acompanhada de enjoo constante. Refere sensibilidade acentuada à luminosidade (fotofobia) e barulhos (fonofobia), preferindo isolar-se em quarto escuro. Historicamente, cita que a genitora também é acometida por fortes cefaleias recorrentes. Fez uso autônomo de dipirona, obtendo alívio infrutífero e marginal.",
          objetivo: "Medição de Pressão Arterial (PA) confortável e normotensa em 120/80 mmHg. Exame físico sumário e avaliação neurológica de consultório básica sem nenhum achado ou déficit neurológico focal detectado.",
          avaliacao: "Hipótese diagnóstica primária de Enxaqueca com aura (Migrânea), secundada profissionalmente por Cefaleia do tipo tensional, dada a constância do repouso, sintomas fono-fotofóbicos, história materna confirmada e refratariedade à dipirona comum.",
          plano: "1. Prescrição direcionada de Sumatriptano 50mg, por via oral, administrando de imediato 1 comprimido ao início da aura ou cefaleia moderada.\n2. Medidas não-farmacológicas: orientações para repouso em ambiente com controle de luz e som durante crises agudas.\n3. Acompanhamento: orientado agendamento de retorno em consulta em até 30 dias para checar adesão e resposta. Se houver sinais de alarme neurológico, encaminhar à emergência.",
          cid: "G43.1",
          hipoteses_diagnosticas: ["Enxaqueca com aura", "Cefaleia tensional"]
        };
      } else {
        simulatedSoap = {
          subjetivo: "Paciente Beatriz relata bem-estar geral em relação aos sintomas anteriores de dor de cabeça por hipertensão após alteração medicamentosa. Contudo, relata novo início de tonturas recorrentes, com predomínio no período matinal logo ao levantar-se do leito.",
          objetivo: "Pressão Arterial aferida clinicamente em 135/85 mmHg. Exame cardiovascular normal, sem edema de membros inferiores ou sinais de hipofluxo sistêmico.",
          avaliacao: "Sintomatologia de tonturas a esclarecer, suspeitando-se de hipotensão ortostática inicial ou leve distúrbio eletrolítico induzido por fomento anti-hipertensivo ou vasodilatação.",
          plano: "1. Manutenção do atual fármaco anti-hipertensivo na dose atual.\n2. Solicitação de exames complementares de sangue para monitorização eletrolítica (Sódio, Potássio) e avaliação completa de Taxa de Filtração Glomerular e Ureia (função renal).\n3. Cuidados posturais: levantar-se da cama de maneira gradual e pausada.",
          cid: "R42",
          hipoteses_diagnosticas: ["Tontura e instabilidade postural", "Hipotensão ortostática induzida por fármaco"]
        };
      }

      item.soap = simulatedSoap;
      item.soap_status = "generated";

      logAudit("SOAP_GENERATED_SIMULATED", { consultation_id, soap: simulatedSoap });
      return res.status(202).json({
        consultation_id,
        soap: item.soap,
        soap_status: item.soap_status
      });
    }

  } catch (error: any) {
    console.error("AI Generation Error", error);
    return res.status(500).json({
      error: "Falha na geração do prontuário pela Inteligência Artificial. Por favor, verifique a sua chave de API nas configurações ou tente novamente de forma manual.",
      debug: error.message
    });
  }
});

// 5. Get current SOAP note status and content (GET /api/consultations/:id/soap)
app.get("/api/consultations/:id/soap", (req, res) => {
  const item = consultations.find(c => c.id === req.params.id);
  if (!item) {
    return res.status(404).json({ error: "Consulta não encontrada" });
  }
  if (!item.soap) {
    return res.status(404).json({ error: "SOAP ainda não gerado para esta consulta." });
  }
  res.json({
    consultation_id: item.id,
    soap: item.soap,
    soap_status: item.soap_status
  });
});

// 6. Confirm or Reject SOAP document (POST /api/consultations/:id/soap/confirm)
app.post("/api/consultations/:id/soap/confirm", (req, res) => {
  const consultation_id = req.params.id;
  const item = consultations.find(c => c.id === consultation_id);

  if (!item) {
    return res.status(404).json({ error: "Consulta não encontrada" });
  }

  const { action, subjetivo, objetivo, avaliacao, plano, cid, hipoteses_diagnosticas } = req.body;

  if (action === "reject") {
    logAudit("SOAP_REJECTED", { consultation_id });
    item.soap = null;
    item.soap_status = "rejected";
    // Also flush associated suggestions since SOAP of origin is dismissed
    examSuggestions = examSuggestions.filter(s => s.consultation_id !== consultation_id);
    return res.json({
      consultation_id,
      soap: null,
      soap_status: "rejected"
    });
  }

  if (action === "confirm") {
    if (!item.soap) {
      return res.status(400).json({ error: "Não há um prontuário gerado para confirmar." });
    }

    // Apply any customized edits chosen by the doctor (Human-in-the-loop)
    if (subjetivo !== undefined) item.soap.subjetivo = subjetivo;
    if (objetivo !== undefined) item.soap.objetivo = objetivo;
    if (avaliacao !== undefined) item.soap.avaliacao = avaliacao;
    if (plano !== undefined) item.soap.plano = plano;
    if (cid !== undefined) item.soap.cid = cid;
    if (hipoteses_diagnosticas !== undefined) item.soap.hipoteses_diagnosticas = hipoteses_diagnosticas;

    item.soap_status = "confirmed";

    logAudit("SOAP_CONFIRMED_BY_PHYSICIAN", { consultation_id, soap: item.soap });

    return res.json({
      consultation_id,
      soap: item.soap,
      soap_status: "confirmed"
    });
  }

  res.status(400).json({ error: "Ação de confirmação inválida (deve ser 'confirm' ou 'reject')" });
});

// 7. Generate assistive Exam Suggestions based on diagnostic hypotheses (POST /api/consultations/:id/exam-suggestions)
app.post("/api/consultations/:id/exam-suggestions", async (req, res) => {
  const consultation_id = req.params.id;
  const item = consultations.find(c => c.id === consultation_id);

  if (!item) {
    return res.status(404).json({ error: "Consulta não encontrada" });
  }

  if (item.soap_status !== "confirmed" || !item.soap) {
    return res.status(409).json({ error: "O prontuário SOAP precisa estar confirmado pelo médico antes de sugerir exames." });
  }

  logAudit("GENERATE_EXAMS_REQUESTED", { consultation_id, hypotheses: item.soap.hipoteses_diagnosticas });

  const systemPrompt = `Você é um assessor médico virtual em medicina do Brasil.
Você deve instruir o médico propondo exames de apoio diagnóstico adequados para as hipóteses indicadas no prontuário.
Você deve retornar estritamente um objeto JSON com formato estruturado, sem texto ou preâmbulo editorial.
Siga rigidamente as diretrizes clínicas de radiologia e patologia do CFM / AMB brasileiras.
O médico tomará a decisão humana de aceitar ou recusar cada exame. Você NÃO solicita nem prescreve diretamente.

Formato esperado de saída de exames associados às suas hipóteses clínicas formuladas:
Propriedades de cada sugestão:
- exam_name: Nome legível do exame em português do Brasil (Ex: "Hemograma completo", "Ultrassonografia de abdômen total").
- category: Deve ser EXATAMENTE um dos 4 tipos: "laboratorial", "imagem", "funcional" ou "outro".
- justification: Por que esse exame específico é recomendado para essa hipótese indicada? Detalhe o benefício clínico.
- hypothesis_ref: String que deve corresponder exatamente a uma das hipóteses de diagnóstico encontradas no SOAP.
- priority: Deve ser EXATAMENTE "alta", "media" ou "baixa" de acordo com o risco ou urgência.

Exemplo de Saída Esperada:
{
  "sugestoes": [
    {
      "exam_name": "Ressonância Magnética de Crânio",
      "category": "imagem",
      "justification": "Indicado para afastar causas secundárias estruturais intracranianas em cefaleias refratárias de surgimento agudo com fotofobia extrema.",
      "hypothesis_ref": "Enxaqueca com aura",
      "priority": "media"
    }
  ]
}`;

  const promptMessage = `Abaixo estão as hipóteses diagnósticas e avaliações do prontuário SOAP confirmado:
Avaliação Clínica: ${item.soap.avaliacao}
Código CID-10: ${item.soap.cid}
Hipóteses Diagnósticas: ${JSON.stringify(item.soap.hipoteses_diagnosticas)}

Crie sugestões de exames apropriadas associadas a essas hipóteses, sugerindo exames laboratoriais ou de imagem representativos. Máximo 6 sugestões.`;

  try {
    const ai = getGenAI();

    // Remove older suggestions for this specific consultation when regenerating
    examSuggestions = examSuggestions.filter(s => s.consultation_id !== consultation_id || s.is_manual);

    if (ai) {
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: promptMessage,
        config: {
          systemInstruction: systemPrompt,
          temperature: 0.2,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              sugestoes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    exam_name: { type: Type.STRING },
                    category: { type: Type.STRING },
                    justification: { type: Type.STRING },
                    hypothesis_ref: { type: Type.STRING },
                    priority: { type: Type.STRING }
                  },
                  required: ["exam_name", "category", "justification", "hypothesis_ref", "priority"]
                }
              }
            },
            required: ["sugestoes"]
          }
        }
      });

      const responseText = response.text || "";
      let payload;
      try {
        payload = JSON.parse(responseText.trim());
      } catch (err) {
        const cleaned = responseText.replace(/```json/gi, "").replace(/```/g, "").trim();
        payload = JSON.parse(cleaned);
      }

      // Map to proper database objects and bulk create
      const generated: any[] = (payload.sugestoes || []).map((s: any, idx: number) => ({
        id: `sug_${Date.now()}_${idx}`,
        consultation_id,
        exam_name: s.exam_name,
        category: ["laboratorial", "imagem", "funcional", "outro"].includes(s.category?.toLowerCase()) 
          ? s.category.toLowerCase() 
          : "outro",
        justification: s.justification || "Avaliação de diagnóstico diferencial clínico.",
        hypothesis_ref: s.hypothesis_ref || item.soap.hipoteses_diagnosticas[0] || "Geral",
        priority: ["alta", "media", "baixa"].includes(s.priority?.toLowerCase()) 
          ? s.priority.toLowerCase() 
          : "media",
        status: "sugerido",
        is_manual: false,
        created_at: new Date().toISOString()
      }));

      examSuggestions = [...examSuggestions, ...generated];

      logAudit("EXAM_SUGGESTIONS_SUCCESS", { consultation_id, count: generated.length });
      return res.status(202).json({
        suggestions: examSuggestions.filter(s => s.consultation_id === consultation_id),
        count: generated.length
      });

    } else {
      // ==========================================
      // SANDBOX MOCK SUGGESTIONS FALLBACK
      // ==========================================
      console.warn("GEMINI_API_KEY is not defined. Simulating exam recommendations.");
      await new Promise(resolve => setTimeout(resolve, 1200));

      let generated: any[] = [];
      if (consultation_id === "c1") {
        generated = [
          {
            id: `sug_${Date.now()}_0`,
            consultation_id,
            exam_name: "Hemograma completo com contagem de plaquetas",
            category: "laboratorial",
            justification: "Avaliação hematológica geral para excluir quadros infecciosos crônicos ou distúrbios de coagulação basais associados a enxaquecas recorrentes refratárias.",
            hypothesis_ref: "Enxaqueca com aura",
            priority: "media",
            status: "sugerido",
            is_manual: false,
            created_at: new Date().toISOString()
          },
          {
            id: `sug_${Date.now()}_1`,
            consultation_id,
            exam_name: "Glicemia de jejum",
            category: "laboratorial",
            justification: "Descartar oscilações metabólicas glicêmicas como fator disparador ou agravante de crises de migrânia recorrente de 3 dias.",
            hypothesis_ref: "Enxaqueca com aura",
            priority: "baixa",
            status: "sugerido",
            is_manual: false,
            created_at: new Date().toISOString()
          },
          {
            id: `sug_${Date.now()}_2`,
            consultation_id,
            exam_name: "Ressonância Magnética Computadorizada de Crânio",
            category: "imagem",
            justification: "Solicitação prudente para mapeamento estrutural e exclusão definitiva de anomalias vasculares ou compressões encefálicas perante queixa álgica refratária com fotofobia extrema.",
            hypothesis_ref: "Enxaqueca com aura",
            priority: "media",
            status: "sugerido",
            is_manual: false,
            created_at: new Date().toISOString()
          }
        ];
      } else {
        generated = [
          {
            id: `sug_${Date.now()}_0`,
            consultation_id,
            exam_name: "Dosagem de Potássio e Sódio Séricos",
            category: "laboratorial",
            justification: "Verificação obrigatória diante de queixa de tontura matinal reincidente, visando monitorar possíveis perdas ou desequilíbrios na hidratação ocasionados pelo fármaco anti-hipertensivo usado.",
            hypothesis_ref: "Tontura e instabilidade postural",
            priority: "alta",
            status: "sugerido",
            is_manual: false,
            created_at: new Date().toISOString()
          },
          {
            id: `sug_${Date.now()}_1`,
            consultation_id,
            exam_name: "Dosagem de Creatinina e Ureia (Filtração Glomerular)",
            category: "laboratorial",
            justification: "Controle da função de eliminação renal crítico para garantir a segurança no uso contínuo de anti-hipertensivos, descartando agravamentos crônicos ou agudizações silenciosas.",
            hypothesis_ref: "Hipotensão ortostática induzida por fármaco",
            priority: "alta",
            status: "sugerido",
            is_manual: false,
            created_at: new Date().toISOString()
          }
        ];
      }

      examSuggestions = [...examSuggestions, ...generated];

      logAudit("EXAM_SUGGESTIONS_SIMULATED", { consultation_id, count: generated.length });
      return res.status(202).json({
        suggestions: examSuggestions.filter(s => s.consultation_id === consultation_id),
        count: generated.length
      });
    }

  } catch (error: any) {
    console.error("AI Exam Suggestions Error", error);
    return res.status(500).json({
      error: "Falha na geração de sugestões de exame. Use o formulário abaixo para registrar os exames manualmente.",
      debug: error.message
    });
  }
});

// 8. Get current exam suggestions (GET /api/consultations/:id/exam-suggestions)
app.get("/api/consultations/:id/exam-suggestions", (req, res) => {
  const consultation_id = req.params.id;
  const filtered = examSuggestions.filter(s => s.consultation_id === consultation_id);
  res.json({
    consultation_id,
    suggestions: filtered,
    count: filtered.length
  });
});

// 9. Change individual suggestion status (accept / reject / edit) (PATCH /api/consultations/:id/exam-suggestions/:suggestionId)
app.patch("/api/consultations/:id/exam-suggestions/:suggestionId", (req, res) => {
  const { id, suggestionId } = req.params;
  const { status, exam_name } = req.body;

  const item = examSuggestions.find(s => s.id === suggestionId);
  if (!item) {
    return res.status(404).json({ error: "Sugestão de exame não encontrada." });
  }

  if (status !== undefined) {
    if (!["sugerido", "aceito", "rejeitado", "editado"].includes(status)) {
      return res.status(400).json({ error: "Status inválido. Tipos aceitos: sugerido | aceito | rejeitado | editado" });
    }
    item.status = status;
  }

  if (exam_name !== undefined) {
    item.exam_name = exam_name;
    item.status = "editado";
  }

  logAudit("EXAM_SUGGESTION_PATCHED", { suggestionId, status: item.status, name: item.exam_name });
  res.json(item);
});

// 10. Manually record an exam suggestion by the doctor (POST /api/consultations/:id/exam-suggestions/manual)
app.post("/api/consultations/:id/exam-suggestions/manual", (req, res) => {
  const consultation_id = req.params.id;
  const { exam_name, category, justification, hypothesis_ref, priority } = req.body;

  if (!exam_name || !category || !justification) {
    return res.status(400).json({ error: "Os campos de nome do exame, categoria e justificativa são obrigatórios." });
  }

  const manualSug: any = {
    id: `manual_${Date.now()}`,
    consultation_id,
    exam_name,
    category: ["laboratorial", "imagem", "funcional", "outro"].includes(category?.toLowerCase()) 
      ? category.toLowerCase() 
      : "outro",
    justification,
    hypothesis_ref: hypothesis_ref || "Registro Manual",
    priority: ["alta", "media", "baixa"].includes(priority?.toLowerCase()) 
      ? priority.toLowerCase() 
      : "media",
    status: "aceito", // Manual additions are accepted by default
    is_manual: true,
    created_at: new Date().toISOString()
  };

  examSuggestions.push(manualSug);

  logAudit("MANUAL_EXAM_SUGGESTION_ADDED", { consultation_id, exam_name });
  res.status(201).json(manualSug);
});

// ==========================================
// VITE DEV MIDDLEWARE AND SERVING STRATEGY
// ==========================================

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    // Development Mode
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    // Use Vite's middlewares (routes that are not APIs will hit Vite SPA)
    app.use(vite.middlewares);
  } else {
    // Production Mode
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[InterHealth Core Node Server] Running on http://localhost:${PORT}`);
  });
}

startServer();
