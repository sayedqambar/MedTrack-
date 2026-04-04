package com.medtrack.service;

import com.medtrack.entity.Medicine;
import com.medtrack.entity.ReminderNotificationLog;
import com.medtrack.entity.User;
import com.medtrack.repository.MedicineRepository;
import com.medtrack.repository.ReminderNotificationLogRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import jakarta.annotation.PostConstruct;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class ReminderService {

    private static final DateTimeFormatter SLOT_FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm");
    private static final ZoneId SERVER_ZONE = ZoneId.of("Asia/Karachi");

    private final MedicineRepository medicineRepository;
    private final ReminderNotificationLogRepository notificationLogRepository;
    private final ReminderNotificationService reminderNotificationService;

    @PostConstruct
    public void init() {
        log.info("ReminderService started — scheduler active, server zone={}", SERVER_ZONE);
    }

    // ── Scheduling ────────────────────────────────────────────────────────────

    /**
     * Fires at the top of every minute (cron) — more accurate than fixedRate for
     * time-slot matching. Also evicts the active-medicines cache so stale data
     * never persists beyond one minute.
     */
    @Scheduled(cron = "0 * * * * ?")
    @CacheEvict(value = "activeMedicines", allEntries = true)
    public void runEveryMinute() {
        try {
            dispatchDueReminders();
        } catch (Exception e) {
            log.error("Scheduled reminder run failed: {}", e.getMessage(), e);
        }
    }

    // ── Core dispatch ─────────────────────────────────────────────────────────

    /**
     * Loads active medicines (cached), resolves each user's local time from their
     * stored timezone, filters medicines due this minute, deduplicates against the
     * notification log, groups by user, and dispatches notifications.
     */
    @Transactional
    public void dispatchDueReminders() {
        LocalDate today = LocalDate.now();
        LocalTime serverNow = LocalTime.now(SERVER_ZONE).withSecond(0).withNano(0);
        log.debug("dispatchDueReminders tick — date={} serverTime={}", today, serverNow);
        List<Medicine> active = getActiveMedicines(today);

        if (active.isEmpty()) return;

        // Group due medicines by user, respecting per-user timezone
        Map<Long, List<Medicine>> byUser = new LinkedHashMap<>();
        for (Medicine m : active) {
            if (m.getReminderTimes() == null || m.getReminderTimes().isEmpty()) continue;

            User user = m.getUser();
            LocalTime userNow = resolveUserLocalTime(user);

            boolean isDue = m.getReminderTimes().stream()
                    .anyMatch(rt -> isWithinOneMinute(rt, userNow));

            if (isDue) {
                byUser.computeIfAbsent(user.getUserId(), k -> new ArrayList<>()).add(m);
            }
        }

        if (byUser.isEmpty()) return;

        // Dispatch per user, skipping already-notified medicines
        for (Map.Entry<Long, List<Medicine>> entry : byUser.entrySet()) {
            User user = entry.getValue().get(0).getUser();
            LocalTime userNow = resolveUserLocalTime(user);
            String slotKey = today + "T" + userNow.withSecond(0).withNano(0)
                    .format(DateTimeFormatter.ofPattern("HH:mm"));

            List<Medicine> pending = filterAlreadyNotified(entry.getValue(), slotKey);
            if (pending.isEmpty()) {
                log.debug("All reminders already sent for user={} slot={}", user.getUsername(), slotKey);
                continue;
            }

            for (Medicine m : pending) {
                log.info("REMINDER due: user={} medicine={} dosage={} {} slot={}",
                        user.getUsername(), m.getName(), m.getDosage(), m.getDosageUnit(), slotKey);
                if (Boolean.TRUE.equals(m.getIsHighRisk())) {
                    log.warn("HIGH RISK medicine in reminder: {} — verify dosage", m.getName());
                }
            }

            // Persist logs BEFORE sending so duplicate prevention works even if send fails
            // The @Async send is best-effort — log is the source of truth for deduplication
            persistNotificationLogs(user, pending, slotKey);
            log.info("Dispatching reminder email for user={} medicines={} slot={}",
                user.getUsername(), pending.stream().map(m -> m.getName()).collect(Collectors.joining(",")), slotKey);
            reminderNotificationService.notifyUserForMedicines(user, pending, today, userNow);
        }
    }

    // ── Duplicate prevention ──────────────────────────────────────────────────

    /**
     * Filters out medicines that already have a notification log for this slot,
     * using a single batch query instead of N individual checks.
     */
    private List<Medicine> filterAlreadyNotified(List<Medicine> medicines, String slotKey) {
        List<Long> ids = medicines.stream().map(Medicine::getMedicineId).collect(Collectors.toList());
        Set<Long> alreadyNotified = notificationLogRepository.findAlreadyNotifiedIds(slotKey, ids);
        return medicines.stream()
                .filter(m -> !alreadyNotified.contains(m.getMedicineId()))
                .collect(Collectors.toList());
    }

    private void persistNotificationLogs(User user, List<Medicine> medicines, String slotKey) {
        List<ReminderNotificationLog> logs = medicines.stream().map(m -> {
            ReminderNotificationLog log = new ReminderNotificationLog();
            log.setMedicineId(m.getMedicineId());
            log.setUserId(user.getUserId());
            log.setSlotKey(slotKey);
            return log;
        }).collect(Collectors.toList());
        notificationLogRepository.saveAll(logs);
    }

    // ── Caching ───────────────────────────────────────────────────────────────

    /**
     * Caches the active medicines list for the current day. Evicted every minute
     * by {@link #runEveryMinute()} so changes (new medicines, end dates) are
     * picked up within one scheduling cycle.
     */
    @Cacheable(value = "activeMedicines", key = "#today")
    public List<Medicine> getActiveMedicines(LocalDate today) {
        return medicineRepository.findAllActiveMedicinesWithUser(today);
    }

    // ── Timezone support ──────────────────────────────────────────────────────

    /**
     * Resolves the current local time in the user's configured timezone.
     * Falls back to the server's default zone if the stored value is blank or invalid.
     */
    private LocalTime resolveUserLocalTime(User user) {
        String tz = user.getTimezone();
        if (tz == null || tz.isBlank()) return LocalTime.now(SERVER_ZONE).withSecond(0).withNano(0);
        try {
            return ZonedDateTime.now(ZoneId.of(tz)).toLocalTime().withSecond(0).withNano(0);
        } catch (Exception e) {
            log.warn("Invalid timezone '{}' for user={}, falling back to server zone", tz, user.getUsername());
            return LocalTime.now(SERVER_ZONE).withSecond(0).withNano(0);
        }
    }

    // ── Utility ───────────────────────────────────────────────────────────────

    /**
     * True if {@code reminderTime} and {@code currentMinute} differ by at most one minute.
     * Both sides are normalized to second 0 / nano 0.
     */
    public static boolean isWithinOneMinute(LocalTime reminderTime, LocalTime currentMinute) {
        LocalTime r = reminderTime.withSecond(0).withNano(0);
        LocalTime c = currentMinute.withSecond(0).withNano(0);
        long absMinutes = Math.abs(Duration.between(r, c).toMinutes());
        return absMinutes <= 1;
    }

    // ── API-facing methods ────────────────────────────────────────────────────

    public List<Medicine> getUpcomingReminders(Long userId, LocalTime timeWindow) {
        LocalTime now = LocalTime.now().withSecond(0).withNano(0);
        LocalDate currentDate = LocalDate.now();
        return medicineRepository.findActiveMedicinesByUserId(userId, currentDate).stream()
                .filter(m -> m.getReminderTimes().stream().anyMatch(rt ->
                        !rt.isBefore(now) && rt.isBefore(now.plusHours(timeWindow.getHour()))))
                .toList();
    }

    public List<Medicine> getMedicinesDueNow(Long userId) {
        LocalDate today = LocalDate.now();
        // Use SERVER_ZONE explicitly — must match how reminder times are stored
        LocalTime nowTruncated = LocalTime.now(SERVER_ZONE).withSecond(0).withNano(0);
        LocalTime oneMinuteAgo = nowTruncated.minusMinutes(1);
        return medicineRepository.findActiveMedicinesByUserId(userId, today).stream()
                .filter(m -> m.getReminderTimes() != null
                        && m.getReminderTimes().stream().anyMatch(rt -> {
                            LocalTime r = rt.withSecond(0).withNano(0);
                            return r.equals(nowTruncated) || r.equals(oneMinuteAgo);
                        }))
                .toList();
    }
}
