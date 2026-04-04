package com.medtrack.dto;

import jakarta.validation.constraints.*;
import lombok.Data;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@Data
public class MedicineRequest {
    
    @NotBlank(message = "Medicine name is required")
    @Size(max = 100, message = "Medicine name must not exceed 100 characters")
    private String name;
    
    @NotNull(message = "Dosage is required")
    @Positive(message = "Dosage must be positive")
    private Double dosage;
    
    @NotBlank(message = "Dosage unit is required")
    private String dosageUnit; // mg, ml, tablets, etc.
    
    @NotBlank(message = "Frequency is required")
    private String frequency; // Once daily, Twice daily, Every 8 hours, etc.
    
    @NotNull(message = "Start date is required")
    private LocalDate startDate;
    
    private LocalDate endDate;
    
    @NotEmpty(message = "At least one reminder time is required")
    private List<LocalTime> reminderTimes;
    
    private Double safeDosageMin;
    
    private Double safeDosageMax;
    
    private String sideEffects;
    private String category;
    private String doctorNotes;
    private Integer quantity;
    private Integer refillReminderDays;
}
