import { zodResolver } from "@hookform/resolvers/zod";
import { Calendar, Mail, Phone, Save, UserRound } from "lucide-react-native";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Text, View } from "react-native";
import { z } from "zod";

import { AppButton } from "@/components/ui/AppButton";
import { apiErrorMessage } from "@/lib/apiError";
import { useUpdateIdentity } from "@/lib/queries/profile";
import { toast } from "@/lib/toast";
import { dateOfBirthSchema } from "@/modules/auth/schemas/register.schema";
import { useThemeColors } from "@/theme/colors";
import type { UserIdentity } from "@/types";

import { DateField, formatIsoDate } from "./DateField";
import { Field, Section } from "./ProfileSections";

/** The backend phone rule (`IdentityInput.PHONE_REGEX`): 8 to 15 digits. */
const PHONE = /^(?=(?:\D*\d){8,15}\D*$)\+?[0-9 .()-]{8,20}$/;

const schema = z.object({
  fullName: z.string().trim().min(2, "Enter at least 2 characters").max(255, "At most 255 characters"),
  phone: z
    .string()
    .trim()
    .regex(PHONE, "Enter a valid phone number (8 to 15 digits)")
    .or(z.literal("")),
  dateOfBirth: dateOfBirthSchema.or(z.literal("")),
});

type PersonalInfoForm = z.infer<typeof schema>;

const valuesOf = (identity: UserIdentity): PersonalInfoForm => ({
  fullName: identity.fullName,
  phone: identity.phone ?? "",
  dateOfBirth: identity.dateOfBirth ?? "",
});

/** Name, phone and date of birth: read-only lines that turn into a form. */
export function PersonalInfoSection({ identity }: { identity: UserIdentity }) {
  const [editing, setEditing] = useState(false);
  const save = useUpdateIdentity();
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<PersonalInfoForm>({
    resolver: zodResolver(schema),
    values: valuesOf(identity),
    // A background refetch must not wipe what the student is typing.
    resetOptions: { keepDirtyValues: true },
  });

  const close = () => {
    reset(valuesOf(identity));
    setEditing(false);
  };

  const submit = handleSubmit(async (values) => {
    try {
      const saved = await save.mutateAsync({
        fullName: values.fullName,
        phone: values.phone || null,
        dateOfBirth: values.dateOfBirth || null,
      });
      reset(valuesOf(saved));
      setEditing(false);
      toast.success("Profile saved");
    } catch (error) {
      toast.error(apiErrorMessage(error));
    }
  });

  if (!editing) {
    return (
      <Section title="Basic information">
        <ContactRow icon={UserRound} label={identity.fullName} note="Full name" />
        <ContactRow icon={Mail} label={identity.email} note="Email" />
        <ContactRow icon={Phone} label={identity.phone || "Not provided"} note="Phone number" />
        <ContactRow icon={Calendar} label={formatIsoDate(identity.dateOfBirth)} note="Date of birth" last />
        <View className="mt-3">
          <AppButton label="Edit" variant="accentOutline" onPress={() => setEditing(true)} />
        </View>
      </Section>
    );
  }

  return (
    <Section title="Basic information">
      <Controller
        control={control}
        name="fullName"
        render={({ field }) => (
          <Field label="Full name" value={field.value} editable onChangeText={field.onChange} error={errors.fullName?.message} />
        )}
      />
      <Controller
        control={control}
        name="phone"
        render={({ field }) => (
          <Field
            label="Phone number"
            value={field.value}
            editable
            onChangeText={field.onChange}
            error={errors.phone?.message}
            keyboardType="phone-pad"
          />
        )}
      />
      <Controller
        control={control}
        name="dateOfBirth"
        render={({ field }) => (
          <DateField label="Date of birth" value={field.value} onChange={field.onChange} error={errors.dateOfBirth?.message} />
        )}
      />
      <View className="mt-3 flex-row gap-3">
        <View className="flex-1">
          <AppButton label="Cancel" variant="outline" disabled={save.isPending} onPress={close} />
        </View>
        <View className="flex-1">
          <AppButton
            label="Save"
            onPress={() => void submit()}
            disabled={!isDirty}
            loading={save.isPending}
            icon={<Save size={16} color="#FFFFFF" />}
          />
        </View>
      </View>
    </Section>
  );
}

/** One read-only contact line with a small icon. */
function ContactRow({
  icon: Icon,
  label,
  note,
  last,
}: {
  icon: typeof Mail;
  label: string;
  note: string;
  last?: boolean;
}) {
  const c = useThemeColors();
  return (
    <View
      style={last ? undefined : { borderBottomWidth: 1, borderBottomColor: c.line }}
      className="flex-row items-center gap-3 py-3"
    >
      <View className="h-8 w-8 items-center justify-center rounded-lg bg-raised dark:bg-raised-dark">
        <Icon size={15} color={c.inkMuted} />
      </View>
      <View className="flex-1">
        <Text className="text-[14px] text-ink dark:text-ink-dark" style={{ fontWeight: "600" }} numberOfLines={1}>
          {label}
        </Text>
        <Text className="text-[11px] text-ink-muted dark:text-ink-muted-dark">
          {note}
        </Text>
      </View>
    </View>
  );
}
