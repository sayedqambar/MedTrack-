package com.medtrack.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Medicine schedule: {@link #medicineId}, {@link #name}, {@link #dosage}, {@link #dosageUnit}, {@link #frequency},
 * {@link #isHighRisk}, {@link #startDate}, {@link #endDate}, {@link #reminderTimes}, {@link #user}.
 * Extra fields support dosage safety and UI.
 */
@Entity
@Table(name = "medicines", indexes = {
    @Index(name = "idx_medicine_user_id", columnList = "user_id"),
    @Index(name = "idx_medicine_start_end", columnList = "start_date, end_date"),
    @Index(name = "idx_medicine_high_risk", columnList = "is_high_risk")
})
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Medicine {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "medicine_id")
    private Long medicineId;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;
    
    @Column(name = "name", nullable = false, length = 100)
    private String name;
    
    @Column(name = "dosage", nullable = false)
    private Double dosage;
    
    @Column(name = "dosage_unit", nullable = false, length = 20)
    private String dosageUnit; // mg, ml, tablets, etc.
    
    @Column(name = "frequency", nullable = false, length = 50)
    private String frequency; // Once daily, Twice daily, Every 8 hours, etc.
    
    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;
    
    @Column(name = "end_date")
    private LocalDate endDate;
    
    @ElementCollection(fetch = jakarta.persistence.FetchType.EAGER)
    @CollectionTable(name = "medicine_times", joinColumns = @JoinColumn(name = "medicine_id"))
    @Column(name = "reminder_time")
    private List<LocalTime> reminderTimes = new ArrayList<>();
    
    @Column(name = "safe_dosage_min")
    private Double safeDosageMin;
    
    @Column(name = "safe_dosage_max")
    private Double safeDosageMax;
    
    @Column(name = "side_effects", columnDefinition = "TEXT")
    private String sideEffects;

    @Column(name = "category", length = 50)
    private String category;

    @Column(name = "doctor_notes", columnDefinition = "TEXT")
    private String doctorNotes;

    @Column(name = "quantity")
    private Integer quantity; // total pills/doses in current supply

    @Column(name = "refill_reminder_days")
    private Integer refillReminderDays = 3; // alert N days before running out // e.g. "take with food", "avoid sunlight"
    
    @Column(name = "is_high_risk", nullable = false)
    private Boolean isHighRisk = false;
    
    @Column(name = "requires_confirmation", nullable = false)
    private Boolean requiresConfirmation = false;
    
    @Column(name = "created_at")
    private java.time.LocalDateTime createdAt;
    
    @Column(name = "updated_at")
    private java.time.LocalDateTime updatedAt;
    
    @PrePersist
    protected void onCreate() {
        createdAt = java.time.LocalDateTime.now();
        updatedAt = java.time.LocalDateTime.now();
    }
    
    @PreUpdate
    protected void onUpdate() {
        updatedAt = java.time.LocalDateTime.now();
    }
}
