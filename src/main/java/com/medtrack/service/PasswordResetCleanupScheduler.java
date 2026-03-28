package com.medtrack.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class PasswordResetCleanupScheduler {

    private final PasswordResetService passwordResetService;

    @Scheduled(cron = "${password.reset.cleanup.cron:0 */15 * * * *}")
    public void cleanupResetTokens() {
        long deleted = passwordResetService.cleanupExpiredAndUsedTokens();
        if (deleted > 0) {
            log.info("Password reset token cleanup removed {} rows", deleted);
        } else {
            log.debug("Password reset token cleanup completed with no deletions");
        }
    }
}
