package com.medtrack.service;

import com.medtrack.dto.RequestOtpRequest;
import com.medtrack.dto.VerifyOtpRequest;
import com.medtrack.entity.User;
import com.medtrack.repository.UserRepository;
import jakarta.mail.MessagingException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import org.springframework.scheduling.annotation.Async;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Slf4j
public class EmailOtpService {

    private final UserRepository userRepository;
    private final JavaMailSender mailSender;

    @Value("${otp.expiry-minutes:10}")
    private long otpExpiryMinutes;

    @Value("${otp.hash.salt:change-me-otp-salt}")
    private String otpHashSalt;

    // 6-digit OTP
    private static final int OTP_LENGTH = 6;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    public String requestOtp(RequestOtpRequest request) {
        Optional<User> userOpt = userRepository.findByEmail(request.getEmail());
        if (userOpt.isEmpty()) {
            // Do not reveal whether email exists
            return null;
        }

        String otp = generateOtp();
        String otpHash = hashOtp(otp);
        User user = userOpt.get();
        user.setOtpTokenHash(otpHash);
        user.setOtpTokenExpiry(LocalDateTime.now().plusMinutes(otpExpiryMinutes));
        userRepository.save(user);

        // Send email (best-effort). For demos, credentials might not be configured.
        try {
            sendOtpEmail(user.getEmail(), otp);
        } catch (Exception e) {
            log.warn("Failed to send OTP email to {}: {}", user.getEmail(), e.getMessage());
        }

        return otp; // returned mainly for debugging/testing; endpoint will not expose it
    }

    public boolean verifyOtp(VerifyOtpRequest request) {
        User user = userRepository.findByEmail(request.getEmail())
            .orElseThrow(() -> new RuntimeException("Invalid or expired OTP"));

        if (user.getOtpTokenHash() == null || user.getOtpTokenExpiry() == null) {
            throw new RuntimeException("Invalid or expired OTP");
        }

        if (user.getOtpTokenExpiry().isBefore(LocalDateTime.now())) {
            user.setOtpTokenHash(null);
            user.setOtpTokenExpiry(null);
            userRepository.save(user);
            throw new RuntimeException("OTP expired. Please request a new one.");
        }

        String providedHash = hashOtp(request.getOtp());
        if (!providedHash.equals(user.getOtpTokenHash())) {
            throw new RuntimeException("Invalid or expired OTP");
        }

        user.setEmailVerified(true);
        user.setOtpTokenHash(null);
        user.setOtpTokenExpiry(null);
        userRepository.save(user);
        return true;
    }

    private String generateOtp() {
        // Generates a number between 100000 and 999999 (6 digits)
        int num = SECURE_RANDOM.nextInt(900000) + 100000;
        return String.valueOf(num);
    }

    private String hashOtp(String otp) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            String input = otp + ":" + otpHashSalt;
            byte[] hash = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (Exception e) {
            throw new RuntimeException("Could not hash OTP", e);
        }
    }

    @Async
    private void sendOtpEmail(String toEmail, String otp) throws MessagingException, MailException {
        // Keep email simple (no templates) for this demo project
        SimpleMailMessage message = new SimpleMailMessage();
        message.setTo(toEmail);
        message.setSubject("MedTrack OTP Verification");
        message.setText("Your OTP code is: " + otp + "\n\nThis code expires in " + otpExpiryMinutes + " minutes.");
        mailSender.send(message);
    }
}

