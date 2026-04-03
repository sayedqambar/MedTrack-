package com.medtrack.controller;

import com.medtrack.dto.AdminStatsResponse;
import com.medtrack.dto.AdminReminderLogResponse;
import com.medtrack.dto.AdminUserSummaryResponse;
import com.medtrack.service.AdminService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.List;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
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

    @GetMapping("/reminder-logs")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<AdminReminderLogResponse>> reminderLogs(
        @RequestParam(defaultValue = "50") int limit
    ) {
        return ResponseEntity.ok(adminService.getRecentReminderLogs(limit));
    }
}
