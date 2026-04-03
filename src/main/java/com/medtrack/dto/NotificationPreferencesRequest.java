package com.medtrack.dto;

import jakarta.validation.constraints.Pattern;
import lombok.Data;

@Data
public class NotificationPreferencesRequest {
    private Boolean emailEnabled;
    private Boolean smsEnabled;

    @Pattern(regexp = "^$|^([01]\\d|2[0-3]):[0-5]\\d$", message = "quietHoursStart must be HH:mm or empty")
    private String quietHoursStart;

    @Pattern(regexp = "^$|^([01]\\d|2[0-3]):[0-5]\\d$", message = "quietHoursEnd must be HH:mm or empty")
    private String quietHoursEnd;
}
