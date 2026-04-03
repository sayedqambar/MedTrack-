package com.medtrack.dto;

import jakarta.validation.constraints.*;
import lombok.Data;

@Data
public class RegisterRequest {
    
    @NotBlank(message = "Username is required")
    @Size(min = 3, max = 50, message = "Username must be between 3 and 50 characters")
    private String username;
    
    @NotBlank(message = "Email is required")
    @Email(message = "Email should be valid")
    private String email;

    /** Optional; use international E.164 format including country code (e.g. +923001234567) for SMS reminders */
    @Pattern(regexp = "^$|^\\+[1-9]\\d{6,14}$", message = "Phone must be in E.164 format (e.g. +923001234567) or left empty")
    private String phoneNumber;

    @NotBlank(message = "Password is required")
    @Size(min = 6, message = "Password must be at least 6 characters")
    private String password;
    
    @Min(value = 1, message = "Age must be at least 1")
    @Max(value = 150, message = "Age must be less than 150")
    private Integer age;
    
    /** Self-registration allows PATIENT or CAREGIVER only; ADMIN must be assigned in the database. */
    private String role;
}
