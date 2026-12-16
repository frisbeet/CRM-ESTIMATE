export const formatMoney = (val: number) =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 2,
  }).format(val);

export const parseStrictNumber = (p: any) => {
  const cleaned = String(p.newValue ?? "")
    .replace(",", ".")
    .replace(/\s+/g, "");
  if (cleaned === "" || !/^\d+(\.\d+)?$/.test(cleaned)) {
    return p.oldValue ?? 0;
  }
  const num = Number(cleaned);
  return num >= 0 ? num : (p.oldValue ?? 0);
};
