import { useMemo, useState, useCallback, useRef } from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import {
  MessageSquareHeart,
  Send,
  Check,
  X,
  BugIcon,
} from "lucide-react-native";
import { useAppTheme } from "@/lib/helper/theme";
import { fonts } from "@/lib/helper/fonts";
import { useTranslation } from "react-i18next";
import PrivacyNotice from "./PrivacyNotice";
import { APP_VERSION } from "@/lib/auth/consent";
import {
  FeedbackRateLimitError,
  FeedbackValidationError,
  submitFeedback,
  type FeedbackType,
} from "@/lib/feedback/submitFeedback";
import { logError } from "@/lib/logs/errorLog";

interface Props {
  visible: boolean;
  onClose: () => void;
  type?: FeedbackType;
}

export default function FeedbackModal({
  visible,
  onClose,
  type = "feedback",
}: Props) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  const isBugReport = type === "bugreport";

  const scrollToBottom = useCallback(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
  }, []);

  const handleClose = useCallback(() => {
    setMessage("");
    setContact("");
    setSubmitted(false);
    setSubmitting(false);
    setSubmitError(null);
    onClose();
  }, [onClose]);

  const handleSubmit = useCallback(async () => {
    const trimmed = message.trim();
    if (!trimmed || submitting) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      await submitFeedback({
        type,
        message: trimmed,
        appVersion: APP_VERSION,
        contact: contact.trim() || null,
      });
      setSubmitted(true);
    } catch (err) {
      if (
        !(err instanceof FeedbackRateLimitError) &&
        !(err instanceof FeedbackValidationError)
      ) {
        logError(err, "feedback-submit-ui");
      }
      setSubmitError(
        t(
          err instanceof FeedbackRateLimitError
            ? "Feedback_rate_limit"
            : err instanceof FeedbackValidationError
              ? "Feedback_invalid"
              : "Feedback_error",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  }, [contact, message, submitting, t, type]);

  const canSubmit = message.trim().length > 0 && !submitting;

  const s = useMemo(
    () =>
      StyleSheet.create({
        root: {
          flex: 1,
          backgroundColor: theme.overlay,
        },
        overlay: {
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          padding: 24,
        },
        card: {
          width: "100%",
          maxHeight: "88%",
          borderRadius: 24,
          backgroundColor: theme.cardBg,
          shadowColor: "#000",
          shadowOpacity: 0.2,
          shadowRadius: 20,
          elevation: 12,
        },
        cardContent: {
          padding: 28,
        },
        closeBtn: {
          position: "absolute",
          top: 16,
          right: 16,
          width: 32,
          height: 32,
          borderRadius: 16,
          backgroundColor: theme.cardBgSecondary,
          alignItems: "center",
          justifyContent: "center",
          zIndex: 1,
        },
        iconWrap: {
          width: 56,
          height: 56,
          borderRadius: 28,
          alignItems: "center",
          justifyContent: "center",
          alignSelf: "center",
          marginBottom: 20,
        },
        title: {
          fontSize: 20,
          fontFamily: fonts.bold,
          color: theme.textColor,
          textAlign: "center",
          marginBottom: 8,
        },
        body: {
          fontSize: 14,
          fontFamily: fonts.regular,
          color: theme.subTextColor,
          lineHeight: 22,
          textAlign: "center",
          marginBottom: 20,
        },
        input: {
          borderWidth: 1.5,
          borderColor: theme.borderColor,
          borderRadius: 14,
          padding: 14,
          fontSize: 14,
          fontFamily: fonts.regular,
          color: theme.textColor,
          backgroundColor: theme.inputBg,
          minHeight: 120,
          textAlignVertical: "top",
          lineHeight: 20,
        },
        contactInput: {
          borderWidth: 1.5,
          borderColor: theme.borderColor,
          borderRadius: 14,
          padding: 14,
          fontSize: 14,
          fontFamily: fonts.regular,
          color: theme.textColor,
          backgroundColor: theme.inputBg,
          marginTop: 12,
        },
        errorText: {
          color: theme.danger,
          fontSize: 13,
          fontFamily: fonts.medium,
          marginTop: 12,
          textAlign: "center",
        },
        submitBtn: {
          backgroundColor: theme.primary,
          borderRadius: 16,
          paddingVertical: 14,
          alignItems: "center",
          flexDirection: "row",
          gap: 10,
          justifyContent: "center",
          marginTop: 16,
        },
        submitBtnDisabled: {
          opacity: 0.4,
        },
        submitBtnText: {
          fontFamily: fonts.bold,
          fontSize: 15,
          color: theme.white,
        },
        thankYouWrap: {
          alignItems: "center",
          paddingVertical: 20,
        },
        thankYouIcon: {
          width: 56,
          height: 56,
          borderRadius: 28,
          backgroundColor: theme.successLight,
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 16,
        },
        thankYouTitle: {
          fontSize: 20,
          fontFamily: fonts.bold,
          color: theme.textColor,
          textAlign: "center",
          marginBottom: 8,
        },
        thankYouBody: {
          fontSize: 14,
          fontFamily: fonts.regular,
          color: theme.subTextColor,
          textAlign: "center",
          lineHeight: 22,
        },
        closeDoneBtn: {
          backgroundColor: theme.cardBgSecondary,
          borderRadius: 16,
          paddingVertical: 14,
          alignItems: "center",
          marginTop: 20,
        },
        closeDoneBtnText: {
          fontFamily: fonts.bold,
          fontSize: 15,
          color: theme.subTextColor,
        },
      }),
    [theme],
  );

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={s.root}>
        <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 24}
      >
        <View style={s.overlay}>
          <View style={s.card}>
            <TouchableOpacity
              style={s.closeBtn}
              activeOpacity={0.7}
              onPress={handleClose}
            >
              <X size={16} color={theme.subTextColor} />
            </TouchableOpacity>

            <ScrollView
              ref={scrollRef}
              contentContainerStyle={s.cardContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {submitted ? (
              <>
                <View style={s.thankYouWrap}>
                  <View style={s.thankYouIcon}>
                    <Check size={28} color={theme.success} />
                  </View>
                  <Text style={s.thankYouTitle}>
                    {t("Feedback_thanks_title")}
                  </Text>
                  <Text style={s.thankYouBody}>
                    {t("Feedback_thanks_body")}
                  </Text>
                </View>
                <TouchableOpacity
                  style={s.closeDoneBtn}
                  activeOpacity={0.7}
                  onPress={handleClose}
                >
                  <Text style={s.closeDoneBtnText}>{t("Close")}</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <View
                  style={[
                    s.iconWrap,
                    {
                      backgroundColor: isBugReport
                        ? theme.dangerLight
                        : theme.successLight,
                    },
                  ]}
                >
                  {isBugReport ? (
                    <BugIcon size={28} color={theme.danger} />
                  ) : (
                    <MessageSquareHeart size={28} color={theme.success} />
                  )}
                </View>
                <Text style={s.title}>
                  {t(isBugReport ? "Bug_report_title" : "Feedback_title")}
                </Text>
                <Text style={s.body}>
                  {t(isBugReport ? "Bug_report_body" : "Feedback_body")}
                </Text>

                <TextInput
                  style={s.input}
                  multiline
                  maxLength={5000}
                  placeholder={t(
                    isBugReport
                      ? "Bug_report_placeholder"
                      : "Feedback_placeholder",
                  )}
                  placeholderTextColor={theme.subTextColor}
                  value={message}
                  onChangeText={setMessage}
                  onFocus={scrollToBottom}
                />

                <TextInput
                  style={s.contactInput}
                  placeholder={t("Feedback_contact_placeholder")}
                  placeholderTextColor={theme.subTextColor}
                  value={contact}
                  onChangeText={setContact}
                  onFocus={scrollToBottom}
                  maxLength={254}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />

                <PrivacyNotice text={t("Feedback_privacy")} />

                {submitError && <Text style={s.errorText}>{submitError}</Text>}

                <TouchableOpacity
                  style={[s.submitBtn, !canSubmit && s.submitBtnDisabled]}
                  activeOpacity={0.7}
                  onPress={handleSubmit}
                  disabled={!canSubmit}
                >
                  {submitting ? (
                    <ActivityIndicator color={theme.white} size="small" />
                  ) : (
                    <>
                      <Send size={16} color={theme.white} />
                      <Text style={s.submitBtnText}>
                        {t("Feedback_submit")}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </>
            )}
            </ScrollView>
          </View>
        </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
