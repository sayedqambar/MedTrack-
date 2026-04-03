package com.medtrack.service;

import com.medtrack.dto.ForgotPasswordRequest;
import com.medtrack.dto.ResetPasswordRequest;
import com.medtrack.entity.PasswordResetToken;
import com.medtrack.entity.User;
import com.medtrack.exception.ExpiredResetTokenException;
import com.medtrack.exception.InvalidResetTokenException;
import com.medtrack.exception.ResetRateLimitExceededException;
import com.medtrack.repository.PasswordResetTokenRepository;
import com.medtrack.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayDeque;
import java.util.HexFormat;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

@Service
@RequiredArgsConstructor
@Slf4j
public class PasswordResetService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final int TOKEN_BYTES = 32;

    private final UserRepository userRepository;
    private final PasswordResetTokenRepository tokenRepository;
    private final JavaMailSender mailSender;
    private final PasswordEncoder passwordEncoder;

    private final Map<String, ArrayDeque<LocalDateTime>> requestHistory = new ConcurrentHashMap<>();

    @Value("${app.frontend-url:http://localhost:8080}")
    private String frontendUrl;

    @Value("${password.reset.expiry-minutes:20}")
    private long tokenExpiryMinutes;

    @Value("${password.reset.rate-limit.window-minutes:15}")
    private long rateWindowMinutes;

    @Value("${password.reset.rate-limit.max-requests:3}")
    private int maxResetRequests;

    @Value("${password.reset.cleanup.used-retention-hours:24}")
    private long usedTokenRetentionHours;

    @Value("${password.reset.expose-link-in-response:false}")
    private boolean exposeLinkInResponse;

    @Value("${spring.mail.username:}")
    private String mailFrom;

    @Transactional
    public String requestPasswordReset(ForgotPasswordRequest request, String rateLimitKey) {
        enforceRateLimit(rateLimitKey == null ? "anonymous" : rateLimitKey.trim().toLowerCase());
        tokenRepository.deleteByExpiresAtBefore(LocalDateTime.now());

        Optional<User> userOpt = userRepository.findByEmail(request.getEmail());
        if (userOpt.isEmpty()) {
            return null;
        }

        User user = userOpt.get();
        tokenRepository.deleteByUserUserId(user.getUserId());

        PasswordResetToken token = new PasswordResetToken();
        token.setToken(generateSecureToken());
        token.setUser(user);
        token.setExpiresAt(LocalDateTime.now().plusMinutes(tokenExpiryMinutes));
        token.setUsed(false);
        tokenRepository.save(token);

        boolean emailSent = sendResetEmail(user.getEmail(), token.getToken());
        if (emailSent) {
            log.info("Password reset token created and email sent for userId={}", user.getUserId());
        } else {
            log.warn("Password reset token created but email sending failed for userId={}", user.getUserId());
        }
        if (exposeLinkInResponse) {
            return frontendUrl + "/reset-password.html?token=" + token.getToken();
        }
        return null;
    }

    @Transactional(readOnly = true)
    public void validateTokenOrThrow(String token) {
        PasswordResetToken resetToken = tokenRepository.findByToken(token)
            .orElseThrow(() -> new InvalidResetTokenException("Invalid password reset token"));

        if (resetToken.isUsed()) {
            throw new InvalidResetTokenException("This reset token has already been used");
        }

        if (resetToken.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new ExpiredResetTokenException("Password reset token has expired");
        }
    }

    @Transactional
    public void resetPassword(ResetPasswordRequest request) {
        PasswordResetToken resetToken = tokenRepository.findByToken(request.getToken())
            .orElseThrow(() -> new InvalidResetTokenException("Invalid password reset token"));

        if (resetToken.isUsed()) {
            throw new InvalidResetTokenException("This reset token has already been used");
        }

        if (resetToken.getExpiresAt().isBefore(LocalDateTime.now())) {
            tokenRepository.delete(resetToken);
            throw new ExpiredResetTokenException("Password reset token has expired");
        }

        User user = resetToken.getUser();
        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);

        resetToken.setUsed(true);
        resetToken.setUsedAt(LocalDateTime.now());
        tokenRepository.save(resetToken);
    }

    private boolean sendResetEmail(String toEmail, String token) {
        String resetLink = frontendUrl + "/reset-password.html?token=" + token;

        String html = "<!DOCTYPE html><html><head><meta charset='utf-8'/></head>"
            + "<body style='margin:0;padding:0;background:#f1f5f9;font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif'>"
            + "<table width='100%' cellpadding='0' cellspacing='0' style='background:#f1f5f9;padding:32px 16px'><tr><td align='center'>"
            + "<table width='560' cellpadding='0' cellspacing='0' style='max-width:560px;width:100%'>"

            // Header
            + "<tr><td style='background:linear-gradient(135deg,#0f2744,#0891b2);border-radius:16px 16px 0 0;padding:28px 32px;text-align:center'>"
            + "<div style='font-size:32px;margin-bottom:8px'>🔐</div>"
            + "<h1 style='margin:0;color:#ffffff;font-size:22px;font-weight:800'>Reset your password</h1>"
            + "<p style='margin:6px 0 0;color:rgba(255,255,255,0.75);font-size:14px'>MedTrack account security</p>"
            + "</td></tr>"

            // Body
            + "<tr><td style='background:#ffffff;padding:32px'>"
            + "<p style='margin:0 0 16px;color:#334155;font-size:15px;line-height:1.6'>We received a request to reset the password for your MedTrack account.</p>"
            + "<p style='margin:0 0 24px;color:#475569;font-size:14px;line-height:1.6'>Click the button below to set a new password. This link expires in <strong>" + tokenExpiryMinutes + " minutes</strong>.</p>"

            // CTA button
            + "<div style='text-align:center;margin:28px 0'>"
            + "<a href='" + resetLink + "' style='display:inline-block;background:linear-gradient(135deg,#0891b2,#1d4ed8);color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:10px;font-weight:700;font-size:16px'>Reset my password →</a>"
            + "</div>"

            // Fallback link
            + "<p style='margin:0 0 8px;color:#64748b;font-size:13px'>If the button doesn't work, copy and paste this link into your browser:</p>"
            + "<p style='margin:0 0 24px;word-break:break-all'><a href='" + resetLink + "' style='color:#0891b2;font-size:13px'>" + resetLink + "</a></p>"

            + "<hr style='border:none;border-top:1px solid #e2e8f0;margin:24px 0'/>"
            + "<p style='margin:0;color:#94a3b8;font-size:12px;line-height:1.6'>If you didn't request a password reset, you can safely ignore this email. Your password will not change.</p>"
            + "</td></tr>"

            // Footer
            + "<tr><td style='background:#f8fafc;border-radius:0 0 16px 16px;padding:16px 32px;text-align:center'>"
            + "<p style='margin:0;color:#94a3b8;font-size:12px'>MedTrack — Medicine Reminder App</p>"
            + "</td></tr>"

            + "</table></td></tr></table></body></html>";

        try {
            jakarta.mail.internet.MimeMessage mimeMsg = mailSender.createMimeMessage();
            org.springframework.mail.javamail.MimeMessageHelper helper =
                new org.springframework.mail.javamail.MimeMessageHelper(mimeMsg, false, "UTF-8");
            helper.setTo(toEmail);
            if (mailFrom != null && !mailFrom.isBlank()) {
                helper.setFrom(mailFrom, "MedTrack Security");
            }
            helper.setSubject("Reset your MedTrack password");
            helper.setText(html, true);
            mailSender.send(mimeMsg);
            return true;
        } catch (Exception ex) {
            log.warn("Failed to send password reset email to {}: {}", toEmail, ex.getMessage());
        }
        return false;
    }

    private void enforceRateLimit(String key) {
        LocalDateTime now = LocalDateTime.now();
        ArrayDeque<LocalDateTime> attempts = requestHistory.computeIfAbsent(key, ignored -> new ArrayDeque<>());

        synchronized (attempts) {
            LocalDateTime cutoff = now.minusMinutes(rateWindowMinutes);
            while (!attempts.isEmpty() && attempts.peekFirst().isBefore(cutoff)) {
                attempts.pollFirst();
            }

            if (attempts.size() >= maxResetRequests) {
                throw new ResetRateLimitExceededException("Too many password reset requests. Please try again later.");
            }

            attempts.addLast(now);
        }

        // Trim stale keys to avoid unbounded in-memory growth.
        LocalDateTime staleBefore = now.minus(rateWindowMinutes * 3, ChronoUnit.MINUTES);
        requestHistory.entrySet().removeIf(entry -> {
            ArrayDeque<LocalDateTime> values = entry.getValue();
            synchronized (values) {
                while (!values.isEmpty() && values.peekFirst().isBefore(staleBefore)) {
                    values.pollFirst();
                }
                return values.isEmpty();
            }
        });
    }

    @Transactional
    public long cleanupExpiredAndUsedTokens() {
        LocalDateTime now = LocalDateTime.now();
        long expiredDeleted = tokenRepository.deleteByExpiresAtBefore(now);
        long usedDeleted = tokenRepository.deleteByUsedTrueAndUsedAtBefore(now.minusHours(usedTokenRetentionHours));
        return expiredDeleted + usedDeleted;
    }

    private String generateSecureToken() {
        byte[] bytes = new byte[TOKEN_BYTES];
        SECURE_RANDOM.nextBytes(bytes);
        return HexFormat.of().formatHex(bytes);
    }
}
