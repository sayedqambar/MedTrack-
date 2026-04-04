package com.medtrack.service;

import com.medtrack.dto.AdminStatsResponse;
import com.medtrack.dto.AdminReminderLogResponse;
import com.medtrack.dto.AdminUserSummaryResponse;
import com.medtrack.entity.Medicine;
import com.medtrack.entity.User;
import com.medtrack.entity.ReminderNotificationLog;
import com.medtrack.repository.MedicineRepository;
import com.medtrack.repository.MedicineTakenLogRepository;
import com.medtrack.repository.ReminderNotificationLogRepository;
import com.medtrack.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicReference;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AdminService {

    private final UserRepository userRepository;
    private final MedicineRepository medicineRepository;
    private final ReminderNotificationLogRepository reminderNotificationLogRepository;
    private final MedicineTakenLogRepository medicineTakenLogRepository;

    @Transactional(readOnly = true)
    public AdminStatsResponse getStats() {
        return new AdminStatsResponse(
            userRepository.count(),
            medicineRepository.count(),
            userRepository.countByRole(User.UserRole.PATIENT),
            userRepository.countByRole(User.UserRole.CAREGIVER),
            userRepository.countByRole(User.UserRole.ADMIN),
            userRepository.countByEmailVerifiedTrue()
        );
    }

    @Transactional(readOnly = true)
    public List<AdminUserSummaryResponse> listUsers() {
        LocalDateTime since7 = LocalDate.now().minusDays(6).atStartOfDay();
        return userRepository.findAllByOrderByCreatedAtDesc().stream()
            .map(u -> {
                List<String> takenDates = medicineTakenLogRepository.findDistinctTakenDatesSince(u.getUserId(), since7);
                int adherence = (int) Math.round(takenDates.size() / 7.0 * 100);
                return new AdminUserSummaryResponse(
                    u.getUserId(), u.getUsername(), u.getEmail(),
                    u.getRole().name(), u.getAge(), u.getEmailVerified(),
                    medicineRepository.countByUser_UserId(u.getUserId()),
                    u.getCreatedAt(), adherence);
            })
            .toList();
    }

    // In-memory announcement (survives until restart — good enough for hackathon)
    private static final AtomicReference<String> ANNOUNCEMENT = new AtomicReference<>("");

    public void setAnnouncement(String msg) { ANNOUNCEMENT.set(msg == null ? "" : msg.trim()); }
    public String getAnnouncement() { return ANNOUNCEMENT.get(); }

    @Transactional(readOnly = true)
    public Map<String, Object> getSystemHealth() {
        LocalDate today = LocalDate.now();
        long remindersToday = reminderNotificationLogRepository.countByCreatedAtAfter(today.atStartOfDay());
        long takenToday     = medicineTakenLogRepository.countByTakenAtAfter(today.atStartOfDay());
        Map<String, Object> h = new LinkedHashMap<>();
        h.put("remindersToday", remindersToday);
        h.put("takenToday", takenToday);
        h.put("adherenceToday", remindersToday == 0 ? 0 : Math.round(takenToday * 100.0 / remindersToday));
        h.put("serverTime", LocalDateTime.now().toString());
        h.put("totalUsers", userRepository.count());
        return h;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getUserDetail(Long userId) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new RuntimeException("User not found"));
        List<Medicine> meds = medicineRepository.findByUserUserId(userId);
        long totalTaken = medicineTakenLogRepository.countByUserId(userId);
        // 7-day adherence
        LocalDateTime since7 = LocalDate.now().minusDays(6).atStartOfDay();
        List<String> takenDates = medicineTakenLogRepository.findDistinctTakenDatesSince(userId, since7);
        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("userId", user.getUserId());
        detail.put("username", user.getUsername());
        detail.put("email", user.getEmail());
        detail.put("role", user.getRole().name());
        detail.put("age", user.getAge());
        detail.put("emailVerified", user.getEmailVerified());
        detail.put("createdAt", user.getCreatedAt());
        detail.put("medicineCount", meds.size());
        detail.put("totalTaken", totalTaken);
        detail.put("activeDaysLast7", takenDates.size());
        detail.put("medicines", meds.stream().map(m -> Map.of(
            "name", m.getName(),
            "dosage", m.getDosage() + " " + m.getDosageUnit(),
            "frequency", m.getFrequency(),
            "isHighRisk", m.getIsHighRisk()
        )).collect(Collectors.toList()));
        return detail;
    }

    @Transactional(readOnly = true)
    public List<AdminReminderLogResponse> getRecentReminderLogs(int limit, int page, String status, String dateFrom, String dateTo) {
        int safeLimit = Math.max(1, Math.min(500, limit));
        // Fetch a larger window so client-side filtering still has enough rows per page
        int fetchSize = safeLimit * (page + 1) + safeLimit;
        var pageable = org.springframework.data.domain.PageRequest.of(
            0, Math.min(fetchSize, 2000),
            org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "id")
        );

        List<ReminderNotificationLog> allLogs =
            reminderNotificationLogRepository.findAllByOrderByIdDesc(pageable).getContent();

        if (allLogs.isEmpty()) return List.of();

        Set<Long> medicineIds = allLogs.stream().map(ReminderNotificationLog::getMedicineId).collect(Collectors.toSet());
        Set<Long> userIds     = allLogs.stream().map(ReminderNotificationLog::getUserId).collect(Collectors.toSet());

        Map<Long, String> usernameById = userRepository.findAllById(userIds).stream()
            .collect(Collectors.toMap(User::getUserId, User::getUsername));
        Map<Long, String> medicineNameById = medicineRepository.findAllByMedicineIdInWithUser(medicineIds).stream()
            .collect(Collectors.toMap(m -> m.getMedicineId(), m -> m.getName()));

        List<String> keys = allLogs.stream()
            .map(l -> l.getSlotKey() + "|" + l.getMedicineId() + "|" + l.getUserId())
            .collect(Collectors.toList());
        Set<String> takenKeys = new java.util.HashSet<>(medicineTakenLogRepository.findTakenKeys(keys));

        // Build full response list with filters applied
        List<AdminReminderLogResponse> filtered = allLogs.stream()
            .map(l -> {
                boolean taken = takenKeys.contains(l.getSlotKey() + "|" + l.getMedicineId() + "|" + l.getUserId());
                return new AdminReminderLogResponse(
                    l.getId(), l.getUserId(),
                    usernameById.getOrDefault(l.getUserId(), ""),
                    l.getMedicineId(),
                    medicineNameById.getOrDefault(l.getMedicineId(), ""),
                    l.getSlotKey(), l.getCreatedAt(), taken);
            })
            .filter(r -> status == null || status.isEmpty() ||
                ("taken".equals(status) && r.isTaken()) ||
                ("missed".equals(status) && !r.isTaken()))
            .filter(r -> {
                if (dateFrom == null && dateTo == null) return true;
                String d = r.getSlotKey() != null && r.getSlotKey().length() >= 10 ? r.getSlotKey().substring(0, 10) : "";
                if (dateFrom != null && !dateFrom.isEmpty() && d.compareTo(dateFrom) < 0) return false;
                if (dateTo   != null && !dateTo.isEmpty()   && d.compareTo(dateTo)   > 0) return false;
                return true;
            })
            .collect(Collectors.toList());

        // Apply page offset
        int fromIdx = page * safeLimit;
        if (fromIdx >= filtered.size()) return List.of();
        int toIdx = Math.min(fromIdx + safeLimit, filtered.size());
        return filtered.subList(fromIdx, toIdx);
    }

    @Transactional
    public void changeUserRole(Long userId, String roleName) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new RuntimeException("User not found"));
        User.UserRole role;
        try { role = User.UserRole.valueOf(roleName.toUpperCase()); }
        catch (Exception e) { throw new RuntimeException("Invalid role: " + roleName); }
        user.setRole(role);
        userRepository.save(user);
    }

    @Transactional
    public void deleteUser(Long userId) {
        if (!userRepository.existsById(userId))
            throw new RuntimeException("User not found");
        userRepository.deleteById(userId);
    }

    @Transactional
    public boolean toggleEmailVerified(Long userId) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new RuntimeException("User not found"));
        boolean newVal = !Boolean.TRUE.equals(user.getEmailVerified());
        user.setEmailVerified(newVal);
        userRepository.save(user);
        return newVal;
    }

    @Transactional
    public void clearAllReminderLogs() {
        reminderNotificationLogRepository.deleteAll();
    }
}
