export type SOAPStatus = 'pending' | 'generated' | 'confirmed' | 'rejected';

export interface SOAPContent {
  subjetivo: string;
  objetivo: string;
  avaliacao: string;
  plano: string;
  cid?: string;
  hipoteses_diagnosticas: string[];
}

export interface SOAPResponse {
  consultation_id: string;
  soap: SOAPContent;
  soap_status: SOAPStatus;
}

export type ExamCategory = 'laboratorial' | 'imagem' | 'funcional' | 'outro';
export type ExamPriority = 'alta' | 'media' | 'baixa';
export type ExamStatus = 'sugerido' | 'aceito' | 'rejeitado' | 'editado';

export interface ExamSuggestion {
  id: string;
  consultation_id: string;
  exam_name: string;
  category: ExamCategory;
  justification: string;
  hypothesis_ref: string;
  priority: ExamPriority;
  status: ExamStatus;
  is_manual: boolean;
  created_at: string;
}

export interface Consultation {
  id: string;
  patient_name: string;
  patient_cpf: string;
  patient_dob: string;
  patient_gender: string;
  status: 'PENDING' | 'PROCESSING' | 'TRANSCRIBED' | 'ERROR';
  transcript: string;
  soap_status: SOAPStatus;
  soap?: SOAPContent | null;
}

export interface DoctorUser {
  id: string;
  name: string;
  crm: string;
  specialty: string;
  ehr_provider: string;
  email: string;
}
