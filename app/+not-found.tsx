import { Redirect } from "expo-router";

/** An old or mistyped link opens the app's start screen, not Expo's debug page. */
export default function NotFound() {
  return <Redirect href="/" />;
}
