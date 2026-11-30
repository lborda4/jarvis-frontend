import { apiClient } from './apiClient'
import type { BillingOrder, BillingOrders, BillingOverview, BillingWidgetCheckout, CreateBillingOrder } from '../types/billing'
export const fetchBillingOverview = async (signal?: AbortSignal): Promise<BillingOverview> => (await apiClient.get('/billing/overview', { signal })).data
export const fetchBillingOrders = async (page = 1, signal?: AbortSignal): Promise<BillingOrders> => (await apiClient.get('/billing/orders', { params: { page, pageSize: 10 }, signal })).data
export const createBillingOrder = async (input: CreateBillingOrder): Promise<BillingOrder> => (await apiClient.post('/billing/orders', input)).data
export const cancelBillingOrder = async (id: string): Promise<BillingOrder> => (await apiClient.post('/billing/orders/' + encodeURIComponent(id) + '/cancel')).data
export const startBillingCheckout = async (id: string): Promise<BillingWidgetCheckout> => (await apiClient.post('/billing/orders/' + encodeURIComponent(id) + '/checkout')).data

