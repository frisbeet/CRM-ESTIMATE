import { useEffect, useMemo, useRef, useState } from "react";
import type { ProjectFile } from "../../../types/estimate";
import { crmApi } from "../api/crmApi";
import { getStageMeta } from "../model/crmStages";

interface ProjectFilesBlockProps {
  projectId: string;
  currentStage: string;
  compact?: boolean;
}

const FILE_CATEGORIES = [
  { id: "measurement", label: "📐 Замеры" },
  { id: "design", label: "🎨 Дизайн-проект" },
  { id: "project_rd", label: "🏗️ Рабочий проект (РД)" },
  { id: "estimate_doc", label: "🧮 Смета" },
  { id: "contract", label: "✍️ Договор / КС-2" },
  { id: "photo_report", label: "📸 Фотоотчёт со стройки" },
];

const VERSION_STATUSES = [
  {
    id: "draft",
    label: "📝 Первичный / Черновик",
    bg: "#f1f5f9",
    color: "#334155",
    border: "#cbd5e1",
  },
  {
    id: "revised",
    label: "🔄 Отредактированный",
    bg: "#fef3c7",
    color: "#92400e",
    border: "#fcd34d",
  },
  {
    id: "approved",
    label: "✅ Утверждённый",
    bg: "#dcfce7",
    color: "#166534",
    border: "#4ade80",
  },
  {
    id: "outdated",
    label: "🗄️ Старый / Устаревший",
    bg: "#f8fafc",
    color: "#94a3b8",
    border: "#e2e8f0",
  },
];

function defaultCategoryForStage(stage: string): string {
  if (stage === "measurement") return "measurement";
  if (stage === "design") return "design";
  if (stage === "architecture") return "project_rd";
  if (stage === "estimation" || stage === "optimization") return "estimate_doc";
  if (stage === "contract") return "contract";
  if (stage === "construction" || stage === "handover") return "photo_report";
  return "measurement";
}

