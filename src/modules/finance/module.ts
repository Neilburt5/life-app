import type { ModuleData } from '../../data/modules';
import { financeSheets } from './excelSheets';
import { isAccount, isInvestment, isMerchantRule, isSubscription, isTransaction } from './domain/legacyBackup';

/** Finanzas in the global backup and Excel export. */
export const financeModule: ModuleData = {
  id: 'finance',
  tables: [
    { name: 'financeAccounts', key: 'id', label: 'Cuentas', isValid: isAccount },
    { name: 'financeTransactions', key: 'id', label: 'Movimientos', isValid: isTransaction },
    { name: 'financeSubscriptions', key: 'id', label: 'Suscripciones', isValid: isSubscription },
    { name: 'financeInvestments', key: 'id', label: 'Inversiones', isValid: isInvestment },
    { name: 'financeMerchantRules', key: 'merchant', label: 'Reglas de comercios', isValid: isMerchantRule },
  ],
  sheets: financeSheets,
};
