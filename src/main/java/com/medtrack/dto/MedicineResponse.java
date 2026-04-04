package com.medtrack.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class MedicineResponse {
    private Long medicineId;
    private String name;
    private Double dosage;
    private String dosageUnit;
    private String frequency;
    private LocalDate startDate;
    private LocalDate endDate;
    private List<LocalTime> reminderTimes;
    private Double safeDosageMin;
    private Double safeDosageMax;
    private String sideEffects;
    private Boolean isHighRisk;
    private Boolean requiresConfirmation;
    private String warningMessage;
    private String category;
    private String doctorNotes;
    private Integer quantity;
    private String refillDate; // calculated: startDate + (quantity / dailyDoses)
    private boolean refillDueSoon; // true if refill needed within refillReminderDays
}
