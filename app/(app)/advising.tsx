/**
 * Compatibility shim for the old `/(app)/advising` path.
 *
 * Tickets now live in the Advising tab next to Appointments
 * (`/(app)/(tabs)/appointments?view=tickets`). Server deep links may still
 * carry the old path (with `?conversation=<id>`), so this route forwards them.
 */
import { Redirect, useLocalSearchParams } from "expo-router";

export default function AdvisingRedirect() {
  const { conversation } = useLocalSearchParams<{ conversation?: string }>();
  return (
    <Redirect
      href={{
        pathname: "/(app)/(tabs)/appointments",
        params: conversation ? { view: "tickets", conversation } : { view: "tickets" },
      }}
    />
  );
}
