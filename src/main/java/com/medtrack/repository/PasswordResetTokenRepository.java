package com.medtrack.repository;

import com.medtrack.entity.PasswordResetToken;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Optional;

public interface PasswordResetTokenRepository extends JpaRepository<PasswordResetToken, Long> {
    Optional<PasswordResetToken> findByToken(String token);
    void deleteByUserUserId(Long userId);
    long deleteByExpiresAtBefore(LocalDateTime cutoff);
    long deleteByUsedTrueAndUsedAtBefore(LocalDateTime cutoff);
}
