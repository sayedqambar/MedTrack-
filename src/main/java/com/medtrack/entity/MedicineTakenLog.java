package com.medtrack.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * Stores the moment a user confirms a medicine was taken for a reminder slot.
 * Unique per (user_id, medicine_id, slot_key) so marking the same reminder twice is idempotent.
 */
@Entity
@Table(
    name = "medicine_taken_log",
    uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "medicine_id", "slot_key"})
)
@Data
@NoArgsConstructor
@AllArgsConstructor
public class MedicineTakenLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "medicine_id", nullable = false)
    private Long medicineId;

    /** slot_key matches ReminderNotificationLog format: yyyy-MM-dd'T'HH:mm */
    @Column(name = "slot_key", nullable = false, length = 32)
    private String slotKey;

    @Column(name = "taken_at", nullable = false)
    private LocalDateTime takenAt;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        if (takenAt == null) {
            takenAt = createdAt;
        }
    }
}

