package com.medtrack.scheduler;

import com.medtrack.service.ReminderService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Runs every minute and delegates to {@link ReminderService} for transactional processing.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class MedicineReminderScheduler {

    private final ReminderService reminderService;

    @Scheduled(cron = "0 * * * * ?")
    public void runEveryMinute() {
        try {
            reminderService.dispatchDueReminders();
        } catch (Exception e) {
            log.error("Scheduled reminder run failed: {}", e.getMessage(), e);
        }
    }
}
