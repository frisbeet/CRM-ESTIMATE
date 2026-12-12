import type { Section } from "../../estimate/model/types"

export interface Project {
  id: string
  name: string
  status?: "draft" | "in_progress"
  created_at: string
  sections?: Section[]
  vat_rate?: number
}
