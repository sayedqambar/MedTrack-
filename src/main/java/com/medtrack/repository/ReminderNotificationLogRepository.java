package com.medtrack.repository;

import com.medtrack.entity.ReminderNotificationLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Repository;

@Repository
public interface ReminderNotificationLogRepository extends JpaRepository<ReminderNotificationLog, Long> {

    boolean existsByMedicineIdAndSlotKey(Long medicineId, String slotKey);

    Page<ReminderNotificationLog> findAllByOrderByIdDesc(Pageable pageable);
}
