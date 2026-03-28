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
import org.springframework.stereotype.Service;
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
     */
    @Transactional
    public void notifyUserForMedicines(User user, List<Medicine> medicinesDueThisSlot, LocalDate date, LocalTime timeSlot) {
        if (!emailEnabled && !smsEnabled) {
            log.debug("Reminder notifications skipped (email and SMS both disabled)");
            return;
        }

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
        if (emailEnabled) {
            emailSent = sendReminderEmail(user, pending, timeSlot);
            if (emailSent) {
                log.info("Reminder email sent successfully to {} for {} medicine(s) at {}",
                    user.getEmail(), pending.size(), slotKey);
            }
        }

        boolean smsSent = false;
        if (smsEnabled && user.getPhoneNumber() != null && !user.getPhoneNumber().isBlank()) {
            smsSent = sendReminderSms(user, pending, timeSlot);
            if (smsSent) {
                log.info("Reminder SMS sent successfully to {} for {} medicine(s) at {}",
                    user.getPhoneNumber(), pending.size(), slotKey);
            }
        } else if (smsEnabled) {
            log.debug("SMS reminders enabled but user {} has no phone number — skipping SMS", user.getUsername());
        }

        boolean anyChannelSucceeded = false;
        if (emailEnabled && emailSent) {
            anyChannelSucceeded = true;
        }
        if (smsEnabled && user.getPhoneNumber() != null && !user.getPhoneNumber().isBlank() && smsSent) {
            anyChannelSucceeded = true;
        }

        if (!anyChannelSucceeded) {
            if (emailEnabled || (smsEnabled && user.getPhoneNumber() != null && !user.getPhoneNumber().isBlank())) {
                log.warn("Reminder notification delivery failed for user {} at {} — emailEnabled={} emailOk={} smsEnabled={} smsOk={}",
                    user.getUsername(), slotKey, emailEnabled, emailSent, smsEnabled, smsSent);
            }
            return;
        }

        for (Medicine m : pending) {
            ReminderNotificationLog row = new ReminderNotificationLog();
            row.setMedicineId(m.getMedicineId());
            row.setSlotKey(slotKey);
            logRepository.save(row);
        }
        log.info("Reminder notification log saved for user {} — {} medicine(s) at {}",
            user.getUsername(), pending.size(), slotKey);
    }

    private boolean sendReminderEmail(User user, List<Medicine> medicines, LocalTime timeSlot) {
        String timeLabel = SLOT_TIME.format(timeSlot);
        StringBuilder body = new StringBuilder();
        body.append("Hello ").append(user.getUsername()).append(",\n\n");
        body.append("It's time for your medicine reminder (").append(timeLabel).append(").\n\n");
        for (Medicine m : medicines) {
            body.append("• ").append(m.getName())
                .append(" — dosage ").append(m.getDosage()).append(" ").append(m.getDosageUnit())
                .append(", frequency: ").append(m.getFrequency());
            if (Boolean.TRUE.equals(m.getIsHighRisk())) {
                body.append(" [HIGH RISK — double-check dosage]");
            }
            body.append("\n");
        }
        body.append("\n— MedTrack\n");

        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            msg.setTo(user.getEmail());
            if (mailFrom != null && !mailFrom.isBlank()) {
                msg.setFrom(mailFrom);
            }
            msg.setSubject("MedTrack: medicine reminder at " + timeLabel);
            msg.setText(body.toString());
            mailSender.send(msg);
            return true;
        } catch (MailException e) {
            log.error("Reminder email failed for {}: {} — {}", user.getEmail(), e.getClass().getSimpleName(), e.getMessage());
            return false;
        }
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
