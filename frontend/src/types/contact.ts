export interface Contact {
    id: string;
    clientId: string;
    firstName: string;
    lastName: string;
    email: string | null;
    phone: string | null;
    title: string | null;
    isPrimary: boolean;
    createdAt: string;
    updatedAt: string;
  }
  
  export interface CreateContactInput {
    firstName: string;
    lastName: string;
    email?: string;
    phone?: string;
    title?: string;
    isPrimary?: boolean;
  }

  export interface UpdateContactInput {
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
    title?: string;
    isPrimary?: boolean;
  }