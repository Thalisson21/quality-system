export type DocumentType = 'CPF' | 'CNPJ';

export interface Client {
  id: string;
  name: string;
  documentType: DocumentType;
  document: string;
  email: string;
  phone: string;
  address: string;
}
