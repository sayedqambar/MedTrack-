package com.medtrack.service;

import com.medtrack.entity.Medicine;
import com.medtrack.entity.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.Base64;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class ReminderNotificationService {

    private static final DateTimeFormatter SLOT_TIME = DateTimeFormatter.ofPattern("HH:mm");

    private final JavaMailSender mailSender;

    @Value("${spring.mail.username:}")
    private String mailFrom;

    @Value("${reminder.notifications.email.enabled:true}")
    private boolean emailEnabled;

    @jakarta.annotation.PostConstruct
    public void init() {
        if (emailEnabled && (mailFrom == null || mailFrom.isBlank())) {
            log.error("EMAIL REMINDERS ARE ENABLED but spring.mail.username is not set! " +
                "Set GMAIL_USERNAME and GMAIL_APP_PASSWORD environment variables.");
        } else if (emailEnabled) {
            log.info("Email reminders enabled — sending from {}", mailFrom);
        } else {
            log.info("Email reminders DISABLED (reminder.notifications.email.enabled=false)");
        }
    }

    @Value("${reminder.notifications.sms.enabled:false}")
    private boolean smsEnabled;

    @Value("${twilio.account.sid:}")
    private String twilioAccountSid;

    @Value("${twilio.auth.token:}")
    private String twilioAuthToken;

    @Value("${twilio.from.phone:}")
    private String twilioFromPhone;

    /**
     * Sends email and/or SMS. Duplicate prevention is handled by the caller
     * (ReminderService.filterAlreadyNotified). This method is @Async so SMTP
     * does not block the scheduler thread.
     * All data is passed as plain values — no JPA entities — to avoid
     * LazyInitializationException across thread boundaries.
     */
    @Async
    public void notifyUserForMedicines(User user, List<Medicine> medicinesDueThisSlot, LocalDate date, LocalTime timeSlot) {
        // Eagerly read all fields we need from the entity before any async boundary
        String username       = user.getUsername();
        String email          = user.getEmail();
        String phoneNumber    = user.getPhoneNumber();
        boolean emailEnabled2 = emailEnabled && Boolean.TRUE.equals(user.getNotifEmailEnabled());
        boolean smsEnabled2   = smsEnabled   && Boolean.TRUE.equals(user.getNotifSmsEnabled());
        String quietStart     = user.getQuietHoursStart();
        String quietEnd       = user.getQuietHoursEnd();

        if (!emailEnabled && !smsEnabled) {
            log.debug("Reminder notifications skipped (email and SMS both disabled globally)");
            return;
        }

        if (isQuietHour(quietStart, quietEnd, timeSlot)) {
            log.debug("Quiet hours active for user {} at {} — skipping notification", username, timeSlot);
            return;
        }

        if (!emailEnabled2 && !smsEnabled2) {
            log.debug("User {} has all notification channels disabled", username);
            return;
        }

        String slotKey = date + "T" + SLOT_TIME.format(timeSlot);

        if (emailEnabled2) {
            if (email == null || email.isBlank()) {
                log.warn("Cannot send reminder email — user {} has no email address", username);
            } else {
                boolean sent = sendReminderEmail(username, email, medicinesDueThisSlot, timeSlot);
                if (sent) log.info("Reminder email sent to {} for {} medicine(s) at {}", email, medicinesDueThisSlot.size(), slotKey);
                else      log.warn("Reminder email FAILED for {} at {}", email, slotKey);
            }
        }

        if (smsEnabled2 && phoneNumber != null && !phoneNumber.isBlank()) {
            boolean sent = sendReminderSms(phoneNumber, medicinesDueThisSlot, timeSlot);
            if (sent) log.info("Reminder SMS sent to {} for {} medicine(s) at {}", phoneNumber, medicinesDueThisSlot.size(), slotKey);
        }
    }

    private boolean sendReminderEmail(String username, String toEmail, List<Medicine> medicines, LocalTime timeSlot) {
        String timeLabel = SLOT_TIME.format(timeSlot);

        // ── Build medicine rows ──────────────────────────────────
        StringBuilder rows = new StringBuilder();
        for (Medicine m : medicines) {
            String riskBadge = Boolean.TRUE.equals(m.getIsHighRisk())
                ? "<span style='background:#fef2f2;color:#b91c1c;padding:2px 8px;border-radius:4px;font-size:12px;font-weight:700;margin-left:8px'>⚠ HIGH RISK</span>"
                : "<span style='background:#ecfdf5;color:#065f46;padding:2px 8px;border-radius:4px;font-size:12px;font-weight:700;margin-left:8px'>✓ SAFE</span>";
            rows.append("<tr>")
                .append("<td style='padding:12px 16px;border-bottom:1px solid #e2e8f0'>")
                .append("<strong style='color:#0f2744;font-size:15px'>").append(escHtml(m.getName())).append("</strong>")
                .append(riskBadge)
                .append("<div style='color:#64748b;font-size:13px;margin-top:3px'>")
                .append(m.getDosage()).append(" ").append(escHtml(m.getDosageUnit()))
                .append(" &nbsp;·&nbsp; ").append(escHtml(m.getFrequency()))
                .append("</div>")
                .append("</td>")
                .append("</tr>");
        }

        // ── HTML template ────────────────────────────────────────
        String html = "<!DOCTYPE html><html><head><meta charset='utf-8'/></head><body style='margin:0;padding:0;background:#f1f5f9;font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif'>"
            + "<table width='100%' cellpadding='0' cellspacing='0' style='background:#f1f5f9;padding:32px 16px'><tr><td align='center'>"
            + "<table width='560' cellpadding='0' cellspacing='0' style='max-width:560px;width:100%'>"

            // Header
            + "<tr><td style='background:linear-gradient(135deg,#0f2744,#0891b2);border-radius:16px 16px 0 0;padding:28px 32px;text-align:center'>"
            + "<div style='font-size:28px;margin-bottom:6px'>💊</div>"
            + "<h1 style='margin:0;color:#ffffff;font-size:22px;font-weight:800;letter-spacing:-0.5px'>Medicine Reminder</h1>"
            + "<p style='margin:6px 0 0;color:rgba(255,255,255,0.75);font-size:14px'>Scheduled for <strong>" + timeLabel + "</strong></p>"
            + "</td></tr>"

            // Body
            + "<tr><td style='background:#ffffff;padding:28px 32px'>"
            + "<p style='margin:0 0 20px;color:#334155;font-size:15px'>Hi <strong>" + escHtml(username) + "</strong>,</p>"
            + "<p style='margin:0 0 20px;color:#475569;font-size:14px;line-height:1.6'>It's time to take your medicine. Here's what's scheduled for <strong>" + timeLabel + "</strong> today:</p>"

            // Medicine table
            + "<table width='100%' cellpadding='0' cellspacing='0' style='border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;margin-bottom:24px'>"
            + "<tr><th style='background:#f0f9ff;padding:10px 16px;text-align:left;font-size:12px;font-weight:700;color:#0e7490;text-transform:uppercase;letter-spacing:0.05em'>Medicine</th></tr>"
            + rows
            + "</table>"

            // CTA button
            + "<div style='text-align:center;margin-bottom:24px'>"
            + "<a href='http://localhost:8080/dashboard.html' style='display:inline-block;background:linear-gradient(135deg,#0891b2,#1d4ed8);color:#ffffff;text-decoration:none;padding:13px 28px;border-radius:10px;font-weight:700;font-size:15px'>Open MedTrack Dashboard →</a>"
            + "</div>"

            + "<p style='margin:0;color:#94a3b8;font-size:12px;line-height:1.5'>You're receiving this because email reminders are enabled in your MedTrack account. "
            + "To turn them off, visit <a href='http://localhost:8080/notifications.html' style='color:#0891b2'>Notification settings</a>.</p>"
            + "</td></tr>"

            // Footer
            + "<tr><td style='background:#f8fafc;border-radius:0 0 16px 16px;padding:16px 32px;text-align:center'>"
            + "<p style='margin:0;color:#94a3b8;font-size:12px'>MedTrack — Medicine Reminder App &nbsp;·&nbsp; Not a substitute for medical advice</p>"
            + "</td></tr>"

            + "</table></td></tr></table></body></html>";

        try {
            jakarta.mail.internet.MimeMessage mimeMsg = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mimeMsg, false, "UTF-8");
            helper.setTo(toEmail);
            if (mailFrom != null && !mailFrom.isBlank()) {
                helper.setFrom(mailFrom, "MedTrack Reminders");
            }
            helper.setSubject("💊 Medicine reminder at " + timeLabel + " — MedTrack");
            helper.setText(html, true); // true = HTML
            mailSender.send(mimeMsg);
            return true;
        } catch (Exception e) {
            log.error("Reminder email failed for {}: {} — {}", toEmail, e.getClass().getSimpleName(), e.getMessage());
            return false;
        }
    }

    /** Minimal HTML escaping for email content */
    private static String escHtml(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;");
    }

    private boolean sendReminderSms(String phoneNumber, List<Medicine> medicines, LocalTime timeSlot) {
        if (twilioAccountSid == null || twilioAccountSid.isBlank()
            || twilioAuthToken == null || twilioAuthToken.isBlank()
            || twilioFromPhone == null || twilioFromPhone.isBlank()) {
            log.error("SMS reminders enabled but Twilio credentials are incomplete");
            return false;
        }
        String timeLabel = SLOT_TIME.format(timeSlot);
        StringBuilder body = new StringBuilder();
        body.append("MedTrack ").append(timeLabel).append(": ");
        for (int i = 0; i < medicines.size(); i++) {
            Medicine m = medicines.get(i);
            if (i > 0) body.append("; ");
            body.append(m.getName()).append(" ").append(m.getDosage()).append(m.getDosageUnit())
                .append(", ").append(m.getFrequency());
        }
        String text = body.length() > 1500 ? body.substring(0, 1497) + "..." : body.toString();
        return sendTwilioSms(phoneNumber.trim(), text);
    }

    private boolean isQuietHour(String quietStart, String quietEnd, LocalTime time) {
        if (quietStart == null || quietStart.isBlank() || quietEnd == null || quietEnd.isBlank()) return false;
        try {
            LocalTime start = LocalTime.parse(quietStart);
            LocalTime end   = LocalTime.parse(quietEnd);
            if (start.isBefore(end)) {
                return !time.isBefore(start) && time.isBefore(end);
            } else {
                return !time.isBefore(start) || time.isBefore(end);
            }
        } catch (Exception e) {
            return false;
        }
    }

    private boolean sendTwilioSms(String toE164, String body) {
        try {
            String basicAuth = Base64.getEncoder().encodeToString(
                (twilioAccountSid + ":" + twilioAuthToken).getBytes(StandardCharsets.UTF_8));
            String form = "To=" + URLEncoder.encode(toE164, StandardCharsets.UTF_8)
                + "&From=" + URLEncoder.encode(twilioFromPhone, StandardCharsets.UTF_8)
                + "&Body=" + URLEncoder.encode(body, StandardCharsets.UTF_8);

            HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
            HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("https://api.twilio.com/2010-04-01/Accounts/" + twilioAccountSid + "/Messages.json"))
                .header("Authorization", "Basic " + basicAuth)
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(form))
                .timeout(Duration.ofSeconds(20))
                .build();

            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                return true;
            }
            log.error("Twilio SMS rejected: HTTP {} body={}", response.statusCode(), response.body());
            return false;
        } catch (Exception e) {
            log.error("Twilio SMS request failed: {} — {}", e.getClass().getSimpleName(), e.getMessage(), e);
            return false;
        }
    }
}
