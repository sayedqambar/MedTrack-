package com.medtrack.service;

import com.medtrack.dto.*;
import com.medtrack.entity.User;
import com.medtrack.repository.MedicineRepository;
import com.medtrack.repository.MedicineTakenLogRepository;
import com.medtrack.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class UserProfileService {

    private final UserRepository userRepository;
    private final MedicineRepository medicineRepository;
    private final MedicineTakenLogRepository takenLogRepository;
    private final PasswordEncoder passwordEncoder;

    public UserProfileResponse getProfile(String username) {
        User u = getUser(username);
        return toResponse(u);
    }

    @Transactional
    public UserProfileResponse updateProfile(String username, UpdateProfileRequest req) {
        User u = getUser(username);

        if (req.getEmail() != null && !req.getEmail().isBlank() && !req.getEmail().equals(u.getEmail())) {
            if (userRepository.existsByEmail(req.getEmail())) {
                throw new RuntimeException("Email already in use");
            }
            u.setEmail(req.getEmail());
            u.setEmailVerified(false); // re-verify on email change
        }

        if (req.getPhoneNumber() != null) {
            u.setPhoneNumber(req.getPhoneNumber().isBlank() ? null : req.getPhoneNumber().trim());
        }

        if (req.getAge() != null) {
            u.setAge(req.getAge());
        }

        if (req.getTimezone() != null && !req.getTimezone().isBlank()) {
            try {
                java.time.ZoneId.of(req.getTimezone()); // validate
                u.setTimezone(req.getTimezone().trim());
            } catch (Exception ignored) {}
        }

        userRepository.save(u);
        return toResponse(u);
    }

    @Transactional
    public void changePassword(String username, ChangePasswordRequest req) {
        User u = getUser(username);
        if (!passwordEncoder.matches(req.getCurrentPassword(), u.getPassword())) {
            throw new RuntimeException("Current password is incorrect");
        }
        u.setPassword(passwordEncoder.encode(req.getNewPassword()));
        userRepository.save(u);
    }

    @Transactional
    public UserProfileResponse updateNotificationPreferences(String username, NotificationPreferencesRequest req) {
        User u = getUser(username);

        if (req.getEmailEnabled() != null) u.setNotifEmailEnabled(req.getEmailEnabled());
        if (req.getSmsEnabled() != null)   u.setNotifSmsEnabled(req.getSmsEnabled());

        String qs = req.getQuietHoursStart();
        String qe = req.getQuietHoursEnd();
        if (qs != null) u.setQuietHoursStart(qs.isBlank() ? null : qs.trim());
        if (qe != null) u.setQuietHoursEnd(qe.isBlank() ? null : qe.trim());

        userRepository.save(u);
        return toResponse(u);
    }

    public StreakResponse getStreak(String username) {
        User u = getUser(username);
        long total = takenLogRepository.countByUserId(u.getUserId());

        List<String> dates = takenLogRepository.findDistinctTakenDatesByUserId(u.getUserId());
        // dates are DESC ordered strings yyyy-MM-dd
        if (dates.isEmpty()) {
            return new StreakResponse(0, 0, total);
        }

        Set<LocalDate> dateSet = new HashSet<>();
        for (String d : dates) {
            try { dateSet.add(LocalDate.parse(d, DateTimeFormatter.ISO_LOCAL_DATE)); }
            catch (Exception ignored) {}
        }

        // current streak: consecutive days ending today (or yesterday if today not yet taken)
        LocalDate cursor = LocalDate.now();
        int current = 0;
        while (dateSet.contains(cursor)) {
            current++;
            cursor = cursor.minusDays(1);
        }
        // if today not taken yet, try streak ending yesterday
        if (current == 0) {
            cursor = LocalDate.now().minusDays(1);
            while (dateSet.contains(cursor)) {
                current++;
                cursor = cursor.minusDays(1);
            }
        }

        // longest streak
        List<LocalDate> sorted = dateSet.stream().sorted().toList();
        int longest = 0, run = 0;
        LocalDate prev = null;
        for (LocalDate d : sorted) {
            if (prev != null && d.equals(prev.plusDays(1))) {
                run++;
            } else {
                run = 1;
            }
            if (run > longest) longest = run;
            prev = d;
        }

        return new StreakResponse(current, longest, total);
    }

    @Transactional
    public void deleteAccount(String username) {
        User u = getUser(username);
        userRepository.delete(u);
    }

    @Transactional
    public void updateAvatarUrl(String username, String avatarUrl) {
        User u = getUser(username);
        u.setAvatarUrl(avatarUrl);
        userRepository.save(u);
    }

    private User getUser(String username) {
        return userRepository.findByUsername(username)
            .orElseThrow(() -> new RuntimeException("User not found"));
    }

    private UserProfileResponse toResponse(User u) {
        long medCount   = medicineRepository.countByUser_UserId(u.getUserId());
        long totalTaken = takenLogRepository.countByUserId(u.getUserId());
        UserProfileResponse r = new UserProfileResponse(
            u.getUserId(),
            u.getUsername(),
            u.getEmail(),
            u.getPhoneNumber(),
            u.getAge(),
            u.getRole().name(),
            u.getEmailVerified(),
            u.getCreatedAt(),
            u.getNotifEmailEnabled() != null ? u.getNotifEmailEnabled() : true,
            u.getNotifSmsEnabled() != null ? u.getNotifSmsEnabled() : false,
            u.getQuietHoursStart(),
            u.getQuietHoursEnd(),
            u.getAvatarUrl(),
            u.getTimezone() != null ? u.getTimezone() : "Asia/Karachi",
            medCount,
            totalTaken
        );
        return r;
    }
}
