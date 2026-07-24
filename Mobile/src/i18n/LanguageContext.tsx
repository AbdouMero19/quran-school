import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ReactNode } from "react";
import { createContext, useContext, useEffect, useMemo, useState } from "react";

export type Language = "en" | "ar";

const arabic: Record<string, string> = {
  "School management": "إدارة المدرسة",
  "Sign in": "تسجيل الدخول",
  "Signing in...": "جار تسجيل الدخول...",
  "Create account": "إنشاء حساب",
  "Creating...": "جار الإنشاء...",
  "Parent sign up": "تسجيل ولي جديد",
  "Back to sign in": "العودة لتسجيل الدخول",
  "Sign in with your email address.": "سجل الدخول باستخدام بريدك الإلكتروني.",
  "Create a parent account and register your child.":
    "أنشئ حساب ولي وسجل طفلك.",
  "Create your parent account. You can register children after approval.":
    "أنشئ حساب ولي. يمكنك تسجيل الأطفال بعد الموافقة.",
  Email: "البريد الإلكتروني",
  Password: "كلمة المرور",
  "Parent full name": "اسم الولي الكامل",
  "Child first name": "اسم الطفل",
  "Child last name": "لقب الطفل",
  "Child gender": "جنس الطفل",
  "Child date of birth": "تاريخ ميلاد الطفل",
  "Secondary parent email": "بريد الولي الثاني",
  "Optional existing parent email": "بريد ولي مسجل اختياري",
  Male: "ذكر",
  Female: "أنثى",
  "Sign out": "تسجيل الخروج",
  Home: "الرئيسية",
  Users: "المستخدمون",
  Students: "الطلاب",
  Children: "الأطفال",
  Classes: "الأقسام",
  Schedule: "الجدول",
  Grades: "النتائج",
  News: "الإعلانات",
  Announcements: "الإعلانات",
  Director: "المدير",
  Admin: "المشرف",
  Teacher: "المعلم",
  Parent: "ولي",
  "Recent grades": "أحدث النتائج",
  "No grades yet.": "لا توجد نتائج بعد.",
  "No grades found.": "لم يتم العثور على نتائج.",
  "No grades recorded.": "لا توجد نتائج مسجلة.",
  "No announcements yet.": "لا توجد إعلانات بعد.",
  "No announcements found.": "لم يتم العثور على إعلانات.",
  "No students found.": "لم يتم العثور على طلاب.",
  "No classes found.": "لم يتم العثور على أقسام.",
  "No schedules found.": "لم يتم العثور على جداول.",
  "No users found.": "لم يتم العثور على مستخدمين.",
  "No options.": "لا توجد خيارات.",
  "My children": "أطفالي",
  Register: "تسجيل",
  Close: "إغلاق",
  New: "جديد",
  "New class": "قسم جديد",
  "Add grade": "إضافة نتيجة",
  "Add user": "إضافة مستخدم",
  "First name": "الاسم",
  "Last name": "اللقب",
  Gender: "الجنس",
  "Primary parent": "الولي الرئيسي",
  "Secondary contact": "جهة الاتصال الثانية",
  None: "لا أحد",
  Class: "القسم",
  Notes: "ملاحظات",
  "Save student": "حفظ الطالب",
  "Class name": "اسم القسم",
  Capacity: "السعة",
  "Academic year": "السنة الدراسية",
  Description: "الوصف",
  "Save class": "حفظ القسم",
  Student: "الطالب",
  "Grade type": "نوع التقييم",
  "Score or Quran position": "العلامة أو موضع الحفظ",
  "Max score": "العلامة القصوى",
  "Save grade": "حفظ النتيجة",
  Title: "العنوان",
  Message: "الرسالة",
  Audience: "الفئة المستهدفة",
  "Target class": "القسم المستهدف",
  Publish: "نشر",
  "Publishing...": "جار النشر...",
  "Saving...": "جار الحفظ...",
  "No classes available.": "لا توجد أقسام متاحة.",
  "No students assigned to classes.": "لا يوجد طلاب مسجلون في الأقسام.",
  "No parent profiles available.": "لا توجد حسابات أولياء متاحة.",
  "No teacher profiles available.": "لا توجد حسابات معلمين متاحة.",
  "No academic years available.": "لا توجد سنوات دراسية متاحة.",
  Staff: "الطاقم",
  Parents: "الأولياء",
  Role: "الدور",
  "Full name": "الاسم الكامل",
  Phone: "الهاتف",
  "Full phone number": "رقم الهاتف الكامل",
  "Temporary password": "كلمة المرور المؤقتة",
  "Create user": "إنشاء مستخدم",
  "Account": "الحساب",
  Active: "نشط",
  Inactive: "غير نشط",
  Pending: "قيد المراجعة",
  Graduated: "متخرج",
  Withdrawn: "منسحب",
  Unassigned: "غير معين",
  Profile: "الملف الشخصي",
  "No phone": "لا يوجد هاتف",
  "Active year": "السنة الحالية",
  Day: "اليوم",
  "Start time": "وقت البداية",
  "End time": "وقت النهاية",
  Location: "المكان",
  "Save schedule": "حفظ الجدول",
  "Update schedule": "تحديث الجدول",
  Edit: "تعديل",
  Free: "فارغ",
  "No classes scheduled": "لا توجد حصص مبرمجة",
  Monday: "الاثنين",
  Tuesday: "الثلاثاء",
  Wednesday: "الأربعاء",
  Thursday: "الخميس",
  Friday: "الجمعة",
  Saturday: "السبت",
  Sunday: "الأحد",
  Quiz: "اختبار قصير",
  Exam: "اختبار",
  Participation: "المشاركة",
  Assignment: "واجب",
  All: "الجميع",
  Teachers: "المعلمون",
  "Specific Class": "قسم محدد",
  "Student information": "معلومات الطالب",
  "Parent information": "معلومات الأولياء",
  "Grade history": "سجل النتائج",
  Attendance: "الحضور",
  "Attendance history": "سجل الحضور",
  "Class information": "معلومات القسم",
  Roster: "قائمة الطلاب",
  Status: "الحالة",
  Enrollment: "تاريخ التسجيل",
  "Date of birth": "تاريخ الميلاد",
  "Select a date": "اختر تاريخا",
  Select: "اختيار",
  Primary: "رئيسي",
  Secondary: "ثانوي",
  Absent: "غائب",
  "Marked by": "سجلها",
  "Absence date": "تاريخ الغياب",
  "Mark absent": "تسجيل غياب",
  "No parent contacts found.": "لا توجد معلومات أولياء.",
  "No absences recorded.": "لا توجد غيابات مسجلة.",
  "No students assigned.": "لا يوجد طلاب معينون.",
  "Loading data": "جار تحميل البيانات",
  "Fetching your school records.": "جار تحميل سجلات المدرسة.",
  "Loading school": "جار تحميل المدرسة",
  "Preparing your session.": "جار تحضير جلستك.",
  "Missing Supabase config": "إعدادات Supabase غير موجودة",
  "No date": "لا يوجد تاريخ",
  "No academic year": "لا توجد سنة دراسية",
  "Language": "اللغة",
  "Registration pending": "التسجيل قيد المراجعة",
  "Your parent account and child registration are waiting for approval from a director or admin.":
    "حساب الولي وتسجيل الطفل في انتظار موافقة المدير أو المشرف.",
  "Your parent account is waiting for approval from a director or admin.":
    "حساب الولي في انتظار موافقة المدير أو المشرف.",
  "Registration submitted. A director or admin must approve the parent and child before access is enabled.":
    "تم إرسال التسجيل. يجب أن يوافق المدير أو المشرف على الولي والطفل قبل تفعيل الدخول.",
  "Registration approval": "الموافقة على التسجيل",
  "Approve parent and child": "الموافقة على الولي والطفل",
  "Approve parent account": "الموافقة على حساب الولي",
  "Approve child registration": "الموافقة على تسجيل الطفل",
  "Approving...": "جار الموافقة...",
  "Change class": "تغيير القسم",
  "No class": "بدون قسم",
  "Save class assignment": "حفظ تعيين القسم",
  "Class assignment updated.": "تم تحديث تعيين القسم.",
  "Parent and child registration approved.": "تمت الموافقة على تسجيل الولي والطفل.",
  "Parent account approved.": "تمت الموافقة على حساب الولي.",
  "Check approval": "التحقق من الموافقة",
  "Child registration approved.": "تمت الموافقة على تسجيل الطفل.",
  "Register child": "تسجيل طفل",
  "No children registered yet.": "لا يوجد أطفال مسجلون بعد.",
  "You will be assigned automatically as the primary contact.":
    "سيتم تعيينك تلقائيا كجهة الاتصال الرئيسية.",
  "Existing parent email or full phone number": "بريد ولي موجود أو رقم هاتفه الكامل",
  Optional: "اختياري",
  "Additional parent contacts": "جهات اتصال أولياء إضافية",
  "Search primary parent": "البحث عن الولي الرئيسي",
  "Search additional parents": "البحث عن أولياء إضافيين",
  "Name or full phone number": "الاسم أو رقم الهاتف الكامل",
  "Search to find a parent.": "ابحث للعثور على ولي.",
  "Search to find additional parents.": "ابحث للعثور على أولياء إضافيين.",
  "No other parent profiles available.": "لا توجد حسابات أولياء أخرى.",
  "Email or phone-only contact": "جهة اتصال بالبريد أو الهاتف فقط",
  "Add an email or phone-only contact": "إضافة جهة اتصال بالبريد أو الهاتف فقط",
  "Contact-only person": "جهة اتصال فقط",
  "Add contact-only person": "إضافة جهة اتصال فقط",
  "Add as contact only": "إضافته كجهة اتصال فقط",
  "Add contact": "\u0625\u0636\u0627\u0641\u0629 \u062c\u0647\u0629 \u0627\u062a\u0635\u0627\u0644",
  "Search parent profiles": "\u0627\u0644\u0628\u062d\u062b \u0641\u064a \u062d\u0633\u0627\u0628\u0627\u062a \u0627\u0644\u0623\u0648\u0644\u064a\u0627\u0621",
  "Parent account": "\u062d\u0633\u0627\u0628 \u0648\u0644\u064a",
  "No matching parent profiles.": "\u0644\u0627 \u062a\u0648\u062c\u062f \u062d\u0633\u0627\u0628\u0627\u062a \u0623\u0648\u0644\u064a\u0627\u0621 \u0645\u0637\u0627\u0628\u0642\u0629.",
  "Parent email or full phone number": "\u0628\u0631\u064a\u062f \u0627\u0644\u0648\u0644\u064a \u0623\u0648 \u0631\u0642\u0645 \u0647\u0627\u062a\u0641\u0647 \u0627\u0644\u0643\u0627\u0645\u0644",
  "Add parent account": "\u0625\u0636\u0627\u0641\u0629 \u062d\u0633\u0627\u0628 \u0648\u0644\u064a",
  "Hide contact-only form": "\u0625\u062e\u0641\u0627\u0621 \u0646\u0645\u0648\u0630\u062c \u062c\u0647\u0629 \u0627\u0644\u0627\u062a\u0635\u0627\u0644",
  "Save contact": "\u062d\u0641\u0638 \u062c\u0647\u0629 \u0627\u0644\u0627\u062a\u0635\u0627\u0644",
  "At least one contact must remain for every child.": "\u064a\u062c\u0628 \u0623\u0646 \u062a\u0628\u0642\u0649 \u062c\u0647\u0629 \u0627\u062a\u0635\u0627\u0644 \u0648\u0627\u062d\u062f\u0629 \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644 \u0644\u0643\u0644 \u0637\u0641\u0644.",
  "This parent contact will be removed from the child.": "\u0633\u062a\u062a\u0645 \u0625\u0632\u0627\u0644\u0629 \u062c\u0647\u0629 \u0627\u062a\u0635\u0627\u0644 \u0627\u0644\u0648\u0644\u064a \u0645\u0646 \u0627\u0644\u0637\u0641\u0644.",
  "Contact added.": "\u062a\u0645\u062a \u0625\u0636\u0627\u0641\u0629 \u062c\u0647\u0629 \u0627\u0644\u0627\u062a\u0635\u0627\u0644.",
  "Parent contact added.": "\u062a\u0645\u062a \u0625\u0636\u0627\u0641\u0629 \u062c\u0647\u0629 \u0627\u062a\u0635\u0627\u0644 \u0627\u0644\u0648\u0644\u064a.",
  "Remove contact": "حذف جهة الاتصال",
  Dismiss: "تجاهل",
  "Adding...": "جار الإضافة...",
  "Contact full name": "اسم جهة الاتصال الكامل",
  "Contact email": "بريد جهة الاتصال",
  "Contact phone": "هاتف جهة الاتصال",
  "Submit child registration": "إرسال تسجيل الطفل",
  "Child registration submitted for approval.": "تم إرسال تسجيل الطفل للموافقة.",
  "Student registered successfully.": "تم تسجيل الطالب بنجاح.",
  "The secondary person was added as a contact-only record.":
    "تمت إضافة الشخص الثانوي كجهة اتصال فقط.",
  "The email or phone was added to the contact-only list. Review it, then submit the child registration again.":
    "تمت إضافة البريد أو الهاتف إلى قائمة جهات الاتصال فقط. راجعه ثم أرسل تسجيل الطفل مرة أخرى.",
  "No active parent account matched that email or phone. The child was not submitted. You can add this person as a contact-only record.":
    "لا يوجد حساب ولي نشط يطابق البريد أو الهاتف. لم يتم إرسال تسجيل الطفل. يمكنك إضافة هذا الشخص كجهة اتصال فقط.",
  "No active parent account matched that email or phone. The child was not submitted. You can add that person as a contact-only record below.":
    "لا يوجد حساب ولي نشط يطابق البريد أو الهاتف. لم يتم إرسال تسجيل الطفل. يمكنك إضافة هذا الشخص كجهة اتصال فقط أدناه.",
  "No active parent account matched that email or phone. The child is pending, and you can add this person as a contact-only record.":
    "لا يوجد حساب ولي نشط يطابق البريد أو الهاتف. تسجيل الطفل قيد الموافقة ويمكنك إضافة هذا الشخص كجهة اتصال فقط.",
  "No active parent account matched that email or phone. You can add that person as a contact-only record below.":
    "لا يوجد حساب ولي نشط يطابق البريد أو الهاتف. يمكنك إضافة هذا الشخص كجهة اتصال فقط أدناه.",
  "No active parent account matched that email or phone, so the contact-only information was kept.":
    "لا يوجد حساب ولي نشط يطابق البريد أو الهاتف، لذلك تم الاحتفاظ بمعلوماته كجهة اتصال فقط.",
  "Contact only": "جهة اتصال فقط",
  "Confirm deletion": "تأكيد الحذف",
  Cancel: "إلغاء",
  Delete: "حذف",
  "Deleting...": "جار الحذف...",
  "Danger zone": "منطقة الحذف",
  "Delete user": "حذف المستخدم",
  "Delete student": "حذف الطالب",
  "Delete class": "حذف القسم",
  "Delete schedule": "حذف الحصة",
  "Delete grade": "حذف النتيجة",
  "Delete announcement": "حذف الإعلان",
  "Delete contact": "حذف جهة الاتصال",
  "Delete absence": "حذف الغياب",
  Modify: "تعديل",
  "Modify user": "تعديل المستخدم",
  "Modify student": "تعديل الطالب",
  "Modify class": "تعديل القسم",
  "Modify schedule": "تعديل الحصة",
  "Modify grade": "تعديل النتيجة",
  "Modify announcement": "تعديل الإعلان",
  "Modify contact": "تعديل جهة الاتصال",
  "Modify absence": "تعديل الغياب",
  "My profile": "ملفي الشخصي",
  "Save changes": "حفظ التغييرات",
  "Update class": "تحديث القسم",
  "Update grade": "تحديث النتيجة",
  "Update announcement": "تحديث الإعلان",
  "User updated.": "تم تحديث المستخدم.",
  "Student updated.": "تم تحديث الطالب.",
  "Class updated.": "تم تحديث القسم.",
  "Grade updated.": "تم تحديث النتيجة.",
  "Grade created.": "تم إنشاء النتيجة.",
  "Announcement updated.": "تم تحديث الإعلان.",
  "Announcement published.": "تم نشر الإعلان.",
  "Contact updated.": "تم تحديث جهة الاتصال.",
  "Absence updated.": "تم تحديث الغياب.",
  "Enter a contact email or phone.": "أدخل بريد جهة الاتصال أو رقم هاتفها.",
  "Profile updated.": "تم تحديث الملف الشخصي.",
  "Profile updated. Check your email to confirm the new address.":
    "تم تحديث الملف الشخصي. تحقق من بريدك لتأكيد العنوان الجديد.",
  "Enter a valid name and email.": "أدخل اسما وبريدا إلكترونيا صالحين.",
  "User deleted.": "تم حذف المستخدم.",
  "Student deleted.": "تم حذف الطالب.",
  "Class deleted.": "تم حذف القسم.",
  "Schedule deleted.": "تم حذف الحصة.",
  "Grade deleted.": "تم حذف النتيجة.",
  "Announcement deleted.": "تم حذف الإعلان.",
  "Contact deleted.": "تم حذف جهة الاتصال.",
  "Absence deleted.": "تم حذف الغياب.",
  "This grade will be permanently deleted.": "سيتم حذف هذه النتيجة نهائيا.",
  "This absence record will be permanently deleted.": "سيتم حذف سجل الغياب نهائيا.",
  "This contact will be permanently deleted.": "سيتم حذف جهة الاتصال نهائيا.",
  "This schedule entry will be permanently deleted.": "سيتم حذف هذه الحصة نهائيا.",
  "This announcement will be permanently deleted.": "سيتم حذف هذا الإعلان نهائيا.",
  "This student will be permanently deleted. Linked records configured for cascading deletion will also be removed.":
    "سيتم حذف الطالب نهائيا، كما سيتم حذف السجلات المرتبطة المعدة للحذف التلقائي.",
  "This class and its linked schedules will be permanently deleted. Deletion may be blocked while students or grades are assigned.":
    "سيتم حذف القسم وحصصه المرتبطة نهائيا. قد يمنع الحذف إذا كان الطلاب أو النتائج مرتبطين به.",
  "This authentication account and profile will be permanently deleted. Deletion may be blocked while school records still reference this user.":
    "سيتم حذف حساب الدخول والملف الشخصي نهائيا. قد يمنع الحذف إذا كانت السجلات المدرسية لا تزال مرتبطة بهذا المستخدم.",
  "Parent registration submitted. A director or admin must approve your account before you can register children.":
    "تم إرسال تسجيل الولي. يجب أن يوافق المدير أو المشرف على حسابك قبل تسجيل الأطفال.",
};

type LanguageContextValue = {
  isRTL: boolean;
  language: Language;
  setLanguage: (language: Language) => void;
  toggleLanguage: () => void;
  translate: (value: string) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);
const storageKey = "quran-school-language";

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>("en");

  useEffect(() => {
    void AsyncStorage.getItem(storageKey).then((savedLanguage) => {
      if (savedLanguage === "en" || savedLanguage === "ar") {
        setLanguageState(savedLanguage);
      }
    });
  }, []);

  const setLanguage = (nextLanguage: Language) => {
    setLanguageState(nextLanguage);
    void AsyncStorage.setItem(storageKey, nextLanguage);
  };

  const value = useMemo<LanguageContextValue>(
    () => ({
      isRTL: language === "ar",
      language,
      setLanguage,
      toggleLanguage: () => setLanguage(language === "en" ? "ar" : "en"),
      translate: (text) => (language === "ar" ? arabic[text] ?? text : text),
    }),
    [language],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error("useLanguage must be used inside LanguageProvider");
  }

  return context;
}
