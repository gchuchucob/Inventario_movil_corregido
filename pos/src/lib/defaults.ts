import { StoreProfile } from '../types';

/** Perfil vacío para un negocio nuevo: el encargado lo completa en Configuración. */
export function createStoreProfile(storeName: string): StoreProfile {
  return {
    storeName,
    legalName: '',
    taxNumber: '',
    address: '',
    phone: '',
    currency: 'USD',
    currencySymbol: '$',
    receiptFooter: 'Gracias por su compra',
    defaultTaxRate: 0,
  };
}

export const EMPTY_STORE_PROFILE: StoreProfile = createStoreProfile('');
