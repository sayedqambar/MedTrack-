package com.medtrack.service;

import com.medtrack.dto.MedicineTakenHistoryResponse;
import com.medtrack.entity.Medicine;
import com.medtrack.entity.MedicineTakenLog;
import com.medtrack.repository.MedicineRepository;
import com.medtrack.repository.MedicineTakenLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class MedicineTakenService {

    private final MedicineRepository medicineRepository;
    private final MedicineTakenLogRepository medicineTakenLogRepository;

    @Transactional
    public void markTaken(Long userId, Long medicineId, String slotKey) {
        if (slotKey == null || slotKey.isBlank()) {
            throw new RuntimeException("slotKey is required");
        }
        if (!medicineRepository.existsByMedicineIdAndUser_UserId(medicineId, userId)) {
            throw new RuntimeException("Medicine not found for this user");
        }

        if (medicineTakenLogRepository.existsByUserIdAndMedicineIdAndSlotKey(userId, medicineId, slotKey)) {
            return; // idempotent
        }

        MedicineTakenLog log = new MedicineTakenLog();
        log.setUserId(userId);
        log.setMedicineId(medicineId);
        log.setSlotKey(slotKey);
        log.setTakenAt(LocalDateTime.now().withNano(0));
        medicineTakenLogRepository.save(log);
    }

    @Transactional(readOnly = true)
    public List<MedicineTakenHistoryResponse> getHistory(Long userId, int limit) {
        int safeLimit = Math.max(1, Math.min(200, limit));
        var pageable = org.springframework.data.domain.PageRequest.of(
            0,
            safeLimit,
            org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "takenAt")
        );

        List<MedicineTakenLog> logs =
            medicineTakenLogRepository.findAllByUserIdOrderByTakenAtDesc(userId, pageable).getContent();

        if (logs.isEmpty()) {
            return List.of();
        }

        Collection<Long> medicineIds = logs.stream().map(MedicineTakenLog::getMedicineId).collect(Collectors.toSet());
        List<Medicine> medicines = medicineRepository.findAllByMedicineIdInAndUserUserId(medicineIds, userId);

        Map<Long, Medicine> medicineById = medicines.stream().collect(Collectors.toMap(Medicine::getMedicineId, m -> m));

        return logs.stream()
            .map(l -> {
                Medicine m = medicineById.get(l.getMedicineId());
                return new MedicineTakenHistoryResponse(
                    l.getId(),
                    l.getUserId(),
                    l.getMedicineId(),
                    m != null ? m.getName() : "",
                    m != null ? m.getDosage() : null,
                    m != null ? m.getDosageUnit() : "",
                    m != null ? m.getFrequency() : "",
                    m != null ? m.getIsHighRisk() : null,
                    l.getSlotKey(),
                    l.getTakenAt()
                );
            })
            .toList();
    }

    @Transactional(readOnly = true)
    public Set<Long> getTakenMedicineIdsForSlot(Long userId, String slotKey, Collection<Long> medicineIds) {
        if (medicineIds == null || medicineIds.isEmpty()) {
            return Set.of();
        }
        List<Long> ids = medicineTakenLogRepository.findTakenMedicineIds(userId, slotKey, medicineIds);
        return ids == null ? Set.of() : Set.copyOf(ids);
    }
}

