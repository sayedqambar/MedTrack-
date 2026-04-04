package com.medtrack.repository;

import com.medtrack.entity.ReminderNotificationLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.Set;

@Repository
public interface ReminderNotificationLogRepository extends JpaRepository<ReminderNotificationLog, Long> {

    boolean existsByMedicineIdAndSlotKey(Long medicineId, String slotKey);

    /** Batch check — returns the medicine IDs that already have a log for the given slotKey. */
    @Query("SELECT r.medicineId FROM ReminderNotificationLog r WHERE r.slotKey = :slotKey AND r.medicineId IN :ids")
    Set<Long> findAlreadyNotifiedIds(@Param("slotKey") String slotKey, @Param("ids") Collection<Long> ids);

    Page<ReminderNotificationLog> findAllByOrderByIdDesc(Pageable pageable);

    long countByCreatedAtAfter(java.time.LocalDateTime since);
}