export function ProjectFilesBlock({
  projectId,
  currentStage,
  compact = false,
}: ProjectFilesBlockProps) {
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [category, setCategory] = useState(() =>
    defaultCategoryForStage(currentStage),
  );
  const [versionStatus, setVersionStatus] = useState<string>("draft");
  const [comment, setComment] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("ALL");
  const [onlyApproved, setOnlyApproved] = useState(false);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const loadFiles = () => {
    crmApi
      .listProjectFiles(projectId)
      .then(setFiles)
      .catch(() => {});
  };

  useEffect(() => {
    setCategory(defaultCategoryForStage(currentStage));
    loadFiles();
  }, [projectId, currentStage]);

  const filteredFiles = useMemo(() => {
    return files.filter((f) => {
      if (filterCategory !== "ALL" && f.category !== filterCategory)
        return false;
      if (onlyApproved && f.version_status !== "approved") return false;
      return true;
    });
  }, [files, filterCategory, onlyApproved]);

  const handleFilesSelected = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;

    setUploading(true);
    try {
      await crmApi.uploadProjectFiles(projectId, selected, {
        stage: currentStage,
        category,
        version_status: versionStatus,
        comment: comment.trim(),
      });
      setComment("");
      loadFiles();
    } catch (err: any) {
      alert(err?.message || "Ошибка загрузки файлов");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleStatusChange = async (fileId: string, nextStatus: string) => {
    try {
      await crmApi.updateProjectFileStatus(fileId, nextStatus);
      setFiles((prev) =>
        prev.map((f) =>
          f.id === fileId ? { ...f, version_status: nextStatus as any } : f,
        ),
      );
    } catch (err: any) {
      alert(err?.message || "Не удалось изменить статус файла");
    }
  };

  const handleDelete = async (fileId: string) => {
    if (!window.confirm("Удалить этот файл из архива объекта?")) return;
    try {
      await crmApi.deleteProjectFile(fileId);
      setFiles((prev) => prev.filter((f) => f.id !== fileId));
    } catch (err: any) {
      alert(err?.message || "Не удалось удалить файл");
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} Б`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
  };

  return (
    <div
      style={{
        padding: compact ? 10 : 14,
        backgroundColor: "#f8fafc",
        borderRadius: 8,
        border: "1px solid #cbd5e1",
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
        <span style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>
          📎 Чертежи, фото и документы ({filteredFiles.length} из {files.length}
          )
        </span>

        <div
          style={{
            display: "flex",
            gap: 6,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            style={{
              padding: "5px 8px",
              fontSize: 12,
              borderRadius: 5,
              border: "1px solid #cbd5e1",
              backgroundColor: "#fff",
            }}
          >
            {FILE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            value={versionStatus}
            onChange={(e) => setVersionStatus(e.target.value)}
            style={{
              padding: "5px 8px",
              fontSize: 12,
              borderRadius: 5,
              border: "1px solid #cbd5e1",
              backgroundColor: "#fff",
            }}
          >
            {VERSION_STATUSES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Комментарий / версия..."
            style={{
              width: 150,
              padding: "5px 8px",
              fontSize: 12,
              borderRadius: 5,
              border: "1px solid #cbd5e1",
            }}
          />

          <input
            ref={inputRef}
            type="file"
            multiple
            onChange={handleFilesSelected}
            style={{ display: "none" }}
          />

          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            style={{
              padding: "5px 12px",
              fontSize: 12,
              fontWeight: 600,
              color: "#fff",
              backgroundColor: uploading ? "#94a3b8" : "#2563eb",
              border: "none",
              borderRadius: 5,
              cursor: "pointer",
            }}
          >
            {uploading ? "Загружаем..." : "+ Прикрепить"}
          </button>
        </div>
      </div>

      {/* Вкладки быстрой фильтрации по разделам и статусу «Утверждённый» */}
      <div
        style={{
          display: "flex",
          gap: 5,
          flexWrap: "wrap",
          alignItems: "center",
          marginBottom: 10,
        }}
      >
        <button
          type="button"
          onClick={() => setFilterCategory("ALL")}
          style={{
            padding: "3px 8px",
            fontSize: 11,
            fontWeight: filterCategory === "ALL" ? 700 : 500,
            borderRadius: 4,
            border: "1px solid #cbd5e1",
            backgroundColor: filterCategory === "ALL" ? "#0f172a" : "#fff",
            color: filterCategory === "ALL" ? "#fff" : "#334155",
            cursor: "pointer",
          }}
        >
          Все
        </button>

        {FILE_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setFilterCategory(c.id)}
            style={{
              padding: "3px 8px",
              fontSize: 11,
              fontWeight: filterCategory === c.id ? 700 : 500,
              borderRadius: 4,
              border: "1px solid #cbd5e1",
              backgroundColor: filterCategory === c.id ? "#2563eb" : "#fff",
              color: filterCategory === c.id ? "#fff" : "#334155",
              cursor: "pointer",
            }}
          >
            {c.label}
          </button>
        ))}

        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            fontSize: 11,
            marginLeft: 6,
            cursor: "pointer",
            color: "#166534",
            fontWeight: 600,
          }}
        >
          <input
            type="checkbox"
            checked={onlyApproved}
            onChange={(e) => setOnlyApproved(e.target.checked)}
          />
          Только утверждённые
        </label>
      </div>

      {filteredFiles.length === 0 ? (
        <div style={{ fontSize: 12, color: "#64748b" }}>
          Нет файлов по выбранному фильтру. Выберите раздел, стадию версии и
          прикрепите файлы.
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(225px, 1fr))",
            gap: 8,
            maxHeight: compact ? 200 : 310,
            overflowY: "auto",
          }}
        >
          {filteredFiles.map((f) => {
            const isImage = f.content_type.startsWith("image/");
            const url = crmApi.getProjectFileUrl(f.id);
            const stMeta = getStageMeta(f.stage);
            const catMeta = FILE_CATEGORIES.find((c) => c.id === f.category);
            const verMeta =
              VERSION_STATUSES.find(
                (v) => v.id === (f.version_status || "draft"),
              ) || VERSION_STATUSES[0];
            const isOutdated = f.version_status === "outdated";

            return (
              <div
                key={f.id}
                style={{
                  padding: 8,
                  backgroundColor: "#fff",
                  borderRadius: 6,
                  border: `1.5px solid ${verMeta.border}`,
                  opacity: isOutdated ? 0.65 : 1,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: 6,
                }}
              >
                <div>
                  {isImage && (
                    <a href={url} target="_blank" rel="noreferrer">
                      <img
                        src={url}
                        alt={f.file_name}
                        style={{
                          width: "100%",
                          height: 80,
                          objectFit: "cover",
                          borderRadius: 4,
                          marginBottom: 6,
                        }}
                      />
                    </a>
                  )}

                  <select
                    value={f.version_status || "draft"}
                    onChange={(e) => handleStatusChange(f.id, e.target.value)}
                    style={{
                      width: "100%",
                      marginBottom: 5,
                      padding: "2px 6px",
                      fontSize: 11,
                      fontWeight: 700,
                      borderRadius: 4,
                      border: `1px solid ${verMeta.border}`,
                      backgroundColor: verMeta.bg,
                      color: verMeta.color,
                      cursor: "pointer",
                    }}
                  >
                    {VERSION_STATUSES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>

                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: "block",
                      fontSize: 12,
                      fontWeight: 600,
                      color: "#1e40af",
                      textDecoration: "none",
                      wordBreak: "break-word",
                    }}
                  >
                    {isImage ? "🖼️ " : "📄 "}
                    {f.file_name}
                  </a>

                  <div style={{ fontSize: 10, color: "#64748b", marginTop: 2 }}>
                    {catMeta?.label || "Файл"} • {stMeta.title} •{" "}
                    {formatSize(f.file_size)}
                  </div>

                  {f.comment && (
                    <div
                      style={{ fontSize: 11, color: "#334155", marginTop: 3 }}
                    >
                      💬 {f.comment}
                    </div>
                  )}
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      fontSize: 11,
                      color: "#2563eb",
                      textDecoration: "none",
                    }}
                  >
                    Открыть ↗
                  </a>

                  <button
                    type="button"
                    onClick={() => handleDelete(f.id)}
                    style={{
                      border: "none",
                      background: "none",
                      color: "#dc2626",
                      fontSize: 11,
                      cursor: "pointer",
                    }}
                  >
                    Удалить
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
