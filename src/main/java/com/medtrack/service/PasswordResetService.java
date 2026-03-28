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
        String body = "You requested a password reset for your MedTrack account.\n\n"
            + "Use this link to reset your password:\n"
            + resetLink + "\n\n"
            + "This link expires in " + tokenExpiryMinutes + " minutes.\n"
            + "If you did not request this, you can ignore this email.";

        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setTo(toEmail);
            if (mailFrom != null && !mailFrom.isBlank()) {
                message.setFrom(mailFrom);
            }
            message.setSubject("MedTrack Password Reset");
            message.setText(body);
            mailSender.send(message);
            return true;
        } catch (MailException ex) {
            log.warn("Failed to send password reset email to {}: {}", toEmail, ex.getMessage());
        } catch (Exception ex) {
            log.warn("Unexpected error while sending reset email to {}: {}", toEmail, ex.getMessage());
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
