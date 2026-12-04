// src/types/auth.ts
//
// LOGIN TYPES: the logged-in user (MerchantUser), the login form values, and
// the saved session (AuthSession) kept in AuthContext and on the phone.
//   id         the server's "userid" of this login (each user of a merchant has their own)
//   merchantId the business this user belongs to (shared by all its users)

export type MerchantRole = 'MERCHANT';

export type MerchantStatus = 'ACTIVE' | 'SUSPENDED';

export interface MerchantUser {
    id: string;
    merchantId: string;
    username: string;
    fullName: string;
    email: string;
    role: MerchantRole;
    status: MerchantStatus;
}

export interface LoginCredentials {
    username: string;
    password: string;
}

export interface AuthSession {
    accessToken: string;
    user: MerchantUser;
    loginTime?: string;
    picture?: string;
}