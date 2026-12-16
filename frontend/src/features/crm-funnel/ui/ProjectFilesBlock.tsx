import { useEffect, useRef, useState } from "react";
import { estimateApi } from "../../../api/estimateApi";
import type { ProjectFile } from "../../../types/estimate";
import { getStageMeta } from "../model/crmStages";

interface ProjectFilesBlockProps {
  projectId: string;
  currentStage: string;
  compact?: boolean;
}

const FILE_CATEGORIES = [
  { id: "measurement", label: "📐 Замеры / Обмеры" },
  { id: "design", label: "🎨 Дизайн-проект / 3D" },
  { id: "project_rd", label: "🏗️ Рабочий проект (РД)" },
  { id: "contract", label: "✍️ Договор / Скан" },
  { id: "photo_report", label: "📸 Фотоотчёт со стройки" },
  { id: "other", label: "📄 Прочие документы" },
];

function defaultCategoryForStage(stage: string): string {
  if (stage === "measurement") return "measurement";
  if (stage === "design") return "design";
  if (stage === "architecture") return "project_rd";
  if (stage === "contract") return "contract";
  if (stage === "construction" || stage === "handover") return "photo_report";
  return "other";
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
  const [comment, setComment] = useState("");
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const loadFiles = () => {
    estimateApi
      .listProjectFiles(projectId)
      .then(setFiles)
      .catch(() => {});
  };

  useEffect(() => {
    setCategory(defaultCategoryForStage(currentStage));
    loadFiles();
  }, [projectId, currentStage]);

  const handleFilesSelected = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;

    setUploading(true);
    try {
      await estimateApi.uploadProjectFiles(projectId, selected, {
        stage: currentStage,
        category,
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

  const handleDelete = async (fileId: string) => {
    if (!window.confirm("Удалить этот файл из архива объекта?")) return;
    try {
      await estimateApi.deleteProjectFile(fileId);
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
          📎 Чертежи, фото и документы объекта ({files.length})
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

          <input
            type="text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Подпись к файлу..."
            style={{
              width: 160,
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
            {uploading ? "Загружаем..." : "+ Прикрепить фото / файл"}
          </button>
        </div>
      </div>

      {files.length === 0 ? (
        <div style={{ fontSize: 12, color: "#64748b" }}>
          Пока нет прикреплённых файлов. Вы можете загрузить сразу несколько
          фото или PDF-чертежей.
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))",
            gap: 8,
            maxHeight: compact ? 180 : 280,
            overflowY: "auto",
          }}
        >
          {files.map((f) => {
            const isImage = f.content_type.startsWith("image/");
            const url = estimateApi.getProjectFileUrl(f.id);
            const stMeta = getStageMeta(f.stage);
            const catMeta = FILE_CATEGORIES.find((c) => c.id === f.category);

            return (
              <div
                key={f.id}
                style={{
                  padding: 8,
                  backgroundColor: "#fff",
                  borderRadius: 6,
                  border: "1px solid #e2e8f0",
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
                          height: 85,
                          objectFit: "cover",
                          borderRadius: 4,
                          marginBottom: 6,
                        }}
                      />
                    </a>
                  )}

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
