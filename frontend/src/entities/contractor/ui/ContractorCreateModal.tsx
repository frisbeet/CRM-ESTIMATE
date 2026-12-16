import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { estimateApi } from "../../../api/estimateApi";
import type { Contractor } from "../../../types/estimate";

interface ContractorCreateModalProps {
  isOpen: boolean;
  initialContractor?: Contractor | null;
  onClose: () => void;
  onSaved: (contractor: Contractor, isEdit: boolean) => Promise<void>;
}

export function ContractorCreateModal({
  isOpen,
  initialContractor,
  onClose,
  onSaved,
}: ContractorCreateModalProps) {
  const [name, setName] = useState("");
  const [legalName, setLegalName] = useState("");
  const [inn, setInn] = useState("");
  const [kpp, setKpp] = useState("");
  const [ogrn, setOgrn] = useState("");
  const [legalAddress, setLegalAddress] = useState("");
  const [bankName, setBankName] = useState("");
  const [bik, setBik] = useState("");
  const [checkingAccount, setCheckingAccount] = useState("");
  const [correspondentAccount, setCorrespondentAccount] = useState("");
  const [directorPosition, setDirectorPosition] = useState(
    "Генеральный директор",
  );
  const [directorName, setDirectorName] = useState("");
  const [phone, setPhone] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const firstInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    if (initialContractor) {
      setName(initialContractor.name || "");
      setLegalName(initialContractor.legal_name || "");
      setInn(initialContractor.inn || "");
      setKpp(initialContractor.kpp || "");
      setOgrn(initialContractor.ogrn || "");
      setLegalAddress(initialContractor.legal_address || "");
      setBankName(initialContractor.bank_name || "");
      setBik(initialContractor.bik || "");
      setCheckingAccount(initialContractor.checking_account || "");
      setCorrespondentAccount(initialContractor.correspondent_account || "");
      setDirectorPosition(
        initialContractor.director_position || "Генеральный директор",
      );
      setDirectorName(initialContractor.director_name || "");
      setPhone(initialContractor.phone || "");
      setSpecialty(initialContractor.specialty || "");
    } else {
      setName("");
      setLegalName("");
      setInn("");
      setKpp("");
      setOgrn("");
      setLegalAddress("");
      setBankName("");
      setBik("");
      setCheckingAccount("");
      setCorrespondentAccount("");
      setDirectorPosition("Генеральный директор");
      setDirectorName("");
      setPhone("");
      setSpecialty("");
    }
    setError(null);

    const timer = setTimeout(() => {
      firstInputRef.current?.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, [isOpen, initialContractor]);

  if (!isOpen) return null;

  const isEdit = Boolean(initialContractor);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Укажите краткое название подрядчика или бригады");
      return;
    }
    setSaving(true);
    setError(null);

    const payload = {
      name: name.trim(),
      legal_name: legalName.trim(),
      inn: inn.trim(),
      kpp: kpp.trim(),
      ogrn: ogrn.trim(),
      legal_address: legalAddress.trim(),
      bank_name: bankName.trim(),
      bik: bik.trim(),
      checking_account: checkingAccount.trim(),
      correspondent_account: correspondentAccount.trim(),
      director_position: directorPosition.trim() || "Генеральный директор",
      director_name: directorName.trim(),
      phone: phone.trim(),
      specialty: specialty.trim(),
    };

    try {
      const saved =
        isEdit && initialContractor
          ? await estimateApi.updateContractor(initialContractor.id, payload)
          : await estimateApi.createContractor(payload);
      await onSaved(saved, isEdit);
      onClose();
    } catch (err: any) {
      setError(err.message || "Ошибка сохранения подрядчика");
    } finally {
      setSaving(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    boxSizing: "border-box",
    padding: "7px 10px",
    fontSize: 13,
    border: "1px solid #cbd5e1",
    borderRadius: 6,
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    fontSize: 12,
    fontWeight: 600,
    color: "#334155",
    marginBottom: 4,
  };

  return createPortal(
    <div
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      onKeyDown={(e) => e.stopPropagation()}
      onKeyUp={(e) => e.stopPropagation()}
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 23, 42, 0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1100,
        padding: 20,
      }}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (
            e.key === "Enter" &&
            (e.target as HTMLElement).tagName === "INPUT"
          ) {
            e.preventDefault();
          }
        }}
        style={{
          width: "100%",
          maxWidth: 680,
          maxHeight: "90vh",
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
              👷 Новый подрядчик и реквизиты для КС-2
            </h3>
            <span style={{ fontSize: 12, color: "#64748b" }}>
              Реквизиты можно заполнить сразу или дополнить позже перед
              формированием актов
            </span>
          </div>
          <button
            type="button"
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

        <div
          style={{
            flex: 1,
            overflowY: "auto",
            padding: "16px 18px",
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          {/* Основная информация */}
          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
          >
            <div>
              <label style={labelStyle}>Краткое название в смете *</label>
              <input
                ref={firstInputRef}
                required
                placeholder="Например: ООО СтройМонтаж / Бригада Иванова"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Специализация / вид работ</label>
              <input
                placeholder="Электрика, отделка, сантехника..."
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>

          <div
            style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 12 }}
          >
            <div>
              <label style={labelStyle}>
                Полное наименование юр. лица / ИП (для КС-2)
              </label>
              <input
                placeholder="Общество с ограниченной ответственностью «СтройМонтаж»"
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Телефон контакта</label>
              <input
                placeholder="+7 (999) 000-00-00"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>

          {/* Налоговые реквизиты */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr 1fr",
              gap: 12,
            }}
          >
            <div>
              <label style={labelStyle}>ИНН</label>
              <input
                placeholder="7700000000"
                value={inn}
                onChange={(e) => setInn(e.target.value)}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>КПП</label>
              <input
                placeholder="770001001"
                value={kpp}
                onChange={(e) => setKpp(e.target.value)}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>ОГРН / ОГРНИП</label>
              <input
                placeholder="1027700000000"
                value={ogrn}
                onChange={(e) => setOgrn(e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>

          <div>
            <label style={labelStyle}>Юридический адрес</label>
            <input
              placeholder="123456, г. Москва, ул. Примерная, д. 1, офис 10"
              value={legalAddress}
              onChange={(e) => setLegalAddress(e.target.value)}
              style={inputStyle}
            />
          </div>

          {/* Банковские реквизиты */}
          <div
            style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 12 }}
          >
            <div>
              <label style={labelStyle}>Наименование банка</label>
              <input
                placeholder="ПАО Сбербанк"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>БИК</label>
              <input
                placeholder="044525225"
                value={bik}
                onChange={(e) => setBik(e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>

          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
          >
            <div>
              <label style={labelStyle}>Расчётный счёт (р/с)</label>
              <input
                placeholder="40702810..."
                value={checkingAccount}
                onChange={(e) => setCheckingAccount(e.target.value)}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Корреспондентский счёт (к/с)</label>
              <input
                placeholder="30101810..."
                value={correspondentAccount}
                onChange={(e) => setCorrespondentAccount(e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>

          {/* Подписант для КС-2 */}
          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
          >
            <div>
              <label style={labelStyle}>Должность подписанта (для КС-2)</label>
              <input
                value={directorPosition}
                onChange={(e) => setDirectorPosition(e.target.value)}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>ФИО подписанта (Иванов И.И.)</label>
              <input
                placeholder="Иванов Иван Иванович"
                value={directorName}
                onChange={(e) => setDirectorName(e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: 10,
            padding: "12px 18px",
            borderTop: "1px solid #e2e8f0",
            backgroundColor: "#f8fafc",
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "8px 14px",
              fontSize: 13,
              borderRadius: 6,
              border: "1px solid #cbd5e1",
              backgroundColor: "#fff",
              cursor: "pointer",
            }}
          >
            Отмена
          </button>

          <button
            type="submit"
            disabled={saving}
            style={{
              padding: "8px 16px",
              fontSize: 13,
              fontWeight: 600,
              color: "#fff",
              backgroundColor: "#2563eb",
              border: "none",
              borderRadius: 6,
              cursor: "pointer",
            }}
          >
            {saving ? "Сохранение..." : "Сохранить и назначить"}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
