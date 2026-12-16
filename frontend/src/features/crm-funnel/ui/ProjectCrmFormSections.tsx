import { useEffect, useState } from "react";
import { formatMoney } from "../../../utils/estimateCalculations";
import { authApi } from "../../auth/api/authApi";
import type { User, UserRole } from "../../auth/model/types";

export interface CrmTeamAndCommissionsState {
  managerName: string;
  designerName: string;
  architectName: string;
  estimatorName: string;
  foremanName: string;
  supplyManagerName: string;
  managerCommPercent: number;
  managerCommAmount: number;
  referralPartnerName: string;
  referralCommPercent: number;
  referralCommAmount: number;
}

interface ProjectCrmFormSectionsProps {
  values: CrmTeamAndCommissionsState;
  onChange: (patch: Partial<CrmTeamAndCommissionsState>) => void;
  onManagerPercentChange: (pct: number) => void;
  onReferralPercentChange: (pct: number) => void;
}

const ROLE_FIELDS: Array<{
  label: string;
  key: keyof CrmTeamAndCommissionsState;
  role: UserRole;
  placeholder: string;
}> = [
  {
    label: "Менеджер продаж",
    key: "managerName",
    role: "manager",
    placeholder: "Выберите или введите ФИО",
  },
  {
    label: "🎨 Дизайнер (замер / надзор)",
    key: "designerName",
    role: "designer",
    placeholder: "Выберите дизайнера",
  },
  {
    label: "📐 Проектировщик (РД / надзор)",
    key: "architectName",
    role: "architect",
    placeholder: "Выберите проектировщика",
  },
  {
    label: "🧮 Сметчик (ПТО)",
    key: "estimatorName",
    role: "estimator",
    placeholder: "Выберите сметчика",
  },
  {
    label: "🚧 Прораб (замер / стройка)",
    key: "foremanName",
    role: "foreman",
    placeholder: "Выберите прораба",
  },
  {
    label: "🚚 Снабженец",
    key: "supplyManagerName",
    role: "supply",
    placeholder: "Выберите снабженца",
  },
];

export function ProjectCrmFormSections({
  values,
  onChange,
  onManagerPercentChange,
  onReferralPercentChange,
}: ProjectCrmFormSectionsProps) {
  const [users, setUsers] = useState<User[]>([]);

  useEffect(() => {
    authApi
      .listUsers()
      .then((list) => setUsers(list.filter((u) => u.is_active)))
      .catch(() => {});
  }, []);

  const totalAgentExpenses =
    Math.round(
      (Number(values.managerCommAmount) + Number(values.referralCommAmount)) *
        100,
    ) / 100;

  return (
    <>
      <div
        style={{
          padding: 14,
          marginBottom: 16,
          backgroundColor: "#f8fafc",
          borderRadius: 8,
          border: "1px solid #e2e8f0",
        }}
      >
        <div
          style={{
            fontSize: 13,
            fontWeight: 700,
            marginBottom: 10,
            color: "#0f172a",
          }}
        >
          👥 Ответственные по этапам строительной компании
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 10,
          }}
        >
          {ROLE_FIELDS.map((f) => {
            const listId = `users-datalist-${f.key}`;
            const roleUsers = users.filter(
              (u) => u.role === f.role || u.role === "admin",
            );
            return (
              <div key={f.key}>
                <label
                  style={{
                    display: "block",
                    fontSize: 11,
                    color: "#64748b",
                    marginBottom: 3,
                  }}
                >
                  {f.label}
                </label>
                <input
                  list={listId}
                  value={String(values[f.key] || "")}
                  onChange={(e) => onChange({ [f.key]: e.target.value })}
                  placeholder={f.placeholder}
                  style={{
                    width: "100%",
                    padding: "6px 8px",
                    borderRadius: 5,
                    border: "1px solid #cbd5e1",
                  }}
                />
                <datalist id={listId}>
                  {roleUsers.map((u) => (
                    <option key={u.id} value={u.full_name} />
                  ))}
                </datalist>
              </div>
            );
          })}
        </div>
      </div>

      <div
        style={{
          padding: 14,
          marginBottom: 16,
          backgroundColor: "#fffbeb",
          borderRadius: 8,
          border: "1px solid #fde68a",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 8,
            marginBottom: 10,
          }}
        >
          <span style={{ fontSize: 13, fontWeight: 700, color: "#92400e" }}>
            💰 Комиссия менеджера и вознаграждение за привод (расходы по
            объекту)
          </span>
          <span style={{ fontSize: 13, fontWeight: 700, color: "#b45309" }}>
            Итого агентских расходов: {formatMoney(totalAgentExpenses)}
          </span>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 10,
          }}
        >
          <div>
            <label
              style={{
                display: "block",
                fontSize: 11,
                color: "#78350f",
                marginBottom: 3,
              }}
            >
              Комиссия менеджера (%)
            </label>
            <input
              type="number"
              step="0.1"
              min={0}
              value={values.managerCommPercent}
              onChange={(e) =>
                onManagerPercentChange(Number(e.target.value) || 0)
              }
              style={{
                width: "100%",
                padding: "6px 8px",
                borderRadius: 5,
                border: "1px solid #fcd34d",
              }}
            />
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: 11,
                color: "#78350f",
                marginBottom: 3,
              }}
            >
              Комиссия менеджера (₽)
            </label>
            <input
              type="number"
              step="100"
              min={0}
              value={values.managerCommAmount}
              onChange={(e) =>
                onChange({ managerCommAmount: Number(e.target.value) || 0 })
              }
              style={{
                width: "100%",
                padding: "6px 8px",
                borderRadius: 5,
                border: "1px solid #fcd34d",
              }}
            />
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: 11,
                color: "#78350f",
                marginBottom: 3,
              }}
            >
              Кто привёл клиента (Агент / Дизайнер)
            </label>
            <input
              value={values.referralPartnerName}
              onChange={(e) =>
                onChange({ referralPartnerName: e.target.value })
              }
              placeholder="ФИО или агентство"
              style={{
                width: "100%",
                padding: "6px 8px",
                borderRadius: 5,
                border: "1px solid #fcd34d",
              }}
            />
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: 11,
                color: "#78350f",
                marginBottom: 3,
              }}
            >
              За привод клиента (%)
            </label>
            <input
              type="number"
              step="0.1"
              min={0}
              value={values.referralCommPercent}
              onChange={(e) =>
                onReferralPercentChange(Number(e.target.value) || 0)
              }
              style={{
                width: "100%",
                padding: "6px 8px",
                borderRadius: 5,
                border: "1px solid #fcd34d",
              }}
            />
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: 11,
                color: "#78350f",
                marginBottom: 3,
              }}
            >
              За привод клиента (₽)
            </label>
            <input
              type="number"
              step="100"
              min={0}
              value={values.referralCommAmount}
              onChange={(e) =>
                onChange({ referralCommAmount: Number(e.target.value) || 0 })
              }
              style={{
                width: "100%",
                padding: "6px 8px",
                borderRadius: 5,
                border: "1px solid #fcd34d",
              }}
            />
          </div>
        </div>
      </div>
    </>
  );
}
