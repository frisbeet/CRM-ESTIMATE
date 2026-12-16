export interface Contractor {
  id: string;
  name: string;
  legal_name?: string;
  inn?: string;
  kpp?: string;
  ogrn?: string;
  legal_address?: string;
  bank_name?: string;
  bik?: string;
  checking_account?: string;
  correspondent_account?: string;
  director_name?: string;
  director_position?: string;
  phone?: string;
  specialty?: string;
}

export interface ProjectFile {
  id: string;
  project_id: string;
  stage: string;
  category: string;
  file_name: string;
  content_type: string;
  file_size: number;
  comment: string;
  created_at: string;
}
