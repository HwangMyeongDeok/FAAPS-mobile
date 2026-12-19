/**
 * Live password checklist for the register wizard.
 *
 * The rules mirror `register.schema.ts` (`passwordSchema` plus the
 * "must not contain your Student ID, name or email" refinement) so what the
 * user sees ticking is exactly what the form will accept.
 *
 * It subscribes to the password fields with `useWatch` inside this small
 * component, so a keystroke re-renders only the checklist, never the whole
 * wizard/form.
 */
import { CircleCheck, CircleX } from "lucide-react-native";
import { useWatch, type Control } from "react-hook-form";
import { View } from "react-native";
import { Text } from "@/components/ui/Text";

import { useThemeColors } from "@/theme/colors";
import { passwordContainsPersonalInfo, type RegisterInput } from "../schemas/register.schema";

interface Person {
  studentCode: string;
  fullName: string;
  email: string;
}

interface Rule {
  key: string;
  label: string;
  test: (value: string, person: Person) => boolean;
}

/** Same thresholds as `passwordSchema` (8..72) plus the character classes. */
const RULES: Rule[] = [
  { key: "length", label: "At least 8 characters", test: (v) => v.length >= 8 && v.length <= 72 },
  { key: "lower", label: "A lowercase letter", test: (v) => /[a-z]/.test(v) },
  { key: "upper", label: "An uppercase letter", test: (v) => /[A-Z]/.test(v) },
  { key: "digit", label: "A number", test: (v) => /\d/.test(v) },
  { key: "special", label: "A special character (@ # $ ! …)", test: (v) => /[^A-Za-z0-9]/.test(v) },
  {
    key: "personal",
    label: "Not your Student ID, name or email",
    test: (v, person) => !passwordContainsPersonalInfo(v, person),
  },
];

function RuleRow({ passed, label }: { passed: boolean; label: string }) {
  const c = useThemeColors();
  const Icon = passed ? CircleCheck : CircleX;
  return (
    <View className="flex-row items-center gap-1.5">
      <Icon size={13} color={passed ? c.success : c.inkFaint} />
      <Text
        className="flex-1 text-[11px] leading-4"
        style={{ color: passed ? c.success : c.inkFaint }}
      >
        {label}
      </Text>
    </View>
  );
}

export function PasswordChecklist({ control }: { control: Control<RegisterInput> }) {
  const [password, confirmPassword, studentCode, fullName, email] = useWatch({
    control,
    name: ["password", "confirmPassword", "studentCode", "fullName", "email"],
  });

  const person: Person = {
    studentCode: studentCode ?? "",
    fullName: fullName ?? "",
    email: email ?? "",
  };
  const value = password ?? "";
  const confirm = confirmPassword ?? "";

  return (
    <View className="mt-1.5 gap-1">
      {RULES.map((rule) => (
        <RuleRow key={rule.key} passed={rule.test(value, person)} label={rule.label} />
      ))}
      {confirm.length > 0 ? (
        <RuleRow passed={value === confirm} label="Passwords match" />
      ) : null}
    </View>
  );
}
