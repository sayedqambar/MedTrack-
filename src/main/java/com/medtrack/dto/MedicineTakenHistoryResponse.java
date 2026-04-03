package com.medtrack.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class MedicineTakenHistoryResponse {
    private Long takenLogId;
    private Long userId;
    private Long medicineId;
    private String medicineName;
    private Double dosage;
    private String dosageUnit;
    private String frequency;
    private Boolean isHighRisk;
    private String slotKey;
    private LocalDateTime takenAt;
}

