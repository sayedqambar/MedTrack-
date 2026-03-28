package com.medtrack.controller;

import com.medtrack.service.ReminderService;
import com.medtrack.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/reminders")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class ReminderController {
    
    private final ReminderService reminderService;
    private final UserService userService;
    
    @GetMapping("/due-now")
    public ResponseEntity<?> getDueNow(Authentication authentication) {
        try {
            Long userId = getUserIdFromAuthentication(authentication);
            List<com.medtrack.entity.Medicine> list = reminderService.getMedicinesDueNow(userId);
            LocalTime now = LocalTime.now().withSecond(0).withNano(0);
            String dueAt = now.toString().length() > 5 ? now.toString().substring(0, 5) : now.toString();
            List<Map<String, Object>> medicines = list.stream()
                .map(m -> Map.<String, Object>of(
                    "medicineId", m.getMedicineId(),
                    "name", m.getName(),
                    "dosage", m.getDosage(),
                    "dosageUnit", m.getDosageUnit(),
                    "frequency", m.getFrequency()
                ))
                .collect(Collectors.toList());
            return ResponseEntity.ok(Map.of("dueAt", dueAt, "medicines", medicines));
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
            LocalTime timeWindow = LocalTime.of(hours, 0);
            List<com.medtrack.entity.Medicine> reminders = 
                reminderService.getUpcomingReminders(userId, timeWindow);
            return ResponseEntity.ok(reminders);
        } catch (Exception e) {
            return ResponseEntity.badRequest()
                .body(new ErrorResponse(e.getMessage()));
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
