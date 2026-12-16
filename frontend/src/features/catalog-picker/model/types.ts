export interface CatalogItem {
  id: string;
  type: string;
  description: string;
  unit: string;
  cost_unit_price: number;
  unit_price: number;
  children: Array<{
    type: string;
    description: string;
    quantity: number;
    unit: string;
    cost_unit_price: number;
    unit_price: number;
  }>;
}
