package com.medtrack.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class AdminUserSummaryResponse {
    private Long userId;
    private String username;
    private String email;
    private String role;
    private Integer age;
    private Boolean emailVerified;
    private long medicineCount;
    private LocalDateTime createdAt;
    private int adherence7d; // % of days in last 7 with at least one dose taken
}
