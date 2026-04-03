package com.medtrack.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * Prevents duplicate reminder notifications for the same medicine and time slot.
 * {@code slotKey} format: {@code yyyy-MM-dd'T'HH:mm} (e.g. 2026-03-27T10:00).
 */
@Entity
@Table(
    name = "reminder_notification_log",
    uniqueConstraints = @UniqueConstraint(columnNames = {"medicine_id", "slot_key"})
)
@Data
@NoArgsConstructor
public class ReminderNotificationLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "medicine_id", nullable = false)
    private Long medicineId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "slot_key", nullable = false, length = 32)
    private String slotKey;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
}
