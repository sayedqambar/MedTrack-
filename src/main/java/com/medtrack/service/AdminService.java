package com.medtrack.service;

import com.medtrack.dto.AdminStatsResponse;
import com.medtrack.dto.AdminReminderLogResponse;
import com.medtrack.dto.AdminUserSummaryResponse;
import com.medtrack.entity.User;
import com.medtrack.entity.ReminderNotificationLog;
import com.medtrack.repository.MedicineRepository;
import com.medtrack.repository.ReminderNotificationLogRepository;
import com.medtrack.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AdminService {

    private final UserRepository userRepository;
    private final MedicineRepository medicineRepository;
    private final ReminderNotificationLogRepository reminderNotificationLogRepository;

    @Transactional(readOnly = true)
    public AdminStatsResponse getStats() {
        return new AdminStatsResponse(
            userRepository.count(),
            medicineRepository.count(),
            userRepository.countByRole(User.UserRole.PATIENT),
            userRepository.countByRole(User.UserRole.CAREGIVER),
            userRepository.countByRole(User.UserRole.ADMIN),
            userRepository.countByEmailVerifiedTrue()
        );
    }

    @Transactional(readOnly = true)
    public List<AdminUserSummaryResponse> listUsers() {
        return userRepository.findAllByOrderByCreatedAtDesc().stream()
            .map(u -> new AdminUserSummaryResponse(
                u.getUserId(),
                u.getUsername(),
                u.getEmail(),
                u.getRole().name(),
                u.getAge(),
                u.getEmailVerified(),
                medicineRepository.countByUser_UserId(u.getUserId()),
                u.getCreatedAt()
            ))
            .toList();
    }

    @Transactional(readOnly = true)
    public List<AdminReminderLogResponse> getRecentReminderLogs(int limit) {
        int safeLimit = Math.max(1, Math.min(500, limit));
        var pageable = org.springframework.data.domain.PageRequest.of(
            0,
            safeLimit,
            org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "id")
        );

        List<ReminderNotificationLog> logs =
            reminderNotificationLogRepository.findAllByOrderByIdDesc(pageable).getContent();

        if (logs.isEmpty()) {
            return List.of();
        }

        Set<Long> medicineIds = logs.stream().map(ReminderNotificationLog::getMedicineId).collect(Collectors.toSet());
        Set<Long> userIds = logs.stream().map(ReminderNotificationLog::getUserId).collect(Collectors.toSet());

        Map<Long, String> usernameById = userRepository.findAllById(userIds).stream()
            .collect(Collectors.toMap(User::getUserId, User::getUsername));

        Map<Long, String> medicineNameById = medicineRepository.findAllByMedicineIdInWithUser(medicineIds).stream()
            .collect(Collectors.toMap(m -> m.getMedicineId(), m -> m.getName()));

        return logs.stream().map(l -> new AdminReminderLogResponse(
            l.getId(),
            l.getUserId(),
            usernameById.getOrDefault(l.getUserId(), ""),
            l.getMedicineId(),
            medicineNameById.getOrDefault(l.getMedicineId(), ""),
            l.getSlotKey(),
            l.getCreatedAt()
        )).toList();
    }
}
