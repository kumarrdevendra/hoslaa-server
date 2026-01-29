export interface AuthUser {
  id: string;
  role: 'ADMIN' | 'FREELANCER' | 'CLIENT' | 'SERVICE_PROVIDER';
}