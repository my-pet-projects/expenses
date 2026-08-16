export type ImportedTransaction = {
  account: string;
  subAccount: string;
  bookingDate: string;
  transactionType: string;
  description: string;
  bankRef: string;
  cardNumber: string;
  amountMinorUnits: number;
  currency: string;
};
