package com.medtrack.service;

import org.junit.jupiter.api.Test;

import java.time.LocalTime;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ReminderServiceTimeWindowTest {

    @Test
    void withinOneMinute_sameMinute() {
        assertTrue(ReminderService.isWithinOneMinute(LocalTime.of(10, 30), LocalTime.of(10, 30)));
    }

    @Test
    void withinOneMinute_adjacentMinutes() {
        assertTrue(ReminderService.isWithinOneMinute(LocalTime.of(10, 29), LocalTime.of(10, 30)));
        assertTrue(ReminderService.isWithinOneMinute(LocalTime.of(10, 31), LocalTime.of(10, 30)));
    }

    @Test
    void withinOneMinute_outsideWindow() {
        assertFalse(ReminderService.isWithinOneMinute(LocalTime.of(10, 28), LocalTime.of(10, 30)));
        assertFalse(ReminderService.isWithinOneMinute(LocalTime.of(10, 32), LocalTime.of(10, 30)));
    }
}
