package com.medtrack.service;

import com.medtrack.entity.Medicine;
import com.medtrack.entity.User;
import com.medtrack.repository.MedicineRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class ReminderService {

    private final MedicineRepository medicineRepository;
    private final ReminderNotificationService reminderNotificationService;

    /**
     * Current server date and time truncated to the start of the current minute; loads active medicines;
     * includes medicines where any {@code reminderTime} is within ±1 minute of that instant; groups by user;
     * sends notifications.
     */
    @Transactional
    public void dispatchDueReminders() {
        LocalTime nowTruncated = LocalTime.now().withSecond(0).withNano(0);
        LocalDate today = LocalDate.now();

        List<Medicine> active = medicineRepository.findAllActiveMedicinesWithUser(today);
        List<Medicine> dueThisTick = new ArrayList<>();
        for (Medicine m : active) {
            if (m.getReminderTimes() == null || m.getReminderTimes().isEmpty()) {
                continue;
            }
            for (LocalTime reminderTime : m.getReminderTimes()) {
                if (isWithinOneMinute(reminderTime, nowTruncated)) {
                    dueThisTick.add(m);
                    break;
                }
            }
        }

        if (dueThisTick.isEmpty()) {
            return;
        }

        Map<Long, List<Medicine>> byUser = new LinkedHashMap<>();
        for (Medicine m : dueThisTick) {
            User u = m.getUser();
            byUser.computeIfAbsent(u.getUserId(), k -> new ArrayList<>()).add(m);
        }

        for (List<Medicine> group : byUser.values()) {
            User user = group.get(0).getUser();
            for (Medicine medicine : group) {
                log.info("REMINDER due: user={} medicine={} dosage={} {} frequency={}",
                    user.getUsername(),
                    medicine.getName(),
                    medicine.getDosage(),
                    medicine.getDosageUnit(),
                    medicine.getFrequency());
                if (Boolean.TRUE.equals(medicine.getIsHighRisk())) {
                    log.warn("HIGH RISK medicine in reminder: {} — verify dosage", medicine.getName());
                }
            }
            reminderNotificationService.notifyUserForMedicines(user, group, today, nowTruncated);
        }
    }

    /**
     * True if {@code reminderTime} and {@code currentMinute} differ by at most one minute on the clock.
     * Both sides are normalized to second 0 / nano 0.
     */
    public static boolean isWithinOneMinute(LocalTime reminderTime, LocalTime currentMinute) {
        LocalTime r = reminderTime.withSecond(0).withNano(0);
        LocalTime c = currentMinute.withSecond(0).withNano(0);
        long absMinutes = Math.abs(Duration.between(r, c).toMinutes());
        return absMinutes <= 1;
    }

    public List<Medicine> getUpcomingReminders(Long userId, LocalTime timeWindow) {
        // Use minute-truncated "now" so a reminder at HH:mm doesn't disappear
        // simply because the server clock has seconds > 0.
        LocalTime now = LocalTime.now().withSecond(0).withNano(0);
        LocalDate currentDate = LocalDate.now();

        List<Medicine> allMedicines = medicineRepository.findActiveMedicinesByUserId(userId, currentDate);

        return allMedicines.stream()
            .filter(medicine -> {
                for (LocalTime reminderTime : medicine.getReminderTimes()) {
                    // Include the current minute (>= now).
                    if (!reminderTime.isBefore(now) && reminderTime.isBefore(now.plusHours(timeWindow.getHour()))) {
                        return true;
                    }
                }
                return false;
            })
            .toList();
    }

    public List<Medicine> getMedicinesDueNow(Long userId) {
        LocalDate today = LocalDate.now();
        LocalTime nowTruncated = LocalTime.now().withSecond(0).withNano(0);
        return medicineRepository.findActiveMedicinesByUserId(userId, today).stream()
            .filter(m -> m.getReminderTimes() != null
                && m.getReminderTimes().stream().anyMatch(rt -> isWithinOneMinute(rt, nowTruncated)))
            .toList();
    }
}
