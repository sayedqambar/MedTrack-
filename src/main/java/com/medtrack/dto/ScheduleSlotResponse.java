package com.medtrack.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ScheduleSlotResponse {
    private Long medicineId;
    private String medicineName;
    private Double dosage;
    private String dosageUnit;
    private String frequency;
    private Boolean isHighRisk;
    private String date;       // yyyy-MM-dd
    private String time;       // HH:mm
    private String slotKey;    // date + "T" + time
    private Boolean taken;
}
