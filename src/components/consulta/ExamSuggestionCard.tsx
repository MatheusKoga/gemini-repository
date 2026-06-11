import React, { useState } from 'react';
import { ExamSuggestion, ExamCategory, ExamPriority, ExamStatus } from '../../types';
import { 
  Check, 
  X, 
  Edit2, 
  CheckCircle2, 
  Trash2, 
  XOctagon, 
  RotateCcw,
  Sparkles,
  UserCheck
} from 'lucide-react';

interface ExamSuggestionCardProps {
  key?: string;
  suggestion: ExamSuggestion;
  onAccept: () => void;
  onReject: () => void;
  onEdit: (name: string) => void;
  loading: boolean;
}

export default function ExamSuggestionCard({
  suggestion,
  onAccept,
  onReject,
  onEdit,
  loading
}: ExamSuggestionCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedName, setEditedName] = useState(suggestion.exam_name);

  const getPriorityStyle = (prio: ExamPriority) => {
    switch (prio) {
      case 'alta':
        return {
          borderL: 'border-l-4 border-l-red-500',
          pill: 'bg-red-50 text-red-700 border-red-200'
        };
      case 'media':
        return {
          borderL: 'border-l-4 border-l-amber-500',
          pill: 'bg-amber-50 text-amber-700 border-amber-200'
        };
      case 'baixa':
        return {
          borderL: 'border-l-4 border-l-blue-500',
          pill: 'bg-blue-50 text-blue-700 border-blue-200'
        };
      default:
        return {
          borderL: 'border-l-4 border-l-slate-400',
          pill: 'bg-slate-50 text-slate-700 border-slate-200'
        };
    }
  };

  const getCategoryLabel = (cat: ExamCategory) => {
    switch (cat) {
      case 'laboratorial':
        return 'Laboratorial';
      case 'imagem':
        return 'Exame de Imagem';
      case 'funcional':
        return 'Funcional / Fisiológico';
      case 'outro':
        return 'Outro';
      default:
        return cat;
    }
  };

  const style = getPriorityStyle(suggestion.priority);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (editedName.trim() && editedName !== suggestion.exam_name) {
      onEdit(editedName.trim());
    }
    setIsEditing(false);
  };

  return (
    <div 
      id={`exam-card-${suggestion.id}`}
      className={`bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden transition-all ${style.borderL} 
        ${suggestion.status === 'aceito' ? 'bg-emerald-50/50 border-emerald-200' : ''} 
        ${suggestion.status === 'rejeitado' ? 'opacity-50' : ''}`}
    >
      <div className="p-4 sm:p-5">
        
        {/* Card Header information bar */}
        <div className="flex flex-wrap items-center gap-2 justify-between mb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Category badge */}
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-200">
              {getCategoryLabel(suggestion.category)}
            </span>
            {/* Priority badge */}
            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${style.pill}`}>
              Prioridade: {suggestion.priority}
            </span>
            {/* Manual entry / AI entry badges */}
            {suggestion.is_manual ? (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-purple-50 text-purple-700 border border-purple-200">
                <UserCheck className="h-3 w-3" />
                Pedido Manual
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-100">
                <Sparkles className="h-3 w-3 text-emerald-500" />
                Auxílio IA
              </span>
            )}
          </div>

          <div className="text-[11px] text-slate-400 font-medium">
            Sugerido às {new Date(suggestion.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
          </div>
        </div>

        {/* Diagnostic Exam Name segment */}
        <div className="mb-3">
          {isEditing ? (
            <form onSubmit={handleSaveName} className="flex gap-2 w-full mt-1">
              <input
                id={`edit-name-input-${suggestion.id}`}
                type="text"
                value={editedName}
                onChange={(e) => setEditedName(e.target.value)}
                className="flex-1 text-sm font-semibold text-slate-800 border border-slate-300 focus:outline-hidden focus:border-emerald-600 px-2 py-1 rounded-sm"
                autoFocus
              />
              <button 
                type="submit"
                className="bg-emerald-700 hover:bg-emerald-800 text-white px-2.5 py-1 text-xs font-semibold rounded-sm cursor-pointer"
              >
                Salvar
              </button>
              <button 
                type="button" 
                onClick={() => { setIsEditing(false); setEditedName(suggestion.exam_name); }}
                className="border border-slate-300 hover:bg-slate-50 text-slate-600 px-2.5 py-1 text-xs rounded-sm cursor-pointer"
              >
                Cancelar
              </button>
            </form>
          ) : (
            <div className="flex items-center group gap-2">
              <h4 className="font-bold text-base text-slate-800 leading-tight">
                {suggestion.exam_name}
              </h4>
              {suggestion.status === 'sugerido' && (
                <button
                  type="button"
                  id={`edit-exam-btn-${suggestion.id}`}
                  onClick={() => setIsEditing(true)}
                  className="text-slate-400 hover:text-slate-700 p-1 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
                  title="Editar nome do exame"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Clinical justification text box */}
        <div className="mb-4 text-xs sm:text-sm text-slate-600 leading-relaxed bg-slate-50 border border-slate-100 p-3 rounded-lg">
          <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Justificativa Clínica</span>
          {suggestion.justification}
        </div>

        {/* Footer controls section dependent on state */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="text-xs text-slate-500">
            Hipótese vinculada: <span className="font-semibold text-slate-700 underline underline-offset-2 decoration-dotted">{suggestion.hypothesis_ref}</span>
          </div>

          <div id={`exam-actions-${suggestion.id}`} className="w-full sm:w-auto flex items-center justify-end gap-2 text-xs">
            {loading ? (
              <span className="flex items-center gap-1.5 text-slate-500 font-medium">
                <svg className="animate-spin h-4 w-4 text-emerald-700" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Atualizando...
              </span>
            ) : suggestion.status === 'sugerido' ? (
              <>
                <button
                  type="button"
                  id={`reject-btn-${suggestion.id}`}
                  onClick={onReject}
                  className="px-3 py-1.5 border border-red-200 text-red-600 hover:bg-red-50 font-medium text-xs rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <X className="h-3.5 w-3.5" />
                  Recusar
                </button>
                <button
                  type="button"
                  id={`accept-btn-${suggestion.id}`}
                  onClick={onAccept}
                  className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Check className="h-3.5 w-3.5" />
                  Solicitar Exame
                </button>
              </>
            ) : suggestion.status === 'aceito' ? (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 font-bold uppercase tracking-wider text-[10px] border border-emerald-200">
                  <CheckCircle2 className="h-3 w-3" />
                  Pedido Solicitado
                </span>
                <button
                  type="button"
                  onClick={onReject} // Allows undoing accepted state back to suggested/rejected
                  className="px-2 py-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-md transition-colors cursor-pointer flex items-center gap-1"
                  title="Desfazer inclusão"
                >
                  <X className="h-3 w-3" />
                  Cancelar
                </button>
              </div>
            ) : suggestion.status === 'rejeitado' ? (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-100 text-red-800 font-bold uppercase tracking-wider text-[10px] border border-red-200">
                  <XOctagon className="h-3 w-3" />
                  Exame Recusado
                </span>
                <button
                  type="button"
                  onClick={onAccept} // RESTORES SUGGESTION OR ACCEPTS
                  className="px-2 py-1 text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 rounded-md transition-colors cursor-pointer flex items-center gap-1"
                  title="Desfazer exclusão"
                >
                  <RotateCcw className="h-3 w-3" />
                  Desfazer
                </button>
              </div>
            ) : suggestion.status === 'editado' ? (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-100 text-amber-800 font-bold uppercase tracking-wider text-[10px] border border-amber-200">
                  Nome Editado
                </span>
                <button
                  type="button"
                  onClick={onAccept}
                  className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1"
                >
                  Confirmar Pedido
                </button>
                <button
                  type="button"
                  onClick={onReject}
                  className="px-2 py-1 text-slate-400 hover:text-red-600 rounded-md transition-all cursor-pointer"
                >
                  Inutilizar
                </button>
              </div>
            ) : null}
          </div>
        </div>

      </div>
    </div>
  );
}
