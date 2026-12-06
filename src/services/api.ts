import type { ElectronStockAPI } from '../../shared/types';

declare global {
  interface Window {
    stockAPI: ElectronStockAPI;
  }
}

export const api: ElectronStockAPI = window.stockAPI;
