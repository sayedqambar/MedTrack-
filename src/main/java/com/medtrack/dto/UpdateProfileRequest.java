package com.medtrack.dto;

import jakarta.validation.constraints.*;
import lombok.Data;

@Data
public class UpdateProfileRequest {

    @Email(message = "Email should be valid")
    private String email;

    @Pattern(regexp = "^$|^\\+[1-9]\\d{6,14}$", message = "Phone must be in E.164 format or left empty")
    private String phoneNumber;

    @Min(value = 1) @Max(value = 150)
    private Integer age;

    private String timezone;
}
