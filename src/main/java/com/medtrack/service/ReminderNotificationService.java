package com.medtrack.service;

import com.medtrack.entity.Medicine;
import com.medtrack.entity.ReminderNotificationLog;
import com.medtrack.entity.User;
import com.medtrack.repository.ReminderNotificationLogRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.scheduling.annotation.Async;
import org.springframework.transaction.annotation.Transactional;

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
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class ReminderNotificationService {

    private static final DateTimeFormatter SLOT_TIME = DateTimeFormatter.ofPattern("HH:mm");

    private final JavaMailSender mailSender;
    private final ReminderNotificationLogRepository logRepository;

    @Value("${spring.mail.username:}")
    private String mailFrom;

    @Value("${reminder.notifications.email.enabled:true}")
    private boolean emailEnabled;

    @Value("${reminder.notifications.sms.enabled:false}")
    private boolean smsEnabled;

    @Value("${twilio.account.sid:}")
    private String twilioAccountSid;

    @Value("${twilio.auth.token:}")
    private String twilioAuthToken;

    @Value("${twilio.from.phone:}")
    private String twilioFromPhone;

    /**
     * Sends email and/or SMS, then persists {@link ReminderNotificationLog} rows for each medicine
     * so the same slot is not notified twice.
     * Respects per-user notification preferences (channels, quiet hours).
     */
    @Async
    @Transactional
    public void notifyUserForMedicines(User user, List<Medicine> medicinesDueThisSlot, LocalDate date, LocalTime timeSlot) {
        if (!emailEnabled && !smsEnabled) {
            log.debug("Reminder notifications skipped (email and SMS both disabled globally)");
            return;
        }

        // Per-user quiet hours check
        if (isQuietHour(user, timeSlot)) {
            log.debug("Quiet hours active for user {} at {} — skipping notification", user.getUsername(), timeSlot);
            return;
        }

        boolean userEmailEnabled = emailEnabled && Boolean.TRUE.equals(user.getNotifEmailEnabled());
        boolean userSmsEnabled   = smsEnabled   && Boolean.TRUE.equals(user.getNotifSmsEnabled());

        String slotKey = date + "T" + SLOT_TIME.format(timeSlot);

        List<Medicine> pending = new ArrayList<>();
        for (Medicine m : medicinesDueThisSlot) {
            if (!logRepository.existsByMedicineIdAndSlotKey(m.getMedicineId(), slotKey)) {
                pending.add(m);
            }
        }
        if (pending.isEmpty()) {
            log.debug("No pending reminder notifications for user {} at slot {}", user.getUsername(), slotKey);
            return;
        }

        boolean emailSent = false;
        if (userEmailEnabled) {
            emailSent = sendReminderEmail(user, pending, timeSlot);
            if (emailSent) {
                log.info("Reminder email sent successfully to {} for {} medicine(s) at {}",
                    user.getEmail(), pending.size(), slotKey);
            }
        }

        boolean smsSent = false;
        if (userSmsEnabled && user.getPhoneNumber() != null && !user.getPhoneNumber().isBlank()) {
            smsSent = sendReminderSms(user, pending, timeSlot);
            if (smsSent) {
                log.info("Reminder SMS sent successfully to {} for {} medicine(s) at {}",
                    user.getPhoneNumber(), pending.size(), slotKey);
            }
        } else if (userSmsEnabled) {
            log.debug("SMS reminders enabled but user {} has no phone number — skipping SMS", user.getUsername());
        }

        boolean anyChannelSucceeded = false;
        if (userEmailEnabled && emailSent) {
            anyChannelSucceeded = true;
        }
        if (userSmsEnabled && user.getPhoneNumber() != null && !user.getPhoneNumber().isBlank() && smsSent) {
            anyChannelSucceeded = true;
        }

        if (!anyChannelSucceeded) {
            if (userEmailEnabled || (userSmsEnabled && user.getPhoneNumber() != null && !user.getPhoneNumber().isBlank())) {
                log.warn("Reminder notification delivery failed for user {} at {} — emailEnabled={} emailOk={} smsEnabled={} smsOk={}",
                    user.getUsername(), slotKey, userEmailEnabled, emailSent, userSmsEnabled, smsSent);
            }
            return;
        }

        for (Medicine m : pending) {
            ReminderNotificationLog row = new ReminderNotificationLog();
            row.setMedicineId(m.getMedicineId());
            row.setUserId(user.getUserId());
            row.setSlotKey(slotKey);
            logRepository.save(row);
        }
        log.info("Reminder notification log saved for user {} — {} medicine(s) at {}",
            user.getUsername(), pending.size(), slotKey);
    }

    private boolean sendReminderEmail(User user, List<Medicine> medicines, LocalTime timeSlot) {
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
            + "<p style='margin:0 0 20px;color:#334155;font-size:15px'>Hi <strong>" + escHtml(user.getUsername()) + "</strong>,</p>"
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
            helper.setTo(user.getEmail());
            if (mailFrom != null && !mailFrom.isBlank()) {
                helper.setFrom(mailFrom, "MedTrack Reminders");
            }
            helper.setSubject("💊 Medicine reminder at " + timeLabel + " — MedTrack");
            helper.setText(html, true); // true = HTML
            mailSender.send(mimeMsg);
            return true;
        } catch (Exception e) {
            log.error("Reminder email failed for {}: {} — {}", user.getEmail(), e.getClass().getSimpleName(), e.getMessage());
            return false;
        }
    }

    /** Minimal HTML escaping for email content */
    private static String escHtml(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;");
    }

    private boolean sendReminderSms(User user, List<Medicine> medicines, LocalTime timeSlot) {
        if (twilioAccountSid == null || twilioAccountSid.isBlank()
            || twilioAuthToken == null || twilioAuthToken.isBlank()
            || twilioFromPhone == null || twilioFromPhone.isBlank()) {
            log.error("SMS reminders enabled but Twilio credentials are incomplete (twilio.account.sid, twilio.auth.token, twilio.from.phone)");
            return false;
        }

        String timeLabel = SLOT_TIME.format(timeSlot);
        StringBuilder body = new StringBuilder();
        body.append("MedTrack ").append(timeLabel).append(": ");
        for (int i = 0; i < medicines.size(); i++) {
            Medicine m = medicines.get(i);
            if (i > 0) {
                body.append("; ");
            }
            body.append(m.getName()).append(" ").append(m.getDosage()).append(m.getDosageUnit())
                .append(", ").append(m.getFrequency());
        }
        String text = body.length() > 1500 ? body.substring(0, 1497) + "..." : body.toString();

        return sendTwilioSms(user.getPhoneNumber().trim(), text);
    }

    /** Returns true if the given time falls within the user's configured quiet hours. */
    private boolean isQuietHour(User user, LocalTime time) {
        String qs = user.getQuietHoursStart();
        String qe = user.getQuietHoursEnd();
        if (qs == null || qs.isBlank() || qe == null || qe.isBlank()) return false;
        try {
            LocalTime start = LocalTime.parse(qs);
            LocalTime end   = LocalTime.parse(qe);
            if (start.isBefore(end)) {
                // e.g. 22:00 – 07:00 wraps midnight; or simple 08:00 – 09:00
                return !time.isBefore(start) && time.isBefore(end);
            } else {
                // wraps midnight: quiet from start until midnight, and from midnight until end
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
