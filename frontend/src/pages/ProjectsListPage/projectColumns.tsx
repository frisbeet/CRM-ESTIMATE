import type { ColDef } from "ag-grid-community";
import type { Project } from "../../entities/project/model/types";

export function createProjectColumns(
  onDelete: (e: React.MouseEvent, id: string, name: string) => void,
): ColDef<Project>[] {
  return [
    { headerName: "Название проекта", field: "name", flex: 3 },
    { headerName: "Статус", field: "status", flex: 1 },
    {
      headerName: "Создан",
      field: "created_at",
      flex: 1,
      valueFormatter: (p) =>
        p.value ? new Date(p.value).toLocaleString("ru-RU") : "",
    },
    {
      headerName: "Действия",
      colId: "actions",
      width: 130,
      cellRenderer: (params: any) => (
        <button
          onClick={(e) => onDelete(e, params.data.id, params.data.name)}
          style={{
            padding: "4px 10px",
            backgroundColor: "#ef4444",
            color: "#fff",
            border: "none",
            borderRadius: 4,
            cursor: "pointer",
          }}
        >
          Удалить
        </button>
      ),
    },
  ];
}
