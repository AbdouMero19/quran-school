import type { ReactNode } from "react";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from "react-native";

import { styles } from "../theme/styles";
import type { Choice } from "../types";
import { useLanguage } from "../i18n/LanguageContext";

export { CalendarField } from "./CalendarField";

export function Section({
  action,
  children,
  title,
}: {
  action?: ReactNode;
  children: ReactNode;
  title: string;
}) {
  const { isRTL, translate } = useLanguage();

  return (
    <View style={styles.section}>
      <View style={[styles.sectionHeader, isRTL && styles.rtlRow]}>
        <Text style={[styles.sectionTitle, isRTL && styles.rtlText]}>
          {translate(title)}
        </Text>
        {action}
      </View>
      <View style={styles.stackSmall}>{children}</View>
    </View>
  );
}

export function MetricCard({ label, value }: { label: string; value: string }) {
  const { isRTL, translate } = useLanguage();

  return (
    <View style={styles.metricCard}>
      <Text style={[styles.metricValue, isRTL && styles.rtlText]}>{value}</Text>
      <Text style={[styles.metricLabel, isRTL && styles.rtlText]}>
        {translate(label)}
      </Text>
    </View>
  );
}

export function Field({
  label,
  multiline,
  style,
  ...props
}: TextInputProps & { label: string }) {
  const { isRTL, translate } = useLanguage();

  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, isRTL && styles.rtlText]}>{translate(label)}</Text>
      <TextInput
        {...props}
        multiline={multiline}
        placeholder={props.placeholder ? translate(props.placeholder) : undefined}
        placeholderTextColor="#7b8494"
        style={[
          styles.input,
          multiline && styles.inputMultiline,
          isRTL && styles.rtlInput,
          style,
        ]}
      />
    </View>
  );
}

