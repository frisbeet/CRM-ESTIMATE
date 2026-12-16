import { useEffect, useState } from "react";
import { estimateApi } from "../../../api/estimateApi";
import type { CatalogItem } from "../../../types/estimate";
import { formatMoney } from "../../../utils/estimateCalculations";

interface CatalogPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (catalogItem: CatalogItem) => Promise<void>;
}

export function CatalogPickerModal({
  isOpen,
  onClose,
  onSelect,
}: CatalogPickerModalProps) {
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [insertingId, setInsertingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await estimateApi.getCatalog(search);
        if (active) setItems(data || []);
      } catch (err: any) {
        if (active) setError(err.message || "Ошибка загрузки справочника");
      } finally {
        if (active) setLoading(false);
      }
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isOpen, search]);

  if (!isOpen) return null;

  const handleInsert = async (item: CatalogItem) => {
    setInsertingId(item.id);
    try {
      await onSelect(item);
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setInsertingId(null);
    }
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!window.confirm("Удалить эту расценку из справочника?")) return;
    try {
      await estimateApi.deleteCatalogItem(id);
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 23, 42, 0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 780,
          maxHeight: "82vh",
          backgroundColor: "#fff",
          borderRadius: 10,
          boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.15)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          position: "fixed",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "14px 18px",
            borderBottom: "1px solid #e2e8f0",
            backgroundColor: "#f8fafc",
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: 17, color: "#0f172a" }}>
              📚 Справочник типовых работ и материалов
            </h3>
            <span style={{ fontSize: 12, color: "#64748b" }}>
              Сохраняйте позиции из любой сметы кнопкой ★ и вставляйте сюда
            </span>
          </div>

          <button
            onClick={onClose}
            style={{
              width: 30,
              height: 30,
              borderRadius: 6,
              border: "1px solid #cbd5e1",
              backgroundColor: "#fff",
              cursor: "pointer",
              fontWeight: 700,
            }}
          >
            ✕
          </button>
        </div>

        <div
          style={{ padding: "12px 18px", borderBottom: "1px solid #f1f5f9" }}
        >
          <input
            autoFocus
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="🔍 Начните вводить название работы или материала..."
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: "8px 12px",
              fontSize: 14,
              border: "1px solid #cbd5e1",
              borderRadius: 6,
              outline: "none",
            }}
          />
        </div>

        {error && (
          <div
            style={{
              padding: "8px 18px",
              backgroundColor: "#fee2e2",
              color: "#b91c1c",
              fontSize: 13,
            }}
          >
            {error}
          </div>
        )}

        <div style={{ flex: 1, overflowY: "auto", padding: "12px 18px" }}>
          {loading ? (
            <div style={{ textAlign: "center", padding: 30, color: "#64748b" }}>
              Загрузка расценок...
            </div>
          ) : items.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: 36,
                color: "#64748b",
                fontSize: 14,
              }}
            >
              Справочник пуст или ничего не найдено.
              <br />
              Нажмите кнопку <strong>★</strong> рядом с названием работы или
              ресурса, чтобы сохранить её сюда.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {items.map((item) => {
                const isWork = item.type === "Работа";
                const childCount = item.children?.length || 0;

                return (
                  <div
                    key={item.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 12,
                      padding: "10px 14px",
                      border: "1px solid #e2e8f0",
                      borderRadius: 8,
                      backgroundColor: isWork ? "#f8fafc" : "#fff",
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          marginBottom: 4,
                        }}
                      >
                        <span
                          style={{
                            padding: "2px 7px",
                            fontSize: 11,
                            fontWeight: 600,
                            borderRadius: 4,
                            backgroundColor: isWork ? "#dbeafe" : "#f1f5f9",
                            color: isWork ? "#1e40af" : "#475569",
                          }}
                        >
                          {item.type}
                        </span>
                        <span style={{ fontSize: 12, color: "#64748b" }}>
                          Ед. изм.: <strong>{item.unit}</strong>
                        </span>
                        {childCount > 0 && (
                          <span style={{ fontSize: 12, color: "#0369a1" }}>
                            • Включает ресурсов: {childCount}
                          </span>
                        )}
                      </div>

                      <div
                        style={{
                          fontSize: 14,
                          fontWeight: 600,
                          color: "#0f172a",
                        }}
                      >
                        {item.description}
                      </div>

                      {childCount === 0 && (
                        <div
                          style={{
                            fontSize: 12,
                            color: "#475569",
                            marginTop: 4,
                          }}
                        >
                          Себестоимость:{" "}
                          <strong>{formatMoney(item.cost_unit_price)}</strong> •{" "}
                          Цена заказчика:{" "}
                          <strong>{formatMoney(item.unit_price)}</strong>
                        </div>
                      )}
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        flexShrink: 0,
                      }}
                    >
                      <button
                        disabled={insertingId === item.id}
                        onClick={() => handleInsert(item)}
                        style={{
                          padding: "6px 12px",
                          fontSize: 13,
                          fontWeight: 600,
                          color: "#fff",
                          backgroundColor: "#2563eb",
                          border: "none",
                          borderRadius: 6,
                          cursor: "pointer",
                        }}
                      >
                        {insertingId === item.id ? "Вставка..." : "+ В смету"}
                      </button>

                      <button
                        onClick={(e) => handleDelete(e, item.id)}
                        title="Удалить из справочника"
                        style={{
                          padding: "6px 9px",
                          fontSize: 12,
                          color: "#dc2626",
                          backgroundColor: "#fee2e2",
                          border: "1px solid #fecaca",
                          borderRadius: 6,
                          cursor: "pointer",
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
