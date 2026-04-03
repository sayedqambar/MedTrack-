package com.medtrack.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class AdminStatsResponse {
    private long totalUsers;
    private long totalMedicines;
    private long patientCount;
    private long caregiverCount;
    private long adminCount;
    private long verifiedEmailCount;
}
