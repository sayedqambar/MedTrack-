package com.medtrack.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class StreakResponse {
    /** Consecutive days (ending today) where at least one medicine was taken */
    private int currentStreak;
    /** Longest ever consecutive-day streak */
    private int longestStreak;
    /** Total number of taken-log entries */
    private long totalTaken;
}
