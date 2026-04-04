package com.medtrack.controller;

import com.medtrack.dto.AdminStatsResponse;
import com.medtrack.dto.AdminReminderLogResponse;
import com.medtrack.dto.AdminUserSummaryResponse;
import com.medtrack.entity.User;
import com.medtrack.service.AdminService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;

    @GetMapping("/stats")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<AdminStatsResponse> stats() {
        return ResponseEntity.ok(adminService.getStats());
    }

    @GetMapping("/users")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<AdminUserSummaryResponse>> users() {
        return ResponseEntity.ok(adminService.listUsers());
    }

    @GetMapping("/users/{userId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> userDetail(@PathVariable Long userId) {
        try { return ResponseEntity.ok(adminService.getUserDetail(userId)); }
        catch (Exception e) { return ResponseEntity.badRequest().body(Map.of("message", e.getMessage())); }
    }

    @GetMapping("/reminder-logs")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<AdminReminderLogResponse>> reminderLogs(
        @RequestParam(defaultValue = "50") int limit,
        @RequestParam(required = false) String status,
        @RequestParam(required = false) String dateFrom,
        @RequestParam(required = false) String dateTo,
        @RequestParam(defaultValue = "0") int page
    ) {
        return ResponseEntity.ok(adminService.getRecentReminderLogs(limit, page, status, dateFrom, dateTo));
    }

    @GetMapping("/health")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> health() {
        return ResponseEntity.ok(adminService.getSystemHealth());
    }

    @PutMapping("/users/{userId}/role")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> changeRole(@PathVariable Long userId, @RequestBody Map<String, String> body) {
        try { adminService.changeUserRole(userId, body.get("role")); return ResponseEntity.ok(Map.of("message", "Role updated")); }
        catch (Exception e) { return ResponseEntity.badRequest().body(Map.of("message", e.getMessage())); }
    }

    @DeleteMapping("/users/{userId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> deleteUser(@PathVariable Long userId) {
        try { adminService.deleteUser(userId); return ResponseEntity.ok(Map.of("message", "User deleted.")); }
        catch (Exception e) { return ResponseEntity.badRequest().body(Map.of("message", e.getMessage())); }
    }

    @PutMapping("/users/{userId}/verify-email")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> toggleEmailVerified(@PathVariable Long userId) {
        try { boolean v = adminService.toggleEmailVerified(userId); return ResponseEntity.ok(Map.of("emailVerified", v)); }
        catch (Exception e) { return ResponseEntity.badRequest().body(Map.of("message", e.getMessage())); }
    }

    @PostMapping("/announcement")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> setAnnouncement(@RequestBody Map<String, String> body) {
        adminService.setAnnouncement(body.get("message"));
        return ResponseEntity.ok(Map.of("message", "Announcement saved."));
    }

    @GetMapping("/announcement")
    public ResponseEntity<?> getAnnouncement() {
        return ResponseEntity.ok(Map.of("announcement", adminService.getAnnouncement()));
    }

    @DeleteMapping("/reminder-logs")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> clearReminderLogs() {
        adminService.clearAllReminderLogs();
        return ResponseEntity.ok(Map.of("message", "All reminder logs cleared."));
    }
}
