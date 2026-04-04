package com.medtrack.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class UserProfileResponse {
    private Long userId;
    private String username;
    private String email;
    private String phoneNumber;
    private Integer age;
    private String role;
    private Boolean emailVerified;
    private LocalDateTime createdAt;
    private Boolean notifEmailEnabled;
    private Boolean notifSmsEnabled;
    private String quietHoursStart;
    private String quietHoursEnd;
    private String avatarUrl;
    private String timezone;
    private long medicineCount;
    private long totalTaken;
}
