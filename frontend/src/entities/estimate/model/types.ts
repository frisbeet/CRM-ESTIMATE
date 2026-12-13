export interface Item {
  id: string
  section_id: string
  parent_id?: string | null
  type: string
  description: string
  quantity: number
  unit: string
  unit_price: number
  labor_cost: number
  total_cost: number
  cost_unit_price: number
  cost_total: number
  contractor_id?: string | null
  completed_quantity?: number
  is_closed?: boolean
  closed_date?: string | null

  // Поля графика работ (диаграммы Ганта)
  start_date?: string | null
  end_date?: string | null
  duration_days?: number | null
  workers_count?: number
  schedule_order?: number | null
  is_milestone?: boolean
}

export interface EnrichedItem extends Item {
  _sectionItems: Item[]
  _hasChildren: boolean
}

export interface Section {
  id: string
  project_id: string
  name: string
  items: Item[]
}

export interface ProgressEntry {
  id: string
  item_id: string
  work_date: string
  quantity: number
  note: string
}

export interface ItemDependency {
  id: string
  project_id: string
  predecessor_id: string
  successor_id: string
  dependency_type: "FS" | "SS"
  lag_days: number
}

export interface ActItem {
  id: string
  act_id: string
  item_id: string
  estimate_number: string
  item_type: string
  description: string
  unit: string
  quantity: number
  unit_price: number
  total_cost: number
}

export interface Act {
  id: string
  project_id: string
  act_number: string
  act_date: string
  period_from: string
  period_to: string
  target_type: "client" | "contractor"
  contractor_id?: string | null
  contractor_name?: string
  status: "draft" | "signed"
  vat_rate: number
  total_amount: number
  vat_amount: number
  total_with_vat: number
  note: string
  created_at: string
  items?: ActItem[]
}

export interface ActCandidate {
  item_id: string
  section_id: string
  section_name: string
  parent_work_title: string
  estimate_number: string
  item_type: string
  description: string
  unit: string
  contractor_id?: string | null
  plan_quantity: number
  completed_in_range: number
  completed_total: number
  already_acted: number
  available_qty: number
  unit_price: number
  available_total: number
}

