package com.medtrack.repository;

import com.medtrack.entity.Medicine;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

@Repository
public interface MedicineRepository extends JpaRepository<Medicine, Long> {
    long countByUser_UserId(Long userId);

    List<Medicine> findByUserUserId(Long userId);

    @Query("SELECT m FROM Medicine m WHERE m.user.userId = :userId AND m.startDate <= :currentDate AND (m.endDate IS NULL OR m.endDate >= :currentDate)")
    List<Medicine> findActiveMedicinesByUserId(Long userId, LocalDate currentDate);

    @Query("SELECT m FROM Medicine m WHERE m.isHighRisk = true AND m.user.userId = :userId")
    List<Medicine> findHighRiskMedicinesByUserId(Long userId);

    /**
     * All medicines active on {@code today} with user loaded. Reminder times are filtered in Java
     * (not in JPQL — avoids MEMBER OF on {@code reminderTimes}).
     */
    @Query("SELECT DISTINCT m FROM Medicine m JOIN FETCH m.user WHERE m.startDate <= :today AND (m.endDate IS NULL OR m.endDate >= :today)")
    List<Medicine> findAllActiveMedicinesWithUser(LocalDate today);

    @Query("SELECT m FROM Medicine m JOIN FETCH m.user WHERE m.medicineId IN :ids")
    List<Medicine> findAllByMedicineIdInWithUser(@Param("ids") Collection<Long> ids);

    boolean existsByMedicineIdAndUser_UserId(Long medicineId, Long userId);

    @Query("SELECT m FROM Medicine m JOIN FETCH m.user WHERE m.medicineId IN :ids AND m.user.userId = :userId")
    List<Medicine> findAllByMedicineIdInAndUserUserId(@Param("ids") Collection<Long> ids, @Param("userId") Long userId);
}
