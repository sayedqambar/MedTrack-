package com.medtrack.controller;

import com.medtrack.service.ReminderService;
import com.medtrack.service.ReminderNotificationService;
import com.medtrack.service.MedicineTakenService;
import com.medtrack.service.UserService;
import com.medtrack.entity.Medicine;
import com.medtrack.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/reminders")
@RequiredArgsConstructor

public class ReminderController {
    
    private final ReminderService reminderService;
    private final ReminderNotificationService reminderNotificationService;
    private final UserService userService;
    private final MedicineTakenService medicineTakenService;
    
    @GetMapping("/due-now")
    public ResponseEntity<?> getDueNow(Authentication authentication) {
        try {
            Long userId = getUserIdFromAuthentication(authentication);
            LocalDate today = LocalDate.now();
            LocalTime nowTruncated = LocalTime.now().withSecond(0).withNano(0);
            List<com.medtrack.entity.Medicine> list = reminderService.getMedicinesDueNow(userId);

            // Build one response entry per matching reminder slot (not per current clock minute).
            // slotKey is based on the actual reminder time so mark-taken is idempotent per slot.
            java.util.List<Map<String, Object>> medicines = new java.util.ArrayList<>();
            String primaryDueAt = nowTruncated.format(DateTimeFormatter.ofPattern("HH:mm"));
            String primarySlotKey = today.toString() + "T" + primaryDueAt;

            for (com.medtrack.entity.Medicine m : list) {
                // Find the reminder time that is actually due (closest to now within ±1 min)
                LocalTime matchedTime = m.getReminderTimes().stream()
                    .filter(rt -> ReminderService.isWithinOneMinute(rt, nowTruncated))
                    .min(java.util.Comparator.comparingLong(rt ->
                        Math.abs(java.time.Duration.between(rt.withSecond(0).withNano(0), nowTruncated).toSeconds())))
                    .orElse(nowTruncated);

                String reminderDueAt = matchedTime.withSecond(0).withNano(0)
                    .format(DateTimeFormatter.ofPattern("HH:mm"));
                String slotKey = today.toString() + "T" + reminderDueAt;

                // Use the first medicine's slot as the primary for the response
                if (medicines.isEmpty()) {
                    primaryDueAt = reminderDueAt;
                    primarySlotKey = slotKey;
                }

                medicines.add(Map.<String, Object>of(
                    "medicineId", m.getMedicineId(),
                    "name", m.getName(),
                    "dosage", m.getDosage(),
                    "dosageUnit", m.getDosageUnit(),
                    "frequency", m.getFrequency(),
                    "isHighRisk", m.getIsHighRisk(),
                    "slotKey", slotKey
                ));
            }

            // Filter out already-taken medicines per their individual slotKey
            java.util.List<Map<String, Object>> pending = medicines.stream()
                .filter(med -> {
                    Long medId = (Long) med.get("medicineId");
                    String sk = (String) med.get("slotKey");
                    return !medicineTakenService.getTakenMedicineIdsForSlot(
                        userId, sk, java.util.List.of(medId)).contains(medId);
                })
                .collect(Collectors.toList());

            return ResponseEntity.ok(Map.of(
                "dueAt", primaryDueAt,
                "slotKey", primarySlotKey,
                "serverTime", nowTruncated.toString(),
                "medicines", pending
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ErrorResponse(e.getMessage()));
        }
    }

    @GetMapping("/upcoming")
    public ResponseEntity<?> getUpcomingReminders(
            @RequestParam(defaultValue = "1") int hours,
            Authentication authentication) {
        try {
            Long userId = getUserIdFromAuthentication(authentication);
            LocalTime now = LocalTime.now().withSecond(0).withNano(0);
            LocalTime timeWindow = LocalTime.of(hours, 0);
            List<com.medtrack.entity.Medicine> reminders = 
                reminderService.getUpcomingReminders(userId, timeWindow);

            LocalTime windowEnd = now.plusHours(hours);

            List<Map<String, Object>> payload = reminders.stream()
                .map(m -> {
                    List<String> upcomingTimes = (m.getReminderTimes() == null ? List.<LocalTime>of() : m.getReminderTimes()).stream()
                        .filter(rt -> !rt.isBefore(now) && rt.isBefore(windowEnd))
                        .map(LocalTime::toString)
                        .toList();

                    return Map.<String, Object>of(
                        "medicineId", m.getMedicineId(),
                        "name", m.getName(),
                        "dosage", m.getDosage(),
                        "dosageUnit", m.getDosageUnit(),
                        "frequency", m.getFrequency(),
                        "isHighRisk", m.getIsHighRisk(),
                        "upcomingTimes", upcomingTimes
                    );
                })
                .collect(Collectors.toList());

            return ResponseEntity.ok(payload);
        } catch (Exception e) {
            return ResponseEntity.badRequest()
                .body(new ErrorResponse(e.getMessage()));
        }
    }
    
    /** Sends a test reminder email immediately to the logged-in user. */
    @PostMapping("/test-email")
    public ResponseEntity<?> sendTestEmail(Authentication authentication) {
        try {
            User user = userService.getUserByUsername(authentication.getName());
            // Build a fake medicine list for the test
            Medicine fake = new Medicine();
            fake.setMedicineId(-1L);
            fake.setName("Metformin (test)");
            fake.setDosage(500.0);
            fake.setDosageUnit("mg");
            fake.setFrequency("Twice daily");
            fake.setIsHighRisk(false);
            reminderNotificationService.notifyUserForMedicines(
                user, java.util.List.of(fake), LocalDate.now(), LocalTime.now());
            return ResponseEntity.ok(Map.of("message", "Test email queued for " + user.getEmail()));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ErrorResponse(e.getMessage()));
        }
    }

    private Long getUserIdFromAuthentication(Authentication authentication) {
        String username = authentication.getName();
        return userService.getUserByUsername(username).getUserId();
    }
    
    private static class ErrorResponse {
        private String message;
        
        public ErrorResponse(String message) {
            this.message = message;
        }
        
        public String getMessage() {
            return message;
        }
    }
}
