import React from 'react';
import { AlertTriangle, Activity } from 'lucide-react';

interface ClinicalDisclaimerProps {
  type: 'soap' | 'exames';
}

export default function ClinicalDisclaimer({ type }: ClinicalDisclaimerProps) {
  return (
    <div 
      id={`clinical-disclaimer-${type}`}
      className="p-4 mb-5 border rounded-lg bg-[#FEF9C3] border-[#FDE68A] text-[#92400E] flex gap-3 shadow-xs"
    >
      <div className="shrink-0 mt-0.5">
        {type === 'soap' ? (
          <AlertTriangle className="h-5 w-5 text-[#B45309]" />
        ) : (
          <Activity className="h-5 w-5 text-[#B45309]" />
        )}
      </div>
      <div className="text-sm leading-relaxed">
        {type === 'soap' ? (
          <p>
            <strong>⚠️ Atenção Co-responsabilidade Humana (Em conformidade com a CFM 1.638/2002):</strong> <br />
            Revise atentamente todos os campos do prontuário eletrônico abaixo antes de prosseguir com a confirmação definitiva. O profissional médico detém a responsabilidade ética e jurídica exclusiva pela exatidão, acurácia e integridade das informações registradas no documento clínico.
          </p>
        ) : (
          <p>
            <strong>💡 Alerta Assistivo de Medicina Baseada em Evidências:</strong> <br />
            As sugestões de exames laboratoriais ou de imagem geradas abaixo possuem caráter exclusivamente adjuvante de auxílio à decisão clínica. O sistema <strong>nunca</strong> prescreve, solicita nem autoriza exames automaticamente. A responsabilidade por qualquer pedido de exame cabe integralmente ao discernimento profissional do médico assistente.
          </p>
        )}
      </div>
    </div>
  );
}
