import type { Project, ProjectStage } from "../../../types/estimate";
import type { User } from "../../auth/model/types";

export interface CrmStageMeta {
  id: ProjectStage;
  order: number;
  title: string;
  roleLabel: string;
  color: string;
  bg: string;
  quickOutcomes: string[];
}

export const CRM_STAGES: CrmStageMeta[] = [
  {
    id: "lead",
    order: 1,
    title: "1. Новая заявка",
    roleLabel: "Менеджер",
    color: "#0284c7",
    bg: "#e0f2fe",
    quickOutcomes: [
      "Квалифицирован, назначен замер",
      "Квалифицирован, замер не требуется",
    ],
  },
  {
    id: "measurement",
    order: 2,
    title: "2. Замер и ТЗ",
    roleLabel: "Дизайнер / Прораб",
    color: "#0369a1",
    bg: "#bae6fd",
    quickOutcomes: [
      "Выезд на замер выполнен, ТЗ собрано",
      "Замер не требуется (есть готовые чертежи)",
    ],
  },
  {
    id: "design",
    order: 3,
    title: "3. Дизайн-проект",
    roleLabel: "Дизайнер",
    color: "#7c3aed",
    bg: "#ede9fe",
    quickOutcomes: [
      "Дизайн-проект и ведомость готовы",
      "Дизайн-проект не требуется",
    ],
  },
  {
    id: "architecture",
    order: 4,
    title: "4. Проектирование",
    roleLabel: "Проектировщик",
    color: "#6d28d9",
    bg: "#ddd6fe",
    quickOutcomes: [
      "Рабочий проект (РД) выполнен",
      "Проектирование не требуется",
    ],
  },
  {
    id: "client_approval",
    order: 5,
    title: "5. Согласование",
    roleLabel: "Менеджер / Клиент",
    color: "#d97706",
    bg: "#fef3c7",
    quickOutcomes: [
      "Проект согласован заказчиком без замечаний",
      "Согласовано с учётом правок",
    ],
  },
  {
    id: "estimation",
    order: 6,
    title: "6. Осмечивание",
    roleLabel: "Сметчик",
    color: "#2563eb",
    bg: "#dbeafe",
    quickOutcomes: ["Смета рассчитана, маржа проверена"],
  },
  {
    id: "optimization",
    order: 7,
    title: "7. Защита / Удешевление",
    roleLabel: "Сметчик / Менеджер",
    color: "#ea580c",
    bg: "#ffedd5",
    quickOutcomes: [
      "Бюджет защищён перед заказчиком",
      "Смета оптимизирована и согласована",
    ],
  },
  {
    id: "contract",
    order: 8,
    title: "8. Договор и аванс",
    roleLabel: "Руководитель",
    color: "#0d9488",
    bg: "#ccfbf1",
    quickOutcomes: ["Договор подписан, аванс получен — в стройку"],
  },
  {
    id: "construction",
    order: 9,
    title: "9. Стройка",
    roleLabel: "Прораб + Надзор (Дизайнер/РД)",
    color: "#16a34a",
    bg: "#dcfce7",
    quickOutcomes: ["Все СМР выполнены, объект готов к сдаче"],
  },
  {
    id: "handover",
    order: 10,
    title: "10. Сдача объекта",
    roleLabel: "Прораб / Руководитель",
    color: "#15803d",
    bg: "#bbf7d0",
    quickOutcomes: ["Финальные акты КС-2/КС-3 подписаны"],
  },
  {
    id: "warranty",
    order: 11,
    title: "11. На гарантии",
    roleLabel: "Сервис / Прораб",
    color: "#4f46e5",
    bg: "#e0e7ff",
    quickOutcomes: ["Гарантийный срок завершён без претензий"],
  },
  {
    id: "closed",
    order: 12,
    title: "12. Закрыт (Архив)",
    roleLabel: "Архив",
    color: "#475569",
    bg: "#f1f5f9",
    quickOutcomes: [],
  },
];

export const LEAD_SOURCES = [
  "Реклама (Яндекс / Google)",
  "Холодный звонок",
  "Рекомендация / Сарафан",
  "Дизайнер-партнёр",
  "Сайт / Соцсети",
  "Повторное обращение",
];

export function getStageMeta(stage?: string): CrmStageMeta {
  return CRM_STAGES.find((s) => s.id === stage) || CRM_STAGES[0];
}

export function getNextStageMeta(stage?: string): CrmStageMeta | null {
  const current = getStageMeta(stage);
  return CRM_STAGES.find((s) => s.order === current.order + 1) || null;
}

export function getPreviousStages(stage?: string): CrmStageMeta[] {
  const current = getStageMeta(stage);
  return CRM_STAGES.filter((s) => s.order < current.order);
}

export function getResponsibleNameForStage(p: Project): string {
  switch (p.stage) {
    case "measurement":
      return (
        p.designer_name || p.foreman_name || "Дизайнер или Прораб не назначен"
      );
    case "design":
      return p.designer_name || "Дизайнер не назначен";
    case "architecture":
      return p.architect_name || "Проектировщик не назначен";
    case "estimation":
    case "optimization":
      return p.estimator_name || "Сметчик не назначен";
    case "construction":
    case "handover": {
      const main = p.foreman_name || "Прораб не назначен";
      const supervision = [p.designer_name, p.architect_name]
        .filter(Boolean)
        .join(", ");
      return supervision ? `${main} (надзор: ${supervision})` : main;
    }
    default:
      return p.manager_name || "Менеджер не назначен";
  }
}

export function isUserInvolvedInProject(p: Project, user: User): boolean {
  if (user.role === "admin") return true;

  const assignedNames = [
    p.manager_name,
    p.designer_name,
    p.architect_name,
    p.estimator_name,
    p.foreman_name,
    p.supply_manager_name,
  ]
    .filter(Boolean)
    .map((n) => n!.trim().toLowerCase());

  // Если у заявки ещё не назначен ни один ответственный — показываем её, чтобы не потерялась
  if (assignedNames.length === 0) return true;

  const normUser = user.full_name.trim().toLowerCase();
  if (!normUser) return true;

  return assignedNames.includes(normUser);
}

export function getWarrantyRemainingDays(
  endDate?: string | null,
): number | null {
  if (!endDate) return null;
  const [y, m, d] = endDate.split("-").map(Number);
  if (!y || !m || !d) return null;
  const end = Date.UTC(y, m - 1, d);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.ceil((end - today) / (24 * 60 * 60 * 1000));
}
