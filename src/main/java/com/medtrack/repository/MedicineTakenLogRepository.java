package com.medtrack.repository;

import com.medtrack.entity.MedicineTakenLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;

@Repository
public interface MedicineTakenLogRepository extends JpaRepository<MedicineTakenLog, Long> {

    boolean existsByUserIdAndMedicineIdAndSlotKey(Long userId, Long medicineId, String slotKey);

    @Query("SELECT l.medicineId FROM MedicineTakenLog l WHERE l.userId = :userId AND l.slotKey = :slotKey AND l.medicineId IN :medicineIds")
    List<Long> findTakenMedicineIds(
        @Param("userId") Long userId,
        @Param("slotKey") String slotKey,
        @Param("medicineIds") Collection<Long> medicineIds
    );

    Page<MedicineTakenLog> findAllByUserIdOrderByTakenAtDesc(Long userId, Pageable pageable);

    /** Distinct calendar dates (as strings yyyy-MM-dd) on which the user took any medicine */
    @Query("SELECT DISTINCT FUNCTION('DATE_FORMAT', l.takenAt, '%Y-%m-%d') FROM MedicineTakenLog l WHERE l.userId = :userId ORDER BY 1 DESC")
    List<String> findDistinctTakenDatesByUserId(@Param("userId") Long userId);

    long countByUserId(Long userId);

    /** All slot keys taken by user for a given date prefix (yyyy-MM-dd) */
    @Query("SELECT l.slotKey FROM MedicineTakenLog l WHERE l.userId = :userId AND l.slotKey LIKE :datePrefix%")
    List<String> findSlotKeysByUserIdAndDatePrefix(@Param("userId") Long userId, @Param("datePrefix") String datePrefix);
}

