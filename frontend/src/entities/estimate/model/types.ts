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
