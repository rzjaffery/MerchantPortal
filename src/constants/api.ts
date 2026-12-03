// src/constants/api.ts

// The server address. If it changes, change it here only.
export const API_BASE_URL =
    'http://192.168.100.115:8010/RAWMiddlewareServiceGateway/webresources/merchant/portal'; //InHouse URL

// The fixed key the server expects on every request. Set in .env.local.
export const API_ENCRYPT_KEY = process.env.EXPO_PUBLIC_API_ENCRYPT_KEY ?? '';

// true = demo login (no server needed), false = real server.
export const USE_DEMO_API = false;

export const PIN_ENCRYPT_KEY = process.env.EXPO_PUBLIC_PIN_ENCRYPT_KEY ?? '';
export const USE_DUMMY_OTP = true;
export const DUMMY_OTP = '123456';