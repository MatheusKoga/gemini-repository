import React, { useState, useEffect } from 'react';
import { Consultation, ExamSuggestion, SOAPContent, SOAPStatus, DoctorUser } from './types';
import SOAPViewer from './components/consulta/SOAPViewer';
import ExamSuggestionCard from './components/consulta/ExamSuggestionCard';
import ClinicalDisclaimer from './components/consulta/ClinicalDisclaimer';
import { 
  FileText, 
  Sparkles, 
  User, 
  Clipboard, 
  Search, 
  CheckCircle2, 
  PlusCircle, 
  Activity, 
  Send, 
  AlertTriangle,
  ChevronRight,
  Shield,
  Clock,
  Heart,
  Layers,
  ArrowRight,
  UserCheck,
  Stethoscope,
  Info
} from 'lucide-react';

export default function App() {
  // Application active state
  const [doctor, setDoctor] = useState<DoctorUser | null>(null);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [activeConsultationId, setActiveConsultationId] = useState<string>("c1");
  const [activeConsultation, setActiveConsultation] = useState<Consultation | null>(null);
  const [soapData, setSoapData] = useState<SOAPContent | null>(null);
  const [soapStatus, setSoapStatus] = useState<SOAPStatus>('pending');
  
  // Exam suggestions state
  const [suggestions, setSuggestions] = useState<ExamSuggestion[]>([]);
  
  // Loading and feedback states
  const [loadingSoap, setLoadingSoap] = useState(false);
  const [loadingExams, setLoadingExams] = useState(false);
  const [updatingExamId, setUpdatingExamId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  // Active UI tab in workspace
  // 'transcript' | 'soap' | 'exams'
  const [activeTab, setActiveTab] = useState<'transcript' | 'soap' | 'exams'>('transcript');

  // Manual suggestion inline form open
  const [manualFormOpen, setManualFormOpen] = useState(false);
  const [manualExamName, setManualExamName] = useState("");
  const [manualCategory, setManualCategory] = useState<any>("laboratorial");
  const [manualPriority, setManualPriority] = useState<any>("media");
  const [manualJustification, setManualJustification] = useState("");
  const [manualHypothesis, setManualHypothesis] = useState("");

  // Load basic data upon initialization
  useEffect(() => {
    fetchDoctor();
    fetchConsultations();
  }, []);

  // Reload selected consultation data when id changes
  useEffect(() => {
    if (activeConsultationId) {
      fetchConsultationDetail(activeConsultationId);
    }
  }, [activeConsultationId]);

  const fetchDoctor = async () => {
    try {
      const res = await fetch('/api/users/me');
      const data = await res.json();
      setDoctor(data);
    } catch (err) {
      console.error("Error loading doctor information", err);
    }
  };

  const fetchConsultations = async () => {
    try {
      const res = await fetch('/api/consultations');
      const data = await res.json();
      setConsultations(data);
    } catch (err) {
      console.error("Error loading consultations list", err);
    }
  };

  const fetchConsultationDetail = async (id: string) => {
    setErrorMessage(null);
    setManualFormOpen(false);
    try {
      // 1. Fetch main record
      const res = await fetch(`/api/consultations/${id}`);
      if (!res.ok) throw new Error("Erro ao carregar consulta.");
      const data: Consultation = await res.json();
      setActiveConsultation(data);

      // 2. Fetch SOAP note if it exists
      const soapRes = await fetch(`/api/consultations/${id}/soap`);
      if (soapRes.ok) {
        const soapPayload = await soapRes.json();
        setSoapData(soapPayload.soap);
        setSoapStatus(soapPayload.soap_status);
      } else {
        // Clear if not exists yet
        setSoapData(null);
        setSoapStatus(data.soap_status || 'pending');
      }

      // 3. Fetch exam suggestions
      const examRes = await fetch(`/api/consultations/${id}/exam-suggestions`);
      if (examRes.ok) {
        const examsPayload = await examRes.json();
        setSuggestions(examsPayload.suggestions || []);
      } else {
        setSuggestions([]);
      }

    } catch (err: any) {
      console.error("Error loading consultation details", err);
      setErrorMessage("Não foi possível estabelecer contato com a base de dados central.");
    }
  };

  // Generate EMR SOAP notes
  const handleGenerateSoap = async () => {
    if (!activeConsultationId) return;
    setLoadingSoap(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/consultations/${activeConsultationId}/soap/generate`, {
        method: 'POST'
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Falha ao gerar prontuário SOAP.");
      }

      setSoapData(data.soap);
      setSoapStatus(data.soap_status);
      
      // Update the local list status as well
      setConsultations(prev => prev.map(c => c.id === activeConsultationId ? { ...c, soap_status: data.soap_status, has_soap: true } : c));
      
      // Focus on the newly generated SOAP tab
      setActiveTab('soap');

    } catch (err: any) {
      console.error("SOAP note generation error", err);
      setErrorMessage(err.message || "Serviço de geração provisoriamente sobrecarregado. Tente novamente.");
    } finally {
      setLoadingSoap(false);
    }
  };

  // Human-in-the-loop Confirm SOAP
  const handleConfirmSoap = async (edits?: Partial<SOAPContent>) => {
    if (!activeConsultationId || !soapData) return;
    setLoadingSoap(true);
    setErrorMessage(null);
    try {
      const payload = {
        action: 'confirm',
        ...edits
      };

      const res = await fetch(`/api/consultations/${activeConsultationId}/soap/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Falha ao confirmar o prontuário SOAP.");
      }

      setSoapData(data.soap);
      setSoapStatus(data.soap_status);
      
      // Sync list
      setConsultations(prev => prev.map(c => c.id === activeConsultationId ? { ...c, soap_status: 'confirmed' } : c));
      
      // Switch tab to Exam suggestions automatically as a delightful UX transition!
      setActiveTab('exams');

    } catch (err: any) {
      console.error("SOAP note confirmation error", err);
      setErrorMessage(err.message || "Não foi possível confirmar os dados clínicos, verifique as informações.");
    } finally {
      setLoadingSoap(false);
    }
  };

  // Reject / Clear SOAP
  const handleRejectSoap = async () => {
    if (!activeConsultationId) return;
    setLoadingSoap(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/consultations/${activeConsultationId}/soap/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reject' })
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Falha ao rejeitar prontuário.");
      }

      setSoapData(null);
      setSoapStatus('rejected');
      setSuggestions([]); // Flush exams as origin was rejected
      
      // Sync list
      setConsultations(prev => prev.map(c => c.id === activeConsultationId ? { ...c, soap_status: 'rejected', has_soap: false } : c));

    } catch (err: any) {
      console.error("SOAP reject error", err);
      setErrorMessage(err.message || "Erro de conexão ao rejeitar o prontuário.");
    } finally {
      setLoadingSoap(false);
    }
  };

  // Generate Assistive Exam suggestions using confirmed SOAP
  const handleGenerateExams = async () => {
    if (!activeConsultationId) return;
    setLoadingExams(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/consultations/${activeConsultationId}/exam-suggestions`, {
        method: 'POST'
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Não foi possível recomendar exames.");
      }

      setSuggestions(data.suggestions || []);
      
      // Seed default hypothesis reference for manual input form
      if (soapData && soapData.hipoteses_diagnosticas.length > 0) {
        setManualHypothesis(soapData.hipoteses_diagnosticas[0]);
      }

    } catch (err: any) {
      console.error("Exam recommendations error", err);
      setErrorMessage(err.message || "Serviço clínico de inteligência artificial de exames temporariamente instável.");
    } finally {
      setLoadingExams(false);
    }
  };

  // Patch exam suggestion status (Accept / Reject) with Optimistic updates
  const handlePatchExam = async (suggestionId: string, newStatus: 'aceito' | 'rejeitado' | 'editado', updatedName?: string) => {
    // 1. Get previous state for rollback
    const previousSuggestions = [...suggestions];
    const target = suggestions.find(s => s.id === suggestionId);
    if (!target) return;

    const previousStatus = target.status;
    const previousName = target.exam_name;

    // 2. Perform Optimistic Update locally
    setSuggestions(prev => prev.map(s => {
      if (s.id === suggestionId) {
        return {
          ...s,
          status: newStatus,
          exam_name: updatedName !== undefined ? updatedName : s.exam_name
        };
      }
      return s;
    }));

    setUpdatingExamId(suggestionId);

    // 3. Trigger network dispatch
    try {
      const res = await fetch(`/api/consultations/${activeConsultationId}/exam-suggestions/${suggestionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: newStatus,
          exam_name: updatedName
        })
      });

      if (!res.ok) {
        const errPayload = await res.json();
        throw new Error(errPayload.error || "Erro de comunicação de rede.");
      }

    } catch (err: any) {
      console.error("Failed to update suggestion, rolling back", err);
      setErrorMessage(`Não foi possível salvar o status do exame "${target.exam_name}": ${err.message}`);
      
      // Rollback to previous system state on failure
      setSuggestions(previousSuggestions);
    } finally {
      setUpdatingExamId(null);
    }
  };

  // Add Manual Exam suggest
  const handleAddManualExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConsultationId || !manualExamName || !manualCategory || !manualJustification) return;

    setLoadingExams(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/consultations/${activeConsultationId}/exam-suggestions/manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exam_name: manualExamName,
          category: manualCategory,
          justification: manualJustification,
          hypothesis_ref: manualHypothesis || "Registro Médico Manual",
          priority: manualPriority
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Falha ao gravar sugestão de exame manual.");
      }

      // Add to our list successfully
      setSuggestions(prev => [...prev, data]);
      
      // Reset form fields
      setManualExamName("");
      setManualJustification("");
      setManualFormOpen(false);

    } catch (err: any) {
      console.error("Error adding manual exam", err);
      setErrorMessage(err.message || "Erro ao conectar-se para acrescentar exame.");
    } finally {
      setLoadingExams(false);
    }
  };

  // Get status color representation for left list badge
  const getStatusBadge = (status: string, soapStat: string) => {
    if (status === 'PROCESSING') {
      return (
        <span className="shrink-0 text-[10px] inline-flex items-center gap-1 font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 uppercase">
          <Activity className="h-2.5 w-2.5 animate-pulse text-blue-600" />
          Processando
        </span>
      );
    }
    
    // Transcribed patient states based on SOAP Note review
    switch (soapStat) {
      case 'confirmed':
        return (
          <span className="shrink-0 text-[10px] inline-flex items-center gap-1 font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 uppercase">
            <CheckCircle2 className="h-2.5 w-2.5 text-emerald-600" />
            Concluído
          </span>
        );
      case 'generated':
        return (
          <span className="shrink-0 text-[10px] inline-flex items-center gap-1 font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 uppercase tracking-tight">
            Pronto p/ Revisão
          </span>
        );
      case 'rejected':
        return (
          <span className="shrink-0 text-[10px] inline-flex items-center gap-1 font-bold px-1.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 uppercase">
            Rejeitado
          </span>
        );
      default:
        return (
          <span className="shrink-0 text-[10px] inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200 uppercase font-mono font-medium">
            Por Iniciar
          </span>
        );
    }
  };

  // Helper to segment transcripts dialogue representation in rich bubble layouts
  const formatDialogueText = (txt: string) => {
    if (!txt) return [];
    
    const lines = txt.split('\n');
    return lines.map((line, idx) => {
      if (line.startsWith('[MÉDICO]:')) {
        return {
          sender: 'doctor',
          name: doctor?.name || 'Médico',
          body: line.replace('[MÉDICO]:', '').trim(),
          key: idx
        };
      } else if (line.startsWith('[PACIENTE]:')) {
        return {
          sender: 'patient',
          name: activeConsultation?.patient_name || 'Paciente',
          body: line.replace('[PACIENTE]:', '').trim(),
          key: idx
        };
      } else {
        return {
          sender: 'system',
          name: 'Nota',
          body: line,
          key: idx
        };
      }
    });
  };

  const formattedDialogue = activeConsultation ? formatDialogueText(activeConsultation.transcript) : [];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col antialiased">
      
      {/* 1. Main System Navigation Topbar Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-xs shrink-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Emerald logo icon representation */}
            <div className="h-10 w-10 rounded-xl bg-[#006d37] flex items-center justify-center text-white shadow-md shadow-emerald-700/15">
              <Stethoscope className="h-5.5 w-5.5" />
            </div>
            <div>
              <span className="font-bold text-lg text-slate-800 tracking-tight flex items-center gap-1.5">
                InterHealth
                <span className="text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-1.5 py-0.5 rounded">MVP 2.0</span>
              </span>
              <p className="text-[10px] text-slate-400 font-medium">Plataforma Médica Assistida por IA</p>
            </div>
          </div>

          {/* Doctor context tag */}
          {doctor && (
            <div className="flex items-center gap-3 bg-slate-50 border border-slate-100 px-3.5 py-1.5 rounded-lg">
              <div className="text-right">
                <span className="block text-xs font-bold text-slate-700">{doctor.name}</span>
                <span className="block text-[10px] font-medium text-emerald-800">{doctor.specialty} · CRM {doctor.crm}</span>
              </div>
              <div className="h-8.5 w-8.5 rounded-full bg-slate-200 flex items-center justify-center border text-slate-600 font-bold text-xs uppercase shadow-2xs">
                {doctor.name.charAt(3)}{doctor.name.split(' ').pop()?.charAt(0)}
              </div>
            </div>
          )}
        </div>
      </header>

      {/* 2. Main Dashboard Panel Frame Grid layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col lg:flex-row gap-6 overflow-hidden">
        
        {/* Left column - Patients and consultation list */}
        <div className="w-full lg:w-80 flex flex-col gap-6 shrink-0 lg:overflow-y-auto max-h-fit lg:max-h-full pr-0 lg:pr-1">
          
          {/* System Onboarding Card - static but complete */}
          <div className="bg-gradient-to-br from-emerald-800 to-emerald-950 text-emerald-50 p-4 rounded-xl border border-emerald-900 shadow-md">
            <div className="flex items-start gap-2.5 mb-2">
              <Shield className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs">
                <span className="font-bold block text-sm">Onboarding Concluído</span>
                <span className="opacity-80 block text-[10px]">Credenciais médicas auditadas pela Anvisa e CFM</span>
              </div>
            </div>
            <div className="border-t border-emerald-800/60 mt-3 pt-2.5 flex justify-between items-center text-[10px] opacity-90">
              <div>
                <span className="block opacity-60">PROVEDOR EHR</span>
                <span className="font-semibold">{doctor?.ehr_provider}</span>
              </div>
              <div className="text-right">
                <span className="block opacity-60">REGISTRO CRM</span>
                <span className="font-semibold text-emerald-300">ATIVO</span>
              </div>
            </div>
          </div>

          {/* Patient Selector list card panel */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden flex flex-col">
            <div className="bg-slate-50 border-b border-slate-200 p-4">
              <h3 className="font-bold text-sm text-slate-700 flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#006d37]" />
                Atendimentos Clínicos Recentes
              </h3>
            </div>

            <div className="divide-y divide-slate-100 overflow-y-auto max-h-[300px] lg:max-h-[500px]">
              {consultations.map(c => {
                const isSelected = c.id === activeConsultationId;
                return (
                  <button
                    key={c.id}
                    id={`consult-select-${c.id}`}
                    onClick={() => setActiveConsultationId(c.id)}
                    className={`w-full text-left p-4 hover:bg-slate-50/80 transition-all flex items-start gap-3 cursor-pointer ${
                      isSelected ? 'bg-emerald-50/40 border-r-4 border-r-[#006d37]' : ''
                    }`}
                  >
                    <div className="shrink-0 mt-0.5">
                      <div className={`h-8 w-8 rounded-full flex items-center justify-center ${
                        isSelected ? 'bg-emerald-100 text-[#006d37]' : 'bg-slate-100 text-slate-500'
                      }`}>
                        <User className="h-4 w-4" />
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="font-bold text-sm text-slate-800 truncate pr-1">
                          {c.patient_name}
                        </span>
                        {getStatusBadge(c.status, c.soap_status)}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
                        <span>CPF: {c.patient_cpf}</span>
                        <span>·</span>
                        <span>{new Date().getUTCFullYear() - new Date(c.patient_dob).getUTCFullYear()} anos</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right column / Workspace content panel */}
        <div className="flex-1 flex flex-col gap-6 overflow-hidden bg-white border border-slate-200 rounded-xl shadow-xs">
          
          {/* Active consultation meta details card topbar */}
          {activeConsultation ? (
            <div className="bg-slate-50 border-b border-slate-200 p-5 shrink-0">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-full bg-emerald-700 text-white flex items-center justify-center font-bold text-sm shadow-sm">
                    {activeConsultation.patient_name.charAt(0)}
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-800 leading-tight">
                      {activeConsultation.patient_name}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-3 text-xs text-slate-500 font-semibold mt-1">
                      <span>CPF: <span className="text-slate-700">{activeConsultation.patient_cpf}</span></span>
                      <span className="text-slate-300">|</span>
                      <span>Nasc: <span className="text-slate-700">{new Date(activeConsultation.patient_dob).toLocaleDateString('pt-BR')}</span></span>
                      <span className="text-slate-300">|</span>
                      <span>Sexo: <span className="text-slate-700">{activeConsultation.patient_gender}</span></span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {activeConsultation.status === 'PROCESSING' ? (
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold font-mono">
                      <span className="h-2 w-2 rounded-full bg-blue-600 animate-pulse" />
                      GRAVANDO CONSULTA ATIVA...
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[#006d37] text-xs font-semibold">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Áudio Transcritado e Sanitizado
                    </div>
                  )}
                </div>
              </div>

              {/* Navigation workspace tab layout control */}
              <div className="flex gap-2 mt-5 border-t border-slate-200/60 pt-4 text-sm font-semibold">
                <button
                  type="button"
                  id="tab-transcript"
                  onClick={() => setActiveTab('transcript')}
                  className={`px-4 py-2 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                    activeTab === 'transcript' 
                      ? 'bg-[#006d37] text-white' 
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-800'
                  }`}
                >
                  <FileText className="h-4 w-4" />
                  Atendimento & Transcrição
                </button>
                
                <button
                  type="button"
                  id="tab-soap"
                  onClick={() => setActiveTab('soap')}
                  className={`px-4 py-2 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                    activeTab === 'soap' 
                      ? 'bg-[#006d37] text-white' 
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-800'
                  }`}
                >
                  <Clipboard className="h-4 w-4" />
                  Prontuário Médico (SOAP)
                  {soapStatus === 'generated' && (
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-500 animate-ping" />
                  )}
                  {soapStatus === 'confirmed' && (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  )}
                </button>

                <button
                  type="button"
                  id="tab-exams"
                  disabled={soapStatus !== 'confirmed'}
                  onClick={() => setActiveTab('exams')}
                  className={`px-4 py-2 rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed ${
                    activeTab === 'exams' 
                      ? 'bg-[#006d37] text-white' 
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-800'
                  }`}
                  title={soapStatus !== 'confirmed' ? "Confirme o prontuário SOAP para habilitar sugestões" : "Sugerir exames baseado nas hipóteses do prontuário"}
                >
                  <Sparkles className="h-4 w-4" />
                  Sugestão de Exames
                  {soapStatus === 'confirmed' && suggestions.length === 0 && (
                    <span className="bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded text-[9px] font-bold">Novo</span>
                  )}
                  {suggestions.length > 0 && (
                    <span className="bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded text-[9px] font-bold">
                      {suggestions.filter(s => s.status === 'aceito').length}/{suggestions.length}
                    </span>
                  )}
                </button>
              </div>

            </div>
          ) : (
            <div className="p-8 text-center text-slate-400">Inspeção de consulta ativa vazia...</div>
          )}

          {/* Active Work Area Content Scroll view */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 min-h-0">
            {errorMessage && (
              <div id="central-system-error" className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm flex gap-2">
                <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Ocorreu um imprevisto na requisição:</span>
                  <p className="mt-1">{errorMessage}</p>
                </div>
              </div>
            )}

            {activeConsultation ? (
              <div id="tab-content-panel">
                
                {/* TAB 1: Transcription Audio dialogue Bubble interface */}
                {activeTab === 'transcript' && (
                  <div id="transcript-view" className="space-y-6">
                    <div className="flex items-center justify-between border-b pb-4">
                      <div>
                        <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
                          <FileText className="h-5 w-5 text-emerald-700" />
                          Diálogo da Consulta Transcritado
                        </h3>
                        <p className="text-xs text-slate-500">Diarização automática gerada por inteligência artificial em tempo real</p>
                      </div>

                      {activeConsultation.status === 'TRANSCRIBED' && (
                        <button
                          type="button"
                          id="trigger-soap-from-transcript-btn"
                          disabled={loadingSoap || soapStatus === 'confirmed'}
                          onClick={handleGenerateSoap}
                          className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm rounded-lg shadow-sm transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {loadingSoap ? (
                            <span className="shrink-0 h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <Clipboard className="h-4 w-4" />
                          )}
                          {soapStatus === 'pending' ? 'Gerar Prontuário SOAP' : soapStatus === 'confirmed' ? 'Prontuário Confirmado' : 'Revisar Prontuário'}
                        </button>
                      )}
                    </div>

                    {activeConsultation.status === 'PROCESSING' ? (
                      <div className="flex flex-col items-center justify-center py-16 text-center space-y-4">
                        <div className="relative">
                          <div className="h-16 w-16 bg-blue-100 rounded-full flex items-center justify-center animate-ping absolute inset-0 opacity-50" />
                          <div className="h-16 w-16 bg-blue-100 rounded-full flex items-center justify-center relative border border-blue-200">
                            <Activity className="h-8 w-8 text-blue-600 animate-pulse" />
                          </div>
                        </div>
                        <div className="max-w-md">
                          <h4 className="font-bold text-slate-800 text-lg">Consulta ativa em andamento...</h4>
                          <p className="text-sm text-slate-500 mt-1">O áudio está sendo gravado, criptografado sob os preceitos da LGPD e processado para gerar a transcrição e o SOAP do prontuário ao encerrar o atendimento.</p>
                        </div>
                        <div className="flex gap-2 text-xs text-slate-400">
                          <Clock className="h-4 w-4" />
                          <span>Tempo decorrido: 04:32</span>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4 max-w-3xl mx-auto">
                        {formattedDialogue.map((dialog) => {
                          if (dialog.sender === 'doctor') {
                            return (
                              <div key={dialog.key} className="flex justify-end">
                                <div className="max-w-[85%] bg-emerald-50 border border-emerald-100 rounded-2xl rounded-tr-none px-4 py-3 shadow-2xs">
                                  <span className="block text-[10px] font-bold text-emerald-800 uppercase tracking-wide mb-1 flex items-center gap-1">
                                    <Stethoscope className="h-3 w-3" />
                                    {dialog.name} (Você)
                                  </span>
                                  <p className="text-slate-700 text-sm leading-relaxed">{dialog.body}</p>
                                </div>
                              </div>
                            );
                          } else if (dialog.sender === 'patient') {
                            return (
                              <div key={dialog.key} className="flex justify-start">
                                <div className="max-w-[85%] bg-slate-100 border border-slate-200 rounded-2xl rounded-tl-none px-4 py-3 shadow-2xs">
                                  <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1 flex items-center gap-1">
                                    <User className="h-3 w-3" />
                                    {dialog.name}
                                  </span>
                                  <p className="text-slate-700 text-sm leading-relaxed">{dialog.body}</p>
                                </div>
                              </div>
                            );
                          } else {
                            return (
                              <div key={dialog.key} className="text-center italic text-xs text-slate-400 py-1">
                                {dialog.body}
                              </div>
                            );
                          }
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 2: SOAP note view & modifications */}
                {activeTab === 'soap' && (
                  <div id="soap-view-tab" className="space-y-6">
                    {soapData ? (
                      <SOAPViewer
                        soap={soapData}
                        soapStatus={soapStatus}
                        onConfirm={handleConfirmSoap}
                        onReject={handleRejectSoap}
                        loading={loadingSoap}
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
                        {loadingSoap ? (
                          <div className="flex flex-col items-center gap-3">
                            <div className="relative h-12 w-12 flex items-center justify-center">
                              <svg className="animate-spin h-10 w-10 text-emerald-700" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                              </svg>
                            </div>
                            <h4 className="font-bold text-slate-800 text-base mt-2">Extraindo informações e compilando SOAP...</h4>
                            <p className="text-xs text-slate-500 max-w-sm">A inteligência artificial está lendo os relatos e organizando nos quadrantes recomendados pela Resolução de Medicina CFM 1638/2002.</p>
                          </div>
                        ) : (
                          <>
                            <div className="h-16 w-16 bg-emerald-50 rounded-full flex items-center justify-center border border-emerald-100">
                              <Clipboard className="h-8 w-8 text-emerald-700 animate-pulse" />
                            </div>
                            <div className="max-w-md">
                              <h4 className="font-bold text-slate-800 text-lg">Prontuário Médico Inteligente Pronto</h4>
                              <p className="text-sm text-slate-500 mt-1">Concluímos a estruturação da transcrição. O motor de IA pode tabular as queixas (S), sinais físicos (O), diagnóstico sugerido (A) e condutas (P) no formato padrão brasileiro.</p>
                            </div>
                            <button
                              type="button"
                              id="generate-soap-empty-btn"
                              onClick={handleGenerateSoap}
                              className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm rounded-lg transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
                            >
                              <Sparkles className="h-4 w-4" />
                              Gerar Prontuário S.O.A.P.
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: Advanced Assistive Exam Suggestions */}
                {activeTab === 'exams' && (
                  <div id="exams-view-tab" className="space-y-6">
                    
                    <div className="flex flex-col sm:flex-row sm:items-center p-4 rounded-xl bg-emerald-50 border border-emerald-100 justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-emerald-150 rounded-lg text-[#006d37]">
                          <Sparkles className="h-5 w-5" />
                        </div>
                        <div>
                          <h4 className="font-bold text-sm text-slate-800">Sugestão de Exames Inteligentes Habilitada</h4>
                          <p className="text-xs text-slate-500">Mecanismo assistivo analítico conectado às diretrizes do CFM brasileiro</p>
                        </div>
                      </div>

                      {suggestions.length > 0 && !loadingExams && (
                        <button
                          type="button"
                          id="regenerate-exams-btn"
                          disabled={loadingExams}
                          onClick={handleGenerateExams}
                          className="text-xs text-[#006d37] hover:text-emerald-900 hover:bg-emerald-100/50 px-3 py-1.5 rounded-lg font-bold border border-emerald-200 transition-colors cursor-pointer"
                        >
                          Cotejar e Regenerar Lista
                        </button>
                      )}
                    </div>

                    {suggestions.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
                        {loadingExams ? (
                          <div className="flex flex-col items-center gap-3">
                            <svg className="animate-spin h-10 w-10 text-emerald-700" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            <h4 className="font-bold text-slate-800 text-base mt-2">Vasculhando diretrizes de apoio diagnóstico...</h4>
                            <p className="text-xs text-slate-500 max-w-sm">Pesquisando correlações clínicas baseadas em evidências para as hipóteses confirmadas: {soapData?.hipoteses_diagnosticas.join(", ")}.</p>
                          </div>
                        ) : (
                          <>
                            <div className="h-16 w-16 bg-indigo-50 rounded-full flex items-center justify-center border border-indigo-100 text-indigo-700 shadow-3xs">
                              <Sparkles className="h-8 w-8 animate-pulse" />
                            </div>
                            <div className="max-w-md">
                              <h4 className="font-bold text-slate-800 text-lg">Diretrizes Clínicas Prontas de Diagnóstico</h4>
                              <p className="text-sm text-slate-500 mt-1">
                                O prontuário clínico SOAP está confirmado com <strong>{soapData?.hipoteses_diagnosticas.length} hipóteses de diagnóstico</strong>. 
                                Podemos buscar sugestões assistivas de exames clínicos, radiológicos ou patológicos sob medida para estas conclusões.
                              </p>
                            </div>
                            <button
                              type="button"
                              id="trigger-scan-exams-btn"
                              onClick={handleGenerateExams}
                              className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm rounded-lg transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                            >
                              <Sparkles className="h-4 w-4" />
                              Sugerir Exames Recomendados
                            </button>
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-6">
                        
                        <ClinicalDisclaimer type="exames" />

                        {/* Exam recommendations visual boards list */}
                        <div className="grid grid-cols-1 gap-5">
                          {suggestions.map((sug) => (
                            <ExamSuggestionCard
                              key={sug.id}
                              suggestion={sug}
                              onAccept={() => handlePatchExam(sug.id, 'aceito')}
                              onReject={() => handlePatchExam(sug.id, 'rejeitado')}
                              onEdit={(newName) => handlePatchExam(sug.id, 'editado', newName)}
                              loading={updatingExamId === sug.id}
                            />
                          ))}
                        </div>

                        {/* Register manual suggestion board button */}
                        {!manualFormOpen ? (
                          <div className="pt-4 border-t border-slate-200/60 flex justify-between items-center gap-4">
                            <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Acrescentar Outro Exame?</span>
                            <button
                              type="button"
                              id="open-manual-exam-btn"
                              onClick={() => setManualFormOpen(true)}
                              className="px-4 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
                            >
                              <PlusCircle className="h-4 w-4 text-emerald-700" />
                              Adicionar Exame Manualmente
                            </button>
                          </div>
                        ) : (
                          // 3.5 FORM INLINE DE ADIÇÃO MANUAL
                          <form 
                            onSubmit={handleAddManualExam}
                            className="bg-purple-50/40 p-5 rounded-2xl border border-purple-100 shadow-3xs space-y-5 animate-fade-in"
                          >
                            <div className="flex items-center gap-2 border-b border-purple-100 pb-3">
                              <PlusCircle className="h-5 w-5 text-purple-700" />
                              <div>
                                <h4 className="font-bold text-sm text-slate-800">Criação de Pedido de Exame Manual</h4>
                                <p className="text-[10px] text-slate-500">Registre exames adicionais fora das sugestões dadas pela IA</p>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {/* Exam Name */}
                              <div className="col-span-1">
                                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1.5">Nome do Exame</label>
                                <input
                                  id="manual-exam-name-input"
                                  type="text"
                                  required
                                  placeholder="Digite o nome do exame em português do Brasil..."
                                  value={manualExamName}
                                  onChange={(e) => setManualExamName(e.target.value)}
                                  className="w-full px-3 py-2 bg-white border border-slate-200 focus:outline-hidden focus:border-purple-600 rounded-lg text-sm font-medium"
                                />
                              </div>

                              {/* Target clinically associated hypothesis select */}
                              <div className="col-span-1">
                                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1.5">Hipótese Clínica Vinculada</label>
                                <select
                                  id="manual-exam-hip-select"
                                  value={manualHypothesis}
                                  onChange={(e) => setManualHypothesis(e.target.value)}
                                  className="w-full px-3 py-2 bg-white border border-slate-200 focus:outline-hidden focus:border-purple-600 rounded-lg text-sm font-medium"
                                >
                                  {soapData?.hipoteses_diagnosticas.map((hip, idx) => (
                                    <option key={idx} value={hip}>{hip}</option>
                                  ))}
                                  <option value="Registro Médico Manual">Não-vinculado / Geral</option>
                                </select>
                              </div>

                              {/* Category select */}
                              <div className="col-span-1">
                                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1.5">Categoria do Exame</label>
                                <select
                                  id="manual-exam-cat-select"
                                  value={manualCategory}
                                  onChange={(e) => setManualCategory(e.target.value)}
                                  className="w-full px-3 py-2 bg-white border border-slate-200 focus:outline-hidden focus:border-purple-600 rounded-lg text-sm font-medium"
                                >
                                  <option value="laboratorial">Laboratorial</option>
                                  <option value="imagem">Exame de Imagem</option>
                                  <option value="funcional">Funcional / Fisiológico</option>
                                  <option value="outro">Outro</option>
                                </select>
                              </div>

                              {/* Priority select */}
                              <div className="col-span-1">
                                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1.5">Prioridade Recomendada</label>
                                <select
                                  id="manual-exam-prio-select"
                                  value={manualPriority}
                                  onChange={(e) => setManualPriority(e.target.value)}
                                  className="w-full px-3 py-2 bg-white border border-slate-200 focus:outline-hidden focus:border-purple-600 rounded-lg text-sm font-medium"
                                >
                                  <option value="alta">Alta (Crítico)</option>
                                  <option value="media">Média</option>
                                  <option value="baixa">Baixa</option>
                                </select>
                              </div>

                              {/* Justification clinically */}
                              <div className="col-span-1 md:col-span-2">
                                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1.5">Justificativa de Indicação Médica</label>
                                <textarea
                                  id="manual-exam-just-textarea"
                                  required
                                  rows={3}
                                  placeholder="Digite a justificativa clínica de indicação com base nas evidências deste atendimento..."
                                  value={manualJustification}
                                  onChange={(e) => setManualJustification(e.target.value)}
                                  className="w-full px-3 py-2 bg-white border border-slate-200 focus:outline-hidden focus:border-purple-600 rounded-lg text-sm font-medium leading-relaxed"
                                />
                              </div>

                            </div>

                            <div className="flex justify-end gap-3 pt-2">
                              <button
                                type="button"
                                id="cancel-manual-exam-btn"
                                onClick={() => setManualFormOpen(false)}
                                className="px-4 py-2 border border-slate-300 hover:bg-slate-50 text-slate-600 text-xs font-semibold rounded-lg cursor-pointer"
                              >
                                Cancelar
                              </button>
                              
                              <button
                                type="submit"
                                id="save-manual-exam-btn"
                                className="px-4 py-2 bg-purple-700 hover:bg-purple-800 text-white text-xs font-semibold rounded-lg shadow-sm cursor-pointer"
                              >
                                Gravar Exame no Prontuário
                              </button>
                            </div>

                          </form>
                        )}

                        {/* Solicitation delivery board banner */}
                        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                          <div className="flex gap-2">
                            <Info className="h-5 w-5 text-slate-500 shrink-0 mt-0.5" />
                            <div className="text-xs">
                              <span className="font-bold text-slate-800 block">Exames Escolhidos de Prontuário</span>
                              <span className="text-slate-500">
                                {suggestions.filter(s => s.status === 'aceito').length} aprovados · {suggestions.filter(s => s.status === 'rejeitado').length} desconsiderados · de {suggestions.length} totais
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                alert(`Os exames autorizados (${suggestions.filter(s => s.status === 'aceito').map(s=>s.exam_name).join(", ")}) foram inseridos com sucesso no EHR do provedor ${doctor?.ehr_provider}!`);
                              }}
                              disabled={suggestions.filter(s => s.status === 'aceito').length === 0}
                              className="px-4 py-2 bg-[#006d37] hover:bg-emerald-800 text-white text-xs font-bold rounded-lg cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed text-center w-full sm:w-auto"
                            >
                              Finalizar Solicitações de Exame
                            </button>
                          </div>
                        </div>

                      </div>
                    )}

                  </div>
                )}

              </div>
            ) : (
              <div className="flex justify-center items-center h-64 text-slate-400">Clique em um atendimento clínico ao lado para carregar o prontuário.</div>
            )}
          </div>

        </div>

      </main>

      {/* 3. Platform clinical disclaimer bottom footer */}
      <footer className="bg-white border-t border-slate-200 py-3.5 mt-auto text-center shrink-0">
        <p className="text-[10px] sm:text-xs text-slate-400 font-medium">
          InterHealth MVP · Hospedagem Segura Supabase São Paulo, Brasil · Conforme às Diretrizes de Segurança da LGPD e CFM.
        </p>
      </footer>

    </div>
  );
}
