package com.medtrack.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class AdminReminderLogResponse {
    private Long id;
    private Long userId;
    private String username;
    private Long medicineId;
    private String medicineName;
    private String slotKey;
    private LocalDateTime createdAt;
    private boolean taken; // whether the user marked this medicine as taken for this slot
}

