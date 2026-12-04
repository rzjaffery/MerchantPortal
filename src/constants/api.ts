// src/constants/api.ts
//
// SERVER SETTINGS AND SWITCHES. Change server-related settings here only.
//
//   API_BASE_URL     the middleware address. Every call goes to API_BASE_URL/<endpoint>.
//                    The phone must be on the office network / VPN to reach it.
//   API_ENCRYPT_KEY  fixed key the server expects in every request body ("encryptkey").
//   PIN_ENCRYPT_KEY  key used to encrypt PINs (utils/pinBlock.ts).
//                    Both keys come from .env.local (EXPO_PUBLIC_API_ENCRYPT_KEY and
//                    EXPO_PUBLIC_PIN_ENCRYPT_KEY). Never write the real keys in code
//                    or commit .env.local.
//   USE_DEMO_API     true = log in with the demo account, no server needed.
//   USE_DUMMY_OTP    true = no SMS is sent; the OTP is always DUMMY_OTP.
//                    Set false once the server's SMS / OTP is ready.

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