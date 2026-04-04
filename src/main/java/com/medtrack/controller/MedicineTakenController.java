package com.medtrack.controller;

import com.medtrack.dto.MedicineTakenHistoryResponse;
import com.medtrack.service.MedicineTakenService;
import com.medtrack.service.UserService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/medicines")
@RequiredArgsConstructor

public class MedicineTakenController {

    private final MedicineTakenService medicineTakenService;
    private final UserService userService;
    private final com.medtrack.repository.MedicineTakenLogRepository takenLogRepository;
    private final com.medtrack.repository.MedicineRepository medicineRepository;

    @PostMapping("/taken")
    public ResponseEntity<?> markTaken(
        @RequestBody @Valid MarkTakenRequest request,
        Authentication authentication
    ) {
        Long userId = userService.getUserByUsername(authentication.getName()).getUserId();
        medicineTakenService.markTaken(userId, request.getMedicineId(), request.getSlotKey());
        return ResponseEntity.ok().build();
    }

    @Transactional
    @DeleteMapping("/taken-history")
    public ResponseEntity<?> clearHistory(Authentication authentication) {
        Long userId = userService.getUserByUsername(authentication.getName()).getUserId();
        takenLogRepository.deleteAllByUserId(userId);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/taken-history")
    public ResponseEntity<List<MedicineTakenHistoryResponse>> takenHistory(
        @RequestParam(defaultValue = "50") int limit,
        Authentication authentication
    ) {
        Long userId = userService.getUserByUsername(authentication.getName()).getUserId();
        return ResponseEntity.ok(medicineTakenService.getHistory(userId, limit));
    }

    /** Adherence stats for the last 7 days — used by the dashboard heatmap. */
    @GetMapping("/adherence")
    public ResponseEntity<?> adherence(Authentication authentication) {
        Long userId = userService.getUserByUsername(authentication.getName()).getUserId();
        LocalDate today = LocalDate.now();
        LocalDateTime since = today.minusDays(6).atStartOfDay();

        // Doses taken per day
        List<Object[]> rows = takenLogRepository.countTakenPerDaySince(userId, since);
        Map<String, Long> takenByDay = new LinkedHashMap<>();
        for (Object[] row : rows) {
            takenByDay.put((String) row[0], ((Number) row[1]).longValue());
        }

        // Expected doses per day = active medicines × their reminder times count
        long activeMeds = medicineRepository.findActiveMedicinesByUserId(userId, today).stream()
            .mapToLong(m -> m.getReminderTimes() == null ? 0 : m.getReminderTimes().size())
            .sum();

        // Build 7-day heatmap
        List<Map<String, Object>> days = new ArrayList<>();
        long totalTaken = 0, totalExpected = 0;
        for (int i = 6; i >= 0; i--) {
            LocalDate d = today.minusDays(i);
            String iso = d.toString();
            long taken = takenByDay.getOrDefault(iso, 0L);
            long expected = activeMeds;
            totalTaken += taken;
            totalExpected += expected;
            int pct = expected == 0 ? 0 : (int) Math.min(100, Math.round(taken * 100.0 / expected));
            days.add(Map.of("date", iso, "taken", taken, "expected", expected, "pct", pct));
        }

        int weeklyPct = totalExpected == 0 ? 0 : (int) Math.min(100, Math.round(totalTaken * 100.0 / totalExpected));

        // Current streak — consecutive days with at least one dose taken
        List<String> takenDates = takenLogRepository.findDistinctTakenDatesSince(userId, today.minusDays(365).atStartOfDay());
        java.util.Set<String> takenSet = new java.util.HashSet<>(takenDates);
        int streak = 0;
        for (int i = 0; i <= 365; i++) {
            if (takenSet.contains(today.minusDays(i).toString())) streak++;
            else break;
        }

        return ResponseEntity.ok(Map.of(
            "weeklyAdherencePct", weeklyPct,
            "totalTakenLast7Days", totalTaken,
            "currentStreak", streak,
            "days", days
        ));
    }

    public static class MarkTakenRequest {
        @NotNull
        private Long medicineId;

        @NotBlank
        private String slotKey;

        public Long getMedicineId() {
            return medicineId;
        }

        public void setMedicineId(Long medicineId) {
            this.medicineId = medicineId;
        }

        public String getSlotKey() {
            return slotKey;
        }

        public void setSlotKey(String slotKey) {
            this.slotKey = slotKey;
        }
    }
}

