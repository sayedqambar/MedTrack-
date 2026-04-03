package com.medtrack.service;

import com.medtrack.dto.ScheduleSlotResponse;
import com.medtrack.entity.Medicine;
import com.medtrack.repository.MedicineRepository;
import com.medtrack.repository.MedicineTakenLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
@RequiredArgsConstructor
public class ScheduleService {

    private final MedicineRepository medicineRepository;
    private final MedicineTakenLogRepository takenLogRepository;

    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm");

    /**
     * Returns all reminder slots for the given date range, annotated with taken status.
     */
    @Transactional(readOnly = true)
    public List<ScheduleSlotResponse> getSchedule(Long userId, LocalDate from, LocalDate to) {
        List<ScheduleSlotResponse> slots = new ArrayList<>();

        for (LocalDate date = from; !date.isAfter(to); date = date.plusDays(1)) {
            List<Medicine> active = medicineRepository.findActiveMedicinesByUserId(userId, date);
            String dateStr = date.toString();

            // Fetch all taken slot keys for this date in one query
            List<String> takenSlotKeys = takenLogRepository
                .findSlotKeysByUserIdAndDatePrefix(userId, dateStr);
            Set<String> takenSet = new HashSet<>(takenSlotKeys);

            for (Medicine m : active) {
                if (m.getReminderTimes() == null) continue;
                for (LocalTime t : m.getReminderTimes()) {
                    String timeStr = t.format(TIME_FMT);
                    String slotKey = dateStr + "T" + timeStr;
                    slots.add(new ScheduleSlotResponse(
                        m.getMedicineId(),
                        m.getName(),
                        m.getDosage(),
                        m.getDosageUnit(),
                        m.getFrequency(),
                        m.getIsHighRisk(),
                        dateStr,
                        timeStr,
                        slotKey,
                        takenSet.contains(slotKey)
                    ));
                }
            }
        }

        // Sort by date then time
        slots.sort(Comparator.comparing(ScheduleSlotResponse::getDate)
            .thenComparing(ScheduleSlotResponse::getTime));
        return slots;
    }
}
