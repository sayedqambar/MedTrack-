package com.medtrack.controller;

import com.medtrack.dto.*;
import com.medtrack.service.EmailOtpService;
import com.medtrack.service.ScheduleService;
import com.medtrack.service.UserProfileService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/user")
@RequiredArgsConstructor

public class UserProfileController {

    private final UserProfileService userProfileService;
    private final ScheduleService scheduleService;
    private final EmailOtpService emailOtpService;

    @Value("${app.upload.dir:uploads/avatars}")
    private String uploadDir;

    @GetMapping("/profile")
    public ResponseEntity<UserProfileResponse> getProfile(Authentication auth) {
        return ResponseEntity.ok(userProfileService.getProfile(auth.getName()));
    }

    @PutMapping("/profile")
    public ResponseEntity<?> updateProfile(
        @Valid @RequestBody UpdateProfileRequest req,
        Authentication auth
    ) {
        try {
            return ResponseEntity.ok(userProfileService.updateProfile(auth.getName(), req));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(new MessageResponse(e.getMessage()));
        }
    }

    @PostMapping("/change-password")
    public ResponseEntity<?> changePassword(
        @Valid @RequestBody ChangePasswordRequest req,
        Authentication auth
    ) {
        try {
            userProfileService.changePassword(auth.getName(), req);
            return ResponseEntity.ok(new MessageResponse("Password changed successfully."));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(new MessageResponse(e.getMessage()));
        }
    }

    @GetMapping("/notification-preferences")
    public ResponseEntity<UserProfileResponse> getNotifPrefs(Authentication auth) {
        return ResponseEntity.ok(userProfileService.getProfile(auth.getName()));
    }

    @PutMapping("/notification-preferences")
    public ResponseEntity<?> updateNotifPrefs(
        @Valid @RequestBody NotificationPreferencesRequest req,
        Authentication auth
    ) {
        try {
            return ResponseEntity.ok(userProfileService.updateNotificationPreferences(auth.getName(), req));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(new MessageResponse(e.getMessage()));
        }
    }

    @GetMapping("/streak")
    public ResponseEntity<StreakResponse> getStreak(Authentication auth) {
        return ResponseEntity.ok(userProfileService.getStreak(auth.getName()));
    }

    @GetMapping("/schedule")
    public ResponseEntity<List<ScheduleSlotResponse>> getSchedule(
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
        @RequestParam(defaultValue = "7") int days,
        Authentication auth
    ) {
        LocalDate from = date != null ? date : LocalDate.now();
        LocalDate to = from.plusDays(Math.min(days, 14) - 1);
        Long userId = userProfileService.getProfile(auth.getName()).getUserId();
        return ResponseEntity.ok(scheduleService.getSchedule(userId, from, to));
    }

    /** Upload or replace profile picture */
    @PostMapping(value = "/avatar", consumes = "multipart/form-data")
    public ResponseEntity<?> uploadAvatar(
        @RequestParam("file") MultipartFile file,
        Authentication auth
    ) {
        if (file.isEmpty()) {
            return ResponseEntity.badRequest().body(new MessageResponse("No file provided."));
        }
        String ct = file.getContentType();
        if (ct == null || !ct.startsWith("image/")) {
            return ResponseEntity.badRequest().body(new MessageResponse("Only image files are allowed."));
        }
        if (file.getSize() > 5 * 1024 * 1024) {
            return ResponseEntity.badRequest().body(new MessageResponse("File too large. Maximum size is 5 MB."));
        }
        try {
            UserProfileResponse profile = userProfileService.getProfile(auth.getName());
            Long userId = profile.getUserId();

            // Ensure upload directory exists
            Path dir = Paths.get(uploadDir);
            Files.createDirectories(dir);

            // Delete old avatar if present
            if (profile.getAvatarUrl() != null) {
                String oldFile = profile.getAvatarUrl().replaceFirst("^/avatars/", "");
                Path oldPath = dir.resolve(oldFile);
                Files.deleteIfExists(oldPath);
            }

            // Save new file with a unique name
            String ext = "";
            String orig = file.getOriginalFilename();
            if (orig != null && orig.contains(".")) {
                ext = orig.substring(orig.lastIndexOf('.'));
            }
            String filename = userId + "_" + UUID.randomUUID().toString().substring(0, 8) + ext;
            Path dest = dir.resolve(filename);
            Files.copy(file.getInputStream(), dest, StandardCopyOption.REPLACE_EXISTING);

            String avatarUrl = "/avatars/" + filename;
            userProfileService.updateAvatarUrl(auth.getName(), avatarUrl);

            return ResponseEntity.ok(new MessageResponse(avatarUrl));
        } catch (IOException e) {
            return ResponseEntity.internalServerError().body(new MessageResponse("Upload failed: " + e.getMessage()));
        }
    }

    /** Remove profile picture */
    @DeleteMapping("/avatar")
    public ResponseEntity<?> deleteAvatar(Authentication auth) {
        try {
            UserProfileResponse profile = userProfileService.getProfile(auth.getName());
            if (profile.getAvatarUrl() != null) {
                String filename = profile.getAvatarUrl().replaceFirst("^/avatars/", "");
                Path file = Paths.get(uploadDir).resolve(filename);
                Files.deleteIfExists(file);
                userProfileService.updateAvatarUrl(auth.getName(), null);
            }
            return ResponseEntity.ok(new MessageResponse("Avatar removed."));
        } catch (IOException e) {
            return ResponseEntity.internalServerError().body(new MessageResponse("Delete failed."));
        }
    }

    /** Resend email verification OTP */
    @PostMapping("/resend-verification")
    public ResponseEntity<?> resendVerification(Authentication auth) {
        try {
            UserProfileResponse profile = userProfileService.getProfile(auth.getName());
            if (Boolean.TRUE.equals(profile.getEmailVerified())) {
                return ResponseEntity.badRequest().body(new MessageResponse("Email is already verified."));
            }
            var req = new com.medtrack.dto.RequestOtpRequest();
            req.setEmail(profile.getEmail());
            emailOtpService.requestOtp(req);
            return ResponseEntity.ok(new MessageResponse("Verification email sent. Check your inbox."));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(new MessageResponse(e.getMessage()));
        }
    }

    /** Delete own account */
    @DeleteMapping("/account")
    public ResponseEntity<?> deleteAccount(Authentication auth) {
        try {
            userProfileService.deleteAccount(auth.getName());
            return ResponseEntity.ok(new MessageResponse("Account deleted."));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(new MessageResponse(e.getMessage()));
        }
    }
}