export function ChoiceRow({
  choices,
  emptyText,
  label,
  onChange,
  value,
}: {
  choices: Choice[];
  emptyText?: string;
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  const { isRTL, translate } = useLanguage();

  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, isRTL && styles.rtlText]}>{translate(label)}</Text>
      {choices.length === 0 ? (
        <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
          {translate(emptyText ?? "No options.")}
        </Text>
      ) : (
        <View style={[styles.choiceWrap, isRTL && styles.rtlRow]}>
          {choices.map((choice) => (
            <Pressable
              key={choice.value}
              onPress={() => onChange(choice.value)}
              style={[
                styles.choiceButton,
                value === choice.value && styles.choiceButtonActive,
              ]}
            >
              <Text
                style={[
                  styles.choiceLabel,
                  value === choice.value && styles.choiceLabelActive,
                ]}
              >
                {translate(choice.label)}
              </Text>
              {choice.detail ? (
                <Text
                  style={[
                    styles.choiceDetail,
                    value === choice.value && styles.choiceDetailActive,
                  ]}
                >
                  {translate(choice.detail)}
                </Text>
              ) : null}
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

export function MultiChoiceRow({
  choices,
  emptyText,
  label,
  onChange,
  values,
}: {
  choices: Choice[];
  emptyText?: string;
  label: string;
  onChange: (values: string[]) => void;
  values: string[];
}) {
  const { isRTL, translate } = useLanguage();

  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, isRTL && styles.rtlText]}>{translate(label)}</Text>
      {choices.length === 0 ? (
        <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
          {translate(emptyText ?? "No options.")}
        </Text>
      ) : (
        <View style={styles.stackSmall}>
          {choices.map((choice) => {
            const selected = values.includes(choice.value);

            return (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected }}
                key={choice.value}
                onPress={() =>
                  onChange(
                    selected
                      ? values.filter((value) => value !== choice.value)
                      : [...values, choice.value],
                  )
                }
                style={[
                  styles.multiChoiceButton,
                  isRTL && styles.rtlRow,
                  selected && styles.choiceButtonActive,
                ]}
              >
                <Ionicons
                  color={selected ? "#168f7d" : "#64748b"}
                  name={selected ? "checkbox" : "square-outline"}
                  size={21}
                />
                <View style={styles.multiChoiceCopy}>
                  <Text
                    style={[
                      styles.choiceLabel,
                      isRTL && styles.rtlText,
                      selected && styles.choiceLabelActive,
                    ]}
                  >
                    {translate(choice.label)}
                  </Text>
                  {choice.detail ? (
                    <Text
                      style={[
                        styles.choiceDetail,
                        isRTL && styles.rtlText,
                        selected && styles.choiceDetailActive,
                      ]}
                    >
                      {translate(choice.detail)}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

export function CheckboxToggle({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  const { isRTL, translate } = useLanguage();

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={[styles.checkboxToggle, isRTL && styles.rtlRow]}
    >
      <Ionicons
        color={checked ? "#168f7d" : "#64748b"}
        name={checked ? "checkbox" : "square-outline"}
        size={22}
      />
      <Text style={[styles.checkboxToggleText, isRTL && styles.rtlText]}>
        {translate(label)}
      </Text>
    </Pressable>
  );
}

export function PrimaryButton({
  disabled,
  label,
  onPress,
}: {
  disabled?: boolean;
  label: string;
  onPress: () => void;
}) {
  const { translate } = useLanguage();

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={[styles.primaryButton, disabled && styles.buttonDisabled]}
    >
      <Text style={styles.primaryButtonText}>{translate(label)}</Text>
    </Pressable>
  );
}

export function SmallButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { translate } = useLanguage();

  return (
    <Pressable onPress={onPress} style={styles.smallButton}>
      <Text style={styles.smallButtonText}>{translate(label)}</Text>
    </Pressable>
  );
}

export function EditButton({
  disabled,
  label = "Modify",
  onPress,
}: {
  disabled?: boolean;
  label?: string;
  onPress: () => void;
}) {
  const { translate } = useLanguage();

  return (
    <Pressable
      accessibilityLabel={translate(label)}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[styles.editIconButton, disabled && styles.buttonDisabled]}
    >
      <Ionicons color="#126f62" name="pencil-outline" size={19} />
    </Pressable>
  );
}

export function DeleteButton({
  confirmMessage,
  disabled,
  label,
  onConfirm,
}: {
  confirmMessage: string;
  disabled?: boolean;
  label: string;
  onConfirm: () => Promise<boolean>;
}) {
  const { isRTL, translate } = useLanguage();
  const [isConfirming, setIsConfirming] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleConfirm = async () => {
    if (isDeleting) {
      return;
    }

    setIsDeleting(true);
    const deleted = await onConfirm();
    setIsDeleting(false);

    if (deleted) {
      setIsConfirming(false);
    }
  };

  return (
    <>
      <Pressable
        accessibilityLabel={translate(label)}
        accessibilityRole="button"
        disabled={disabled}
        onPress={() => setIsConfirming(true)}
        style={[styles.deleteIconButton, disabled && styles.buttonDisabled]}
      >
        <Ionicons color="#b42318" name="trash-outline" size={19} />
      </Pressable>

      <Modal
        animationType="fade"
        onRequestClose={() => setIsConfirming(false)}
        transparent
        visible={isConfirming}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.confirmPanel}>
            <View style={styles.confirmIcon}>
              <Ionicons color="#b42318" name="trash-outline" size={28} />
            </View>
            <Text style={[styles.confirmTitle, isRTL && styles.rtlText]}>
              {translate("Confirm deletion")}
            </Text>
            <Text style={[styles.confirmMessage, isRTL && styles.rtlText]}>
              {translate(confirmMessage)}
            </Text>
            <View style={[styles.confirmActions, isRTL && styles.rtlRow]}>
              <Pressable
                disabled={isDeleting}
                onPress={() => setIsConfirming(false)}
                style={styles.confirmCancelButton}
              >
                <Text style={styles.confirmCancelText}>{translate("Cancel")}</Text>
              </Pressable>
              <Pressable
                disabled={isDeleting}
                onPress={() => void handleConfirm()}
                style={[
                  styles.confirmDeleteButton,
                  isDeleting && styles.buttonDisabled,
                ]}
              >
                {isDeleting ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <Ionicons color="#ffffff" name="trash-outline" size={17} />
                )}
                <Text style={styles.confirmDeleteText}>
                  {translate(isDeleting ? "Deleting..." : "Delete")}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

export function InlineNotice({
  message,
  tone = "warning",
}: {
  message: string;
  tone?: "warning" | "danger";
}) {
  const { isRTL, translate } = useLanguage();

  return (
    <View style={[styles.notice, tone === "danger" && styles.noticeDanger]}>
      <Text style={[styles.noticeText, isRTL && styles.rtlText]}>{translate(message)}</Text>
    </View>
  );
}

export function EmptyState({ text }: { text: string }) {
  const { translate } = useLanguage();

  return (
    <View style={styles.emptyState}>
      <Text style={styles.emptyText}>{translate(text)}</Text>
    </View>
  );
}

export function CenteredState({ body, title }: { body: string; title: string }) {
  const { translate } = useLanguage();

  return (
    <View style={styles.centeredState}>
      <ActivityIndicator color="#0f6b57" />
      <Text style={styles.centeredTitle}>{translate(title)}</Text>
      <Text style={styles.centeredBody}>{translate(body)}</Text>
    </View>
  );
}
