import type { Section } from "../../estimate/model/types";

export type ProjectStage =
  | "lead"
  | "measurement"
  | "design"
  | "architecture"
  | "client_approval"
  | "estimation"
  | "optimization"
  | "contract"
  | "construction"
  | "handover"
  | "warranty"
  | "closed";

export interface Project {
  id: string;
  name: string;
  source_file_name: string;
  import_status: string;
  status?: "draft" | "in_progress";
  vat_rate?: number;
  sections?: Section[];

  // CRM-воронка и участники цепочки
  stage?: ProjectStage;
  lead_source?: string;
  client_name?: string;
  client_phone?: string;
  object_address?: string;
  manager_name?: string;
  designer_name?: string;
  architect_name?: string;
  estimator_name?: string;
  foreman_name?: string;
  supply_manager_name?: string;

  // Комиссии и агентские расходы
  manager_commission_percent?: number;
  manager_commission_amount?: number;
  referral_partner_name?: string;
  referral_commission_percent?: number;
  referral_commission_amount?: number;

  // Гарантия
  warranty_start_date?: string | null;
  warranty_months?: number;
  warranty_end_date?: string | null;
  stage_note?: string;

  work_coeff?: number;
  material_coeff?: number;
}
