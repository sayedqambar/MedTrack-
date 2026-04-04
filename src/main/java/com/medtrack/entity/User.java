package com.medtrack.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Core identity fields for reminders: {@link #userId}, {@link #username}, {@link #email}, {@link #phoneNumber}.
 * Additional columns support authentication and profiles.
 */
@Entity
@Table(name = "users")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class User {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "user_id")
    private Long userId;
    
    @Column(name = "username", unique = true, nullable = false, length = 50)
    private String username;
    
    @Column(name = "password", nullable = false)
    private String password;
    
    @Column(name = "email", unique = true, nullable = false)
    private String email;

    /** E.164 format, e.g. +923001234567 — used for SMS reminders when configured */
    @Column(name = "phone_number", length = 20)
    private String phoneNumber;

    @Column(name = "auth_provider", length = 20)
    @Enumerated(EnumType.STRING)
    private AuthProvider authProvider = AuthProvider.LOCAL;
    
    @Column(name = "age")
    private Integer age;
    
    @Column(name = "role", nullable = false)
    @Enumerated(EnumType.STRING)
    private UserRole role = UserRole.PATIENT;
    
    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "email_verified", nullable = false)
    private Boolean emailVerified = false;

    @Column(name = "otp_token_hash", length = 64)
    private String otpTokenHash;

    @Column(name = "otp_token_expiry")
    private LocalDateTime otpTokenExpiry;

    // ── Notification preferences ──────────────────────────────
    @Column(name = "notif_email_enabled", nullable = false)
    private Boolean notifEmailEnabled = true;

    @Column(name = "notif_sms_enabled", nullable = false)
    private Boolean notifSmsEnabled = false;

    /** Quiet hours start (HH:mm), e.g. "22:00" — no notifications sent after this time */
    @Column(name = "quiet_hours_start", length = 5)
    private String quietHoursStart;

    /** Quiet hours end (HH:mm), e.g. "07:00" */
    @Column(name = "quiet_hours_end", length = 5)
    private String quietHoursEnd;

    /** Relative URL to the user's avatar, e.g. /avatars/42.jpg */
    @Column(name = "avatar_url", length = 200)
    private String avatarUrl;

    /** IANA timezone ID, e.g. "Asia/Karachi", "America/New_York". Defaults to UTC. */
    @Column(name = "timezone", length = 50)
    private String timezone = "UTC";

    /** Read-only share token for caregiver access — null means sharing disabled. */
    @Column(name = "share_token", length = 64, unique = true)
    private String shareToken;

    @OneToMany(mappedBy = "user", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Medicine> medicines;
    
    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
    
    public enum UserRole {
        PATIENT, CAREGIVER, ADMIN
    }

    public enum AuthProvider {
        LOCAL, GOOGLE, GITHUB
    }
}
