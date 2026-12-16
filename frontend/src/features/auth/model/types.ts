export type UserRole =
  | "admin"
  | "manager"
  | "designer"
  | "architect"
  | "estimator"
  | "foreman"
  | "supply";

export interface User {
  id: string;
  full_name: string;
  login: string;
  phone: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface MyTaskItem {
  id: string;
  project_id: string;
  item_id?: string | null;
  title: string;
  description: string;
  status: "todo" | "in_progress" | "review" | "done";
  priority: "normal" | "high" | "urgent";
  assignee_role: string;
  assignee_name: string;
  due_date?: string | null;
  project_name: string;
  project_stage: string;
  created_at: string;
}

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  admin: "👑 Руководитель / Админ",
  manager: "💼 Менеджер продаж",
  designer: "🎨 Дизайнер (замер, проект, авторский надзор)",
  architect: "🏗️ Проектировщик (РД, авторский надзор)",
  estimator: "🧮 Сметчик (ПТО)",
  foreman: "🚧 Прораб (замер, стройка, сдача)",
  supply: "🚚 Снабженец",
};
