// src/app/index.tsx
//
// START SCREEN (route "/"): shows nothing itself.
// It sends the user to the right place when the app opens:
//   logged in  -> /dashboard
//   logged out -> /login

import { Redirect } from 'expo-router';

import { useAuth } from '@/context/AuthContext';

export default function Index() {
  const { isAuthenticated } = useAuth();

  return (
      <Redirect
          href={isAuthenticated ? '/dashboard' : '/login'}
      />
  );
}
