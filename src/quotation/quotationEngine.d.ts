export interface QuotationProduct {
  id: string; group: string; name: string; price: number; period: string;
  docs?: number; employees?: number; fe?: boolean; ne?: boolean; unlimited?: boolean;
  recharge?: 'docs' | 'employees'; custom?: boolean; benefits: string[];
}
export interface QuotationItem extends Omit<QuotationProduct, 'benefits'> {
  qty: number; benefits: Array<{ text: string; on: boolean }>;
}
export type QuotationForm = Record<string, string>
export const catalog: QuotationProduct[]
export function defaults(): QuotationForm
export function totals(items: QuotationItem[], f: QuotationForm): { subtotal: number; discount: number; net: number; tax: number; total: number }
export function validation(items: QuotationItem[], f: QuotationForm): string[]
export function coverage(items: QuotationItem[], f: QuotationForm): string[]
export function paymentLines(f: QuotationForm): string
export function paymentMessage(f: QuotationForm): string
export function buildPdf(data: { f: QuotationForm; items: QuotationItem[] }): Uint8Array
export const LOGO_PNG: string
export const PAYMENT_QR_PNG: string
