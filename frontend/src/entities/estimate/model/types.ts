export interface Item {
  id: string;
  section_id: string;
  parent_id?: string | null;
  type: string;
  description: string;
  quantity: number;
  unit: string;
  unit_price: number;
  labor_cost: number;
  total_cost: number;
  cost_unit_price: number;
  cost_total: number;
  contractor_id?: string | null;
  completed_quantity?: number;
  is_closed?: boolean;
  closed_date?: string | null;

  // Поля графика работ (диаграммы Ганта)
  start_date?: string | null;
  end_date?: string | null;
  duration_days?: number | null;
  workers_count?: number;
  schedule_order?: number | null;
  is_milestone?: boolean;

  coeff?: number;
  note?: string;
  is_percent_of_works?: boolean;
}

export interface EnrichedItem extends Item {
  _sectionItems: Item[];
  _hasChildren: boolean;
}

export interface Section {
  id: string;
  project_id: string;
  name: string;
  items: Item[];
}

export interface ProgressEntry {
  id: string;
  item_id: string;
  work_date: string;
  quantity: number;
  note: string;
}

export interface ItemDependency {
  id: string;
  project_id: string;
  predecessor_id: string;
  successor_id: string;
  dependency_type: "FS" | "SS";
  lag_days: number;
}

export interface ActItem {
  id: string;
  act_id: string;
  item_id: string;
  estimate_number: string;
  item_type: string;
  description: string;
  unit: string;
  quantity: number;
  unit_price: number;
  total_cost: number;
}

export interface Act {
  id: string;
  project_id: string;
  act_number: string;
  act_date: string;
  period_from: string;
  period_to: string;
  target_type: "client" | "contractor";
  contractor_id?: string | null;
  contractor_name?: string;
  status: "draft" | "signed";
  vat_rate: number;
  total_amount: number;
  vat_amount: number;
  total_with_vat: number;
  note: string;
  created_at: string;
  items?: ActItem[];
}

export interface ActCandidate {
  item_id: string;
  section_id: string;
  section_name: string;
  parent_work_title: string;
  estimate_number: string;
  item_type: string;
  description: string;
  unit: string;
  contractor_id?: string | null;
  plan_quantity: number;
  completed_in_range: number;
  completed_total: number;
  already_acted: number;
  available_qty: number;
  unit_price: number;
  available_total: number;
}

export interface SupplyRequest {
  id: string;
  project_id: string;
  item_id: string;
  supplier_name: string;
  needed_by_date?: string | null;
  ordered_qty: number;
  fact_unit_price: number;
  status: "planned" | "ordered" | "in_transit" | "delivered";
  note: string;
  created_at: string;
}

export interface SupplyDelivery {
  id: string;
  project_id: string;
  item_id: string;
  request_id?: string | null;
  delivery_date: string;
  doc_number: string;
  supplier_name: string;
  quantity: number;
  unit_price: number;
  total_cost: number;
  note: string;
  created_at: string;
}

export interface SupplyItemOverview {
  item_id: string;
  section_id: string;
  section_name: string;
  parent_work_id: string;
  parent_work_title: string;
  work_start_date?: string | null;
  estimate_number: string;
  item_type: string;
  description: string;
  unit: string;

  plan_qty: number;
  plan_unit_price: number;
  plan_total_cost: number;

  ordered_qty: number;
  delivered_qty: number;
  delivered_cost: number;
  fact_avg_unit_price: number;
  consumed_qty: number;
  stock_balance_qty: number;
  qty_variance: number;
  budget_variance: number;
}

export interface ProjectStageLog {
  id: string;
  project_id: string;
  from_stage: string;
  to_stage: string;
  reason: string;
  author_name: string;
  created_at: string;
}

export interface TaskChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface ProjectTask {
  id: string;
  project_id: string;
  section_id?: string | null;
  item_id?: string | null;
  contractor_id?: string | null;
  assignee_role: string;
  assignee_name: string;
  title: string;
  description: string;
  status: "todo" | "in_progress" | "review" | "done";
  priority: "normal" | "high" | "urgent";
  due_date?: string | null;
  checklist: TaskChecklistItem[];
  position: number;
  created_at: string;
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
  version_status: "draft" | "revised" | "approved" | "outdated";
}
