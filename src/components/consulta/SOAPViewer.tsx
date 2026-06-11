import React, { useState, useEffect } from 'react';
import { SOAPContent, SOAPStatus } from '../../types';
import { 
  FileText, 
  Eye, 
  Brain, 
  Clipboard, 
  CheckCircle2, 
  X, 
  Plus, 
  Undo2, 
  Activity,
  AlertCircle
} from 'lucide-react';
import ClinicalDisclaimer from './ClinicalDisclaimer';

interface SOAPViewerProps {
  soap: SOAPContent;
  soapStatus: SOAPStatus;
  onConfirm: (edits?: Partial<SOAPContent>) => void;
  onReject: () => void;
  loading: boolean;
}

export default function SOAPViewer({ 
  soap, 
  soapStatus, 
  onConfirm, 
  onReject, 
  loading 
}: SOAPViewerProps) {
  // Local state for human-in-the-loop editing
  const [subjetivo, setSubjetivo] = useState(soap?.subjetivo || '');
  const [objetivo, setObjetivo] = useState(soap?.objetivo || '');
  const [avaliacao, setAvaliacao] = useState(soap?.avaliacao || '');
  const [plano, setPlano] = useState(soap?.plano || '');
  const [cid, setCid] = useState(soap?.cid || '');
  const [hipoteses, setHipoteses] = useState<string[]>(soap?.hipoteses_diagnosticas || []);
  const [newHipotese, setNewHipotese] = useState('');

  // Sync state if soap prop updates
  useEffect(() => {
    if (soap) {
      setSubjetivo(soap.subjetivo || '');
      setObjetivo(soap.objetivo || '');
      setAvaliacao(soap.avaliacao || '');
      setPlano(soap.plano || '');
      setCid(soap.cid || '');
      setHipoteses(soap.hipoteses_diagnosticas || []);
    }
  }, [soap]);

  const isEditable = soapStatus === 'generated';

  const handleAddHipotese = (e: React.FormEvent) => {
    e.preventDefault();
    if (newHipotese.trim() && hipoteses.length < 3) {
      setHipoteses([...hipoteses, newHipotese.trim()]);
      setNewHipotese('');
    }
  };

  const handleRemoveHipotese = (index: number) => {
    if (!isEditable) return;
    setHipoteses(hipoteses.filter((_, i) => i !== index));
  };

  const handleConfirmSubmit = () => {
    onConfirm({
      subjetivo,
      objetivo,
      avaliacao,
      plano,
      cid,
      hipoteses_diagnosticas: hipoteses
    });
  };

  return (
    <div id="soap-viewer-box" className="space-y-6">
      {/* SOAP note status header bar */}
      <div className="flex items-center justify-between border-b pb-4 mb-4">
        <div>
          <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
            <Clipboard className="h-5 w-5 text-emerald-700" />
            Prontuário Médico Inteligente (S.O.A.P.)
          </h3>
          <p className="text-xs text-slate-500">Desenvolvido com IA em conformidade médica CFM 1638/2002</p>
        </div>

        {soapStatus === 'confirmed' && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-xs">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Prontuário Confirmado
          </span>
        )}

        {soapStatus === 'generated' && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 animate-pulse">
            <Activity className="h-4 w-4 text-amber-600 animate-spin" />
            Aguardando Confirmação
          </span>
        )}

        {soapStatus === 'rejected' && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-800 border border-red-200">
            <AlertCircle className="h-4 w-4 text-red-600" />
            Prontuário Rejeitado
          </span>
        )}
      </div>

      {soapStatus === 'generated' && <ClinicalDisclaimer type="soap" />}

      {/* Grid of the 4 SOAP quadrants */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* SUBJETIVO (S) */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden flex flex-col">
          <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex items-center gap-2">
            <FileText className="h-4 w-4 text-emerald-700" />
            <h4 className="font-semibold text-slate-700 text-sm italic">
              Subjetivo (S)
            </h4>
            <span className="ml-auto text-[10px] bg-slate-200 px-1.5 py-0.5 rounded text-slate-600 uppercase font-mono font-bold">Relato Paciente</span>
          </div>
          <div className="p-4 flex-1">
            <textarea
              id="soap-subjetivo-textarea"
              disabled={!isEditable}
              value={subjetivo}
              onChange={(e) => setSubjetivo(e.target.value)}
              className="w-full h-44 text-sm text-slate-700 leading-relaxed rounded-lg border-transparent focus:border-emerald-600 focus:bg-white resize-none bg-slate-50 border p-3 disabled:bg-slate-50/50 disabled:border-transparent focus:outline-hidden disabled:cursor-not-allowed"
              placeholder="Queixas, intensidade da dor, histórico clínico do paciente..."
            />
          </div>
        </div>

        {/* OBJETIVO (O) */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden flex flex-col">
          <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex items-center gap-2">
            <Eye className="h-4 w-4 text-emerald-700" />
            <h4 className="font-semibold text-slate-700 text-sm italic">
              Objetivo (O)
            </h4>
            <span className="ml-auto text-[10px] bg-slate-200 px-1.5 py-0.5 rounded text-slate-600 uppercase font-mono font-bold">Exame e Sinais</span>
          </div>
          <div className="p-4 flex-1">
            <textarea
              id="soap-objetivo-textarea"
              disabled={!isEditable}
              value={objetivo}
              onChange={(e) => setObjetivo(e.target.value)}
              className="w-full h-44 text-sm text-slate-700 leading-relaxed rounded-lg border-transparent focus:border-emerald-600 focus:bg-white resize-none bg-slate-50 border p-3 disabled:bg-slate-50/50 disabled:border-transparent focus:outline-hidden disabled:cursor-not-allowed"
              placeholder="Sinais vitais (PA, frequência), exame físico geral, resultados objetivos..."
            />
          </div>
        </div>

        {/* AVALIAÇÃO (A) */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden flex flex-col">
          <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex items-center gap-2">
            <Brain className="h-4 w-4 text-emerald-700" />
            <h4 className="font-semibold text-slate-700 text-sm italic">
              Avaliação (A)
            </h4>
            <span className="ml-auto text-[10px] bg-slate-200 px-1.5 py-0.5 rounded text-slate-600 uppercase font-mono font-bold">Raciocínio Clínico</span>
          </div>
          <div className="p-4 flex-1">
            <textarea
              id="soap-avaliacao-textarea"
              disabled={!isEditable}
              value={avaliacao}
              onChange={(e) => setAvaliacao(e.target.value)}
              className="w-full h-44 text-sm text-slate-700 leading-relaxed rounded-lg border-transparent focus:border-emerald-600 focus:bg-white resize-none bg-slate-50 border p-3 disabled:bg-slate-50/50 disabled:border-transparent focus:outline-hidden disabled:cursor-not-allowed"
              placeholder="Hipóteses diagnósticas de exclusão, discussão clínica, raciocínio diferencial..."
            />
          </div>
        </div>

        {/* PLANO (P) */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden flex flex-col">
          <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex items-center gap-2">
            <Clipboard className="h-4 w-4 text-emerald-700" />
            <h4 className="font-semibold text-slate-700 text-sm italic">
              Plano (P)
            </h4>
            <span className="ml-auto text-[10px] bg-slate-200 px-1.5 py-0.5 rounded text-slate-600 uppercase font-mono font-bold">Conduta Médica</span>
          </div>
          <div className="p-4 flex-1">
            <textarea
              id="soap-plano-textarea"
              disabled={!isEditable}
              value={plano}
              onChange={(e) => setPlano(e.target.value)}
              className="w-full h-44 text-sm text-slate-700 leading-relaxed rounded-lg border-transparent focus:border-emerald-600 focus:bg-white resize-none bg-slate-50 border p-3 disabled:bg-slate-50/50 disabled:border-transparent focus:outline-hidden disabled:cursor-not-allowed"
              placeholder="Tratamento estabelecido, posologia, medicamentos prescritos, critérios de retorno..."
            />
          </div>
        </div>

      </div>

      {/* Diagnostic elements (CID and Hipóteses) */}
      <div className="bg-slate-50 border border-slate-200 p-5 rounded-2xl flex flex-col sm:flex-row gap-6 shadow-2xs">
        
        {/* CID field */}
        <div className="sm:w-1/3">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
            Código CID-10 Principal
          </label>
          <div className="flex">
            <input
              id="soap-cid-input"
              type="text"
              disabled={!isEditable}
              value={cid}
              onChange={(e) => setCid(e.target.value)}
              placeholder="Ex: G43.1"
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-semibold uppercase text-slate-700 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-hidden focus:border-emerald-600"
            />
          </div>
          <p className="text-[10px] text-slate-400 mt-1.5">Classificação Internacional de Doenças</p>
        </div>

        {/* Hipóteses Diagnósticas */}
        <div className="sm:w-2/3 flex-1 flex flex-col">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
            Hipóteses Diagnósticas Definidas (Máx 3)
          </label>
          
          <div className="flex flex-wrap gap-2 mb-3">
            {hipoteses.length === 0 ? (
              <span className="text-xs italic text-slate-400">Nenhuma hipótese diagnóstica listada.</span>
            ) : (
              hipoteses.map((hip, idx) => (
                <span 
                  key={idx}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-2xs"
                >
                  {hip}
                  {isEditable && (
                    <button 
                      type="button"
                      onClick={() => handleRemoveHipotese(idx)}
                      className="cursor-pointer hover:bg-emerald-100 p-0.5 rounded-full"
                    >
                      <X className="h-3.5 w-3.5 text-emerald-600 hover:text-emerald-800" />
                    </button>
                  )}
                </span>
              ))
            )}
          </div>

          {isEditable && hipoteses.length < 3 && (
            <form onSubmit={handleAddHipotese} className="flex gap-2">
              <input
                id="soap-hipoteses-add-input"
                type="text"
                value={newHipotese}
                onChange={(e) => setNewHipotese(e.target.value)}
                placeholder="Digitar hipótese clínica..."
                className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs focus:outline-hidden focus:border-emerald-600"
              />
              <button
                type="submit"
                id="soap-hipoteses-add-button"
                className="bg-emerald-700 hover:bg-emerald-800 text-white p-1.5 rounded-lg transition-colors flex items-center justify-center shrink-0"
              >
                <Plus className="h-4 w-4" />
              </button>
            </form>
          )}
          {isEditable && hipoteses.length >= 3 && (
            <p className="text-[10px] text-amber-600 font-medium">Limite regulatório de até 3 hipóteses por prontuário.</p>
          )}
        </div>

      </div>

      {/* SOAP note interactive action footer */}
      {soapStatus === 'generated' && (
        <div id="soap-action-footer" className="flex flex-col sm:flex-row gap-3 pt-4 border-t justify-end">
          <button
            type="button"
            id="soap-reject-button"
            disabled={loading}
            onClick={onReject}
            className="px-4 py-2 border border-red-300 text-red-700 hover:bg-red-50 focus:outline-hidden font-medium text-sm rounded-lg transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
          >
            <Undo2 className="h-4 w-4" />
            Rejeitar e Gerar Novamente
          </button>
          
          <button
            type="button"
            id="soap-confirm-button"
            disabled={loading}
            onClick={handleConfirmSubmit}
            className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white focus:outline-hidden font-semibold text-sm rounded-lg transition-all shadow-md cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Salvando alterações...
              </span>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Confirmar Prontuário Clínico
              </>
            )}
          </button>
        </div>
      )}

      {soapStatus === 'rejected' && (
        <div className="flex justify-center p-4">
          <button
            type="button"
            id="soap-retry-button"
            onClick={onReject} // Re-triggering SOAP generation
            className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors cursor-pointer"
          >
            Gerar Prontuário Novamente
          </button>
        </div>
      )}
    </div>
  );
}
