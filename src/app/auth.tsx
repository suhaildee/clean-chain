import { Redirect } from 'expo-router';

/** Sign-in redirect target (cleanchain://auth). The sign-in sheet handles it; this only catches strays. */
export default function AuthRedirect() {
  return <Redirect href="/" />;
}
