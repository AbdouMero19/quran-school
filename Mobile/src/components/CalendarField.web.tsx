import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { Calendar, LocaleConfig, type DateData } from "react-native-calendars";

import { useLanguage } from "../i18n/LanguageContext";
import { styles } from "../theme/styles";

LocaleConfig.locales.ar = {
  monthNames: [
    "يناير",
    "فبراير",
    "مارس",
    "أبريل",
    "مايو",
    "يونيو",
    "يوليو",
    "أغسطس",
    "سبتمبر",
    "أكتوبر",
    "نوفمبر",
    "ديسمبر",
  ],
  monthNamesShort: [
    "يناير",
    "فبراير",
    "مارس",
    "أبريل",
    "مايو",
    "يونيو",
    "يوليو",
    "أغسطس",
    "سبتمبر",
    "أكتوبر",
    "نوفمبر",
    "ديسمبر",
  ],
  dayNames: [
    "الأحد",
    "الاثنين",
    "الثلاثاء",
    "الأربعاء",
    "الخميس",
    "الجمعة",
    "السبت",
  ],
  dayNamesShort: ["أحد", "اثن", "ثلا", "أرب", "خمي", "جمع", "سبت"],
  today: "اليوم",
};

type CalendarFieldProps = {
  label: string;
  maxDate?: string;
  onChange: (date: string) => void;
  value: string;
};

export function CalendarField({
  label,
  maxDate,
  onChange,
  value,
}: CalendarFieldProps) {
  const { isRTL, language, translate } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    LocaleConfig.defaultLocale = language;
  }, [language]);

  const handleSelect = (day: DateData) => {
    onChange(day.dateString);
    setIsOpen(false);
  };

  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, isRTL && styles.rtlText]}>{translate(label)}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => setIsOpen(true)}
        style={[styles.calendarFieldButton, isRTL && styles.rtlRow]}
      >
        <Ionicons color="#168f7d" name="calendar-outline" size={20} />
        <Text
          style={[
            styles.calendarFieldText,
            !value && styles.calendarFieldPlaceholder,
            isRTL && styles.rtlText,
          ]}
        >
          {value || translate("Select a date")}
        </Text>
      </Pressable>

      <Modal
        animationType="fade"
        onRequestClose={() => setIsOpen(false)}
        transparent
        visible={isOpen}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.calendarPickerPanel}>
            <View style={[styles.calendarPickerHeader, isRTL && styles.rtlRow]}>
              <Text style={[styles.calendarPickerTitle, isRTL && styles.rtlText]}>
                {translate(label)}
              </Text>
              <Pressable
                accessibilityLabel={translate("Close")}
                onPress={() => setIsOpen(false)}
                style={styles.modalCloseButton}
              >
                <Ionicons color="#ffffff" name="close" size={21} />
              </Pressable>
            </View>
            <Calendar
              current={value || maxDate}
              firstDay={6}
              key={language}
              markedDates={
                value
                  ? {
                      [value]: {
                        selected: true,
                        selectedColor: "#168f7d",
                      },
                    }
                  : undefined
              }
              maxDate={maxDate}
              onDayPress={handleSelect}
              theme={{
                arrowColor: "#168f7d",
                monthTextColor: "#126f62",
                selectedDayBackgroundColor: "#168f7d",
                selectedDayTextColor: "#ffffff",
                textDayFontWeight: "600",
                textMonthFontWeight: "900",
                todayTextColor: "#c58d2d",
              }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}
